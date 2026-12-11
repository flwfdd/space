import { visitedCountries } from "@/data/footprints";
import { LAND_RINGS } from "./globe-land";

const SIZE = 128;
const CENTER = SIZE / 2;
const RADIUS = 54;
const TILT = 23.44 * Math.PI / 180;
const DEG = Math.PI / 180;

const MAP_W = 720;
const MAP_H = 360;

type RGB = [number, number, number];

let cachedLandMask: Uint8Array | undefined;

/** Rasterize the vector rings once via Canvas even-odd fill so holes and winding are handled natively. */
function getLandMask(): Uint8Array {
  if (cachedLandMask) return cachedLandMask;
  const map = document.createElement("canvas");
  map.width = MAP_W;
  map.height = MAP_H;
  const ctx = map.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, MAP_W, MAP_H);
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  for (const ring of LAND_RINGS) {
    ring.forEach(([lng, lat], index) => {
      const x = (lng + 180) / 360 * MAP_W;
      const y = (90 - lat) / 180 * MAP_H;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
  }
  ctx.fill("evenodd");
  const pixels = ctx.getImageData(0, 0, MAP_W, MAP_H).data;
  const mask = new Uint8Array(MAP_W * MAP_H);
  for (let i = 0; i < mask.length; i++) mask[i] = pixels[i * 4] > 127 ? 1 : 0;
  cachedLandMask = mask;
  return mask;
}

function parseColor(value: string): RGB {
  const probe = document.createElement("canvas");
  probe.width = probe.height = 1;
  const ctx = probe.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = value;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r, g, b];
}

