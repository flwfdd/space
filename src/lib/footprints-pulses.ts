import type { Map as GlobeMap } from "maplibre-gl";
import type { FootprintPoint } from "./footprints";

const DEG = Math.PI / 180;
const BUCKET_SIZE = 4;
const MAX_PULSES = 4;
const HEARTBEAT_LIFE = 0.9;
const LIGHTNING_LIFE = 0.5;

/** Light mode: "lub-dub" heartbeat swell, then a smooth relaxation. */
function heartbeatEnvelope(dt: number): number {
  if (dt <= 0) return Math.max(0, 1 + dt / 0.03);
  if (dt < 0.09) return 1 - 0.45 * (dt / 0.09);
  if (dt < 0.2) return 0.55 + 0.4 * Math.sin(((dt - 0.09) / 0.11) * Math.PI);
  return 0.55 * Math.exp(-(((dt - 0.2) / 0.25) ** 1.4));
}

/** Dark mode: instant strike with a crisp exponential fade. */
function lightningEnvelope(dt: number): number {
  return dt <= 0 ? Math.max(0, 1 + dt / 0.015) : Math.exp(-((dt / 0.16) ** 1.5));
}

interface ExcitedDot { id: number; delay: number; peak: number }
interface Pulse { dots: ExcitedDot[]; start: number; life: number }
interface Relay { id: number; fromId: number; time: number; energy: number }
interface PulseOptions {
  signal: AbortSignal;
  canRun: () => boolean;
}

const randomBetween = (min: number, max: number) => min + Math.random() * (max - min);

function buildIndex(points: FootprintPoint[]) {
  const buckets = new Map<string, number[]>();
  points.forEach(([lng, lat], id) => {
    const key = `${Math.floor(lng / BUCKET_SIZE)},${Math.floor(lat / BUCKET_SIZE)}`;
    const list = buckets.get(key);
    if (list) list.push(id);
    else buckets.set(key, [id]);
  });
  return (minLng: number, minLat: number, maxLng: number, maxLat: number): number[] => {
    const ids: number[] = [];
    for (let x = Math.floor(minLng / BUCKET_SIZE); x <= Math.floor(maxLng / BUCKET_SIZE); x++) {
      for (let y = Math.floor(minLat / BUCKET_SIZE); y <= Math.floor(maxLat / BUCKET_SIZE); y++) {
        const list = buckets.get(`${x},${y}`);
        if (list) ids.push(...list);
      }
    }
    return ids;
  };
}

/**
 * Branching lightning relays that excite only the existing footprint dots via feature-state.
 * Each struck node passes its remaining energy to 1–2 forward neighbors along a thin corridor.
 */