function mix(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function createHomeGlobe(canvas: HTMLCanvasElement, signal: AbortSignal) {
  const ratio = Math.min(devicePixelRatio, 2);
  const size = Math.round(SIZE * ratio);
  const scale = size / SIZE;
  const radius = RADIUS * scale;
  const center = size / 2;
  canvas.width = canvas.height = size;

  const context = canvas.getContext("2d")!;
  const image = context.createImageData(size, size);
  const buffer = new Uint32Array(image.data.buffer);

  let oceanRGB: RGB = [220, 238, 246];
  let landRGB: RGB = [255, 255, 255];
  let coastRGB: RGB = [140, 205, 225];
  let gridRGB: RGB = [180, 222, 236];
  let rimRGB: RGB = [130, 200, 222];
  let markerColor = "#ff9a57";
  let littleEndian = true;
  {
    const test = new Uint32Array(1);
    new Uint8Array(test.buffer)[0] = 1;
    littleEndian = test[0] === 1;
  }
  const pack = ([r, g, b]: RGB) =>
    littleEndian
      ? (255 << 24) | (Math.round(b) << 16) | (Math.round(g) << 8) | Math.round(r)
      : (Math.round(r) << 24) | (Math.round(g) << 16) | (Math.round(b) << 8) | 255;

  const markers = visitedCountries.map(({ center: [lng, lat] }) => {
    const phi = lat * DEG;
    const lambda = lng * DEG;
    return { sinPhi: Math.sin(phi), cosPhi: Math.cos(phi), lambda };
  });

  const sinTilt = Math.sin(TILT);
  const cosTilt = Math.cos(TILT);
  const mask = getLandMask();

  const draw = (longitude: number) => {
    const cosLon = Math.cos(longitude);
    const sinLon = Math.sin(longitude);
    buffer.fill(0);

    for (let py = Math.floor(center - radius - 1); py <= Math.ceil(center + radius + 1); py++) {
      if (py < 0 || py >= size) continue;
      const dy = (py + 0.5 - center) / radius;
      for (let px = Math.floor(center - radius - 1); px <= Math.ceil(center + radius + 1); px++) {
        if (px < 0 || px >= size) continue;
        const dx = (px + 0.5 - center) / radius;
        const dist = Math.hypot(dx, dy);
        if (dist > 1.03) continue;

        const clamped = Math.min(dist, 1);
        const z = Math.sqrt(1 - clamped * clamped);
        const screenX = dist > 1 ? dx / dist : dx;
        const screenY = dist > 1 ? dy / dist : dy;

        // Inverse orthographic projection: undo screen Y, axial tilt, then longitude spin.
        const yTilt = -screenY * cosTilt + z * sinTilt;
        const depth = screenY * sinTilt + z * cosTilt;
        const lon = Math.atan2(screenX * cosLon - depth * sinLon, depth * cosLon + screenX * sinLon);
        const lat = Math.asin(Math.max(-1, Math.min(1, yTilt)));

        const u = ((lon / (2 * Math.PI) + 0.5) * MAP_W + MAP_W) % MAP_W;
        const v = Math.min(MAP_H - 1, Math.max(0, (0.5 - lat / Math.PI) * MAP_H));
        const u0 = Math.floor(u), v0 = Math.floor(v);
        const u1 = (u0 + 1) % MAP_W, v1 = Math.min(MAP_H - 1, v0 + 1);
        const fu = u - u0, fv = v - v0;
        const land =
          mask[v0 * MAP_W + u0] * (1 - fu) * (1 - fv) +
          mask[v0 * MAP_W + u1] * fu * (1 - fv) +
          mask[v1 * MAP_W + u0] * (1 - fu) * fv +
          mask[v1 * MAP_W + u1] * fu * fv;

        // Smooth graticule lines every 30 degrees, ~0.7px wide regardless of latitude.
        const latDeg = Math.abs(lat / DEG);
        const lonDeg = Math.abs(lon / DEG);
        const latDist = Math.min(latDeg % 30, 30 - (latDeg % 30));
        const lonDist = Math.min(lonDeg % 30, 30 - (lonDeg % 30)) * Math.max(0.18, Math.cos(lat));
        const gridAlpha = Math.max(0, 1 - Math.min(latDist, lonDist) / 0.85) * 0.65;

        let color = mix(oceanRGB, gridRGB, gridAlpha);
        if (land > 0.02 && land < 0.98) {
          color = mix(color, coastRGB, 0.55);
        }
        color = mix(color, landRGB, land);

        const edgeAlpha = Math.min(1, Math.max(0, (1.015 - dist) * radius));
        if (dist > 0.985 && dist <= 1.015) {
          color = mix(color, rimRGB, Math.max(0, 1 - Math.abs(dist - 1) * radius / 0.9) * 0.7);
        }

        const idx = py * size + px;
        if (edgeAlpha >= 0.999) {
          buffer[idx] = pack(color);
        } else if (edgeAlpha > 0) {
          buffer[idx] = (Math.round(edgeAlpha * 255) << 24) | (pack(color) & 0x00ffffff);
        }
      }
    }

    context.putImageData(image, 0, 0);

    context.save();
    context.scale(scale, scale);
    for (const m of markers) {
      const lon = m.lambda + longitude;
      const x = m.cosPhi * Math.sin(lon);
      const depth = m.cosPhi * Math.cos(lon);
      const y = m.sinPhi * cosTilt - depth * sinTilt;
      const z = m.sinPhi * sinTilt + depth * cosTilt;
      if (z <= 0.02) continue;
      const sx = CENTER + x * RADIUS;
      const sy = CENTER - y * RADIUS;
      const r = 1.65 * (0.55 + 0.45 * z);
      context.beginPath();
      context.arc(sx, sy, r + 0.7, 0, Math.PI * 2);
      context.fillStyle = "#ffffff";
      context.fill();
      context.beginPath();
      context.arc(sx, sy, r, 0, Math.PI * 2);
      context.fillStyle = markerColor;
      context.fill();
    }
    context.restore();
  };

  let longitude = -105 * DEG;
  const palette = () => {
    const style = getComputedStyle(canvas);
    oceanRGB = parseColor(style.getPropertyValue("--home-globe-ocean"));
    landRGB = parseColor(style.getPropertyValue("--home-globe-land"));
    coastRGB = parseColor(style.getPropertyValue("--home-globe-coast"));
    gridRGB = parseColor(style.getPropertyValue("--home-globe-grid"));
    rimRGB = parseColor(style.getPropertyValue("--home-globe-rim"));
    markerColor = style.getPropertyValue("--home-globe-marker").trim();
    draw(longitude);
  };
  palette();
  const theme = new MutationObserver(palette);
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  signal.addEventListener("abort", () => theme.disconnect(), { once: true });

  return (seconds: number) => {
    longitude = -105 * DEG + seconds * 0.32;
    draw(longitude);
  };
}