export function attachFootprintPulses(map: GlobeMap, points: FootprintPoint[], { signal, canRun }: PulseOptions) {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const queryIds = buildIndex(points);
  const coords = points.map(([lng, lat]): [number, number] => [lng, lat]);
  const hubs: number[] = [];
  points.forEach(([, , level], id) => {
    if (level < 6) return;
    for (let i = 0; i < level; i++) hubs.push(id);
  });
  const origins = hubs.length ? hubs : points.map((_, id) => id);
  let lit = new Map<number, number>();

  const pulseAt = (id: number, value: number) => {
    map.setFeatureState({ source: "footprints", id }, { pulse: value });
  };

  const burst = (originId: number, start: number): Pulse => {
    const dotMap = new Map<number, ExcitedDot>([[originId, { id: originId, delay: 0, peak: 1 }]]);
    const visited = new Set([originId]);
    const queue: Relay[] = [{ id: originId, fromId: -1, time: 0, energy: 1 }];
    let maxTime = 1;

    const addDot = (id: number, delay: number, peak: number) => {
      if (peak < 0.05) return;
      const prev = dotMap.get(id);
      if (!prev || peak > prev.peak) dotMap.set(id, { id, delay, peak });
      if (delay > maxTime) maxTime = delay;
    };

    for (const node of queue) {
      if (node.energy < 0.2) continue;
      const from = coords[node.id];
      const cosLat = Math.cos(from[1] * DEG) || 0.5;
      const ax = from[0] * cosLat * 111.32, ay = from[1] * 110.57;
      const parent = node.fromId >= 0 ? coords[node.fromId] : undefined;
      const inX = parent ? ax - parent[0] * cosLat * 111.32 : 0;
      const inY = parent ? ay - parent[1] * 110.57 : 0;
      const inLen = Math.hypot(inX, inY) || 1;

      const rDeg = 1.6;
      const speed = randomBetween(900, 1300);
      const candidates = queryIds(from[0] - rDeg, from[1] - rDeg, from[0] + rDeg, from[1] + rDeg)
        .filter((id) => !visited.has(id))
        .map((id) => {
          const px = coords[id][0] * cosLat * 111.32 - ax;
          const py = coords[id][1] * 110.57 - ay;
          const dist = Math.hypot(px, py);
          const forward = parent ? (px * inX + py * inY) / ((dist || 1) * inLen) : 0;
          return { id, px, py, dist, score: forward * 0.6 + Math.random() };
        })
        .filter(({ dist }) => dist >= 15 && dist <= 160)
        .sort((a, b) => b.score - a.score);

      // Two main bolts from the hub, then mostly single sharp filaments.
      const forks = !parent ? 2 : node.energy > 0.5 && Math.random() < 0.3 ? 2 : 1;
      for (const next of candidates.slice(0, forks)) {
        visited.add(next.id);
        const arrival = node.time + next.dist / speed + randomBetween(0, 0.015);
        const lenSq = next.px * next.px + next.py * next.py || 1;
        const padLng = 0.06, padLat = 0.05;
        const to = coords[next.id];
        const nearIds = queryIds(
          Math.min(from[0], to[0]) - padLng, Math.min(from[1], to[1]) - padLat,
          Math.max(from[0], to[0]) + padLng, Math.max(from[1], to[1]) + padLat,
        );
        for (const id of nearIds) {
          const qx = coords[id][0] * cosLat * 111.32 - ax;
          const qy = coords[id][1] * 110.57 - ay;
          const t = Math.max(0, Math.min(1, (qx * next.px + qy * next.py) / lenSq));
          const perpKm = Math.hypot(qx - t * next.px, qy - t * next.py);
          if (perpKm > 3.5) continue;
          const peak = node.energy * Math.exp(-((perpKm / 2.2) ** 2)) * (0.65 + 0.35 * (points[id][2] / 8));
          addDot(id, node.time + (t * next.dist) / speed, peak);
        }
        addDot(next.id, arrival, node.energy);
        queue.push({ id: next.id, fromId: node.id, time: arrival, energy: node.energy * 0.84 });
      }
    }
    return { dots: [...dotMap.values()], start, life: maxTime + HEARTBEAT_LIFE };
  };

  let pulses: Pulse[] = [];
  let frame = 0;
  let nextBurstAt = 0;
  let contextLost = false;

  const pickOrigin = (): number => {
    if (map.getZoom() > 2.8) {
      const bounds = map.getBounds();
      for (let attempt = 0; attempt < 32; attempt++) {
        const id = origins[Math.floor(Math.random() * origins.length)];
        if (bounds.contains(coords[id])) return id;
      }
    }
    return origins[Math.floor(Math.random() * origins.length)];
  };

  const tick = (now: number) => {
    frame = 0;
    if (signal.aborted || !canRun() || document.hidden || reducedMotion.matches || contextLost) return;
    if (now >= nextBurstAt && pulses.length < MAX_PULSES) {
      pulses.push(burst(pickOrigin(), now));
      nextBurstAt = now + randomBetween(550, 1000);
    }
    pulses = pulses.filter((pulse) => (now - pulse.start) / 1000 < pulse.life);

    const heartbeat = !document.documentElement.classList.contains("dark");
    const envelope = heartbeat ? heartbeatEnvelope : lightningEnvelope;
    const dotLife = heartbeat ? HEARTBEAT_LIFE : LIGHTNING_LIFE;
    const next = new Map<number, number>();
    for (const pulse of pulses) {
      const elapsed = (now - pulse.start) / 1000;
      for (const { id, delay, peak } of pulse.dots) {
        const dt = elapsed - delay;
        if (dt < -0.03 || dt > dotLife) continue;
        const value = peak * envelope(dt);
        if (value > (next.get(id) ?? 0)) next.set(id, value);
      }
    }
    for (const id of lit.keys()) {
      if (!next.has(id)) pulseAt(id, 0);
    }
    const nextLit = new Map<number, number>();
    for (const [id, raw] of next) {
      const value = Math.round(raw * 40) / 40;
      if (value <= 0) continue;
      if (lit.get(id) !== value) pulseAt(id, value);
      nextLit.set(id, value);
    }
    lit = nextLit;
    frame = requestAnimationFrame(tick);
  };

  const start = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    pulses = [];
    for (const id of lit.keys()) pulseAt(id, 0);
    lit.clear();
    if (signal.aborted || !canRun() || document.hidden || reducedMotion.matches || contextLost) return;
    nextBurstAt = performance.now() + 300;
    frame = requestAnimationFrame(tick);
  };

  document.addEventListener("visibilitychange", start, { signal });
  reducedMotion.addEventListener("change", start, { signal });
  map.on("webglcontextlost", () => { contextLost = true; start(); });
  map.on("webglcontextrestored", () => { contextLost = false; start(); });
  signal.addEventListener("abort", () => cancelAnimationFrame(frame), { once: true });

  const trigger = (originId: number) => {
    if (signal.aborted || !canRun() || reducedMotion.matches || contextLost) return;
    pulses.push(burst(originId, performance.now()));
  };

  start();
  return { restart: start, trigger };
}
