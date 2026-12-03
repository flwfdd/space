import { Map as GlobeMap, setWorkerCount, setWorkerUrl, type CircleLayerSpecification, type ExpressionSpecification, type SkySpecification, type StyleSpecification } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import type * as GeoJSON from "geojson";
import "maplibre-gl/dist/maplibre-gl.css";
import { allCountryMapNames, getCountryByCode, getCountryByMapName } from "@/data/footprints";
import { FOOTPRINT_LEVEL_COUNT, type FootprintData } from "./footprints";
import { attachGlobeRotation } from "./globe-rotation";
import { attachFootprintPulses } from "./footprints-pulses";
import { attachBasemap, MAP_GLYPHS } from "./footprints-basemap";

const HOME: [number, number] = [105, 23.44];
const HOME_BEARING = 0;
const ease = (t: number) => 1 - (1 - t) ** 4;

export interface FootprintsGlobe {
  /** Light up a country polygon while hovered or focused; pass null to clear. */
  highlightCountry(code: string | null): void;
  /** Move the camera to a visited country without changing any highlight. */
  flyToCountry(code: string): void;
}

interface FootprintsGlobeOptions {
  data: FootprintData;
  signal: AbortSignal;
  onError: (message: string) => void;
}

function palette(root: HTMLElement) {
  const style = getComputedStyle(root);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  // Let the browser resolve shared OKLCH/color-mix tokens to MapLibre-compatible sRGB.
  const read = (name: string) => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = style.getPropertyValue(`--${name}`).trim();
    context.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
    return `rgba(${r}, ${g}, ${b}, ${a / 255})`;
  };
  const readNumber = (name: string) => Number.parseFloat(style.getPropertyValue(`--${name}`)) || 0;
  return { background: read("color-surface"), ocean: read("footprints-ocean"), land: read("color-surface-raised"),
    border: read("footprints-border"), text: read("color-text"), grid: read("color-primary"), point: read("color-accent"), halo: read("color-surface-raised"),
    primary: read("color-primary"), pulsePeak: read("footprints-pulse-peak"), pulseGlow: read("footprints-pulse-glow"),
    pulseSwell: readNumber("footprints-pulse-swell"), pulseStroke: readNumber("footprints-pulse-stroke"),
    pulseStrokeAlpha: readNumber("footprints-pulse-stroke-alpha"), terrainHighlight: read("footprints-terrain-highlight") };
}

function skyStyle(colors: ReturnType<typeof palette>): SkySpecification {
  return { "sky-color": colors.background, "horizon-color": colors.background,
    "fog-color": colors.background, "fog-ground-blend": 0, "horizon-fog-blend": 0,
    "sky-horizon-blend": 0, "atmosphere-blend": 0 };
}

function graticule(): GeoJSON.FeatureCollection<GeoJSON.LineString> {
  const lines: GeoJSON.Feature<GeoJSON.LineString>[] = [];
  for (let lng = -180; lng < 180; lng += 30) {
    lines.push({ type: "Feature", properties: {}, geometry: { type: "LineString",
      coordinates: Array.from({ length: 73 }, (_, i) => [lng, -90 + i * 2.5]) } });
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    lines.push({ type: "Feature", properties: {}, geometry: { type: "LineString",
      coordinates: Array.from({ length: 145 }, (_, i) => [-180 + i * 2.5, lat]) } });
  }
  return { type: "FeatureCollection", features: lines };
}

function matchNames(names: string[]): ExpressionSpecification {
  return ["in", ["get", "name"], ["literal", names]];
}

/** Resting values (pulse = 0) always match the original static dots: accent color, 0.7 opacity, base radius. */
function footprintPaint(colors: ReturnType<typeof palette>): NonNullable<CircleLayerSpecification["paint"]> {
  const pulse: ExpressionSpecification = ["coalesce", ["feature-state", "pulse"], 0];
  const selected: ExpressionSpecification = ["boolean", ["feature-state", "selected"], false];
  const weight: ExpressionSpecification = ["/", ["-", ["get", "level"], 1], FOOTPRINT_LEVEL_COUNT - 1];
  // "zoom" must stay the direct input of the top-level interpolate in MapLibre.
  const stopRadius = (base: number, growth: number): ExpressionSpecification =>
    ["*", ["+", base, ["*", weight, growth]], ["+", 1, ["*", pulse, colors.pulseSwell]]];
  return {
    "circle-color": ["interpolate", ["linear"], pulse, 0, colors.point, 1, colors.pulsePeak],
    "circle-radius": ["interpolate", ["linear"], ["zoom"],
      0, stopRadius(0.35, 0.3),
      4, stopRadius(0.7, 0.65),
      6, stopRadius(1, 1.2),
      8, stopRadius(1.6, 2.6),
      9, stopRadius(2.2, 4.4)],
    "circle-opacity": ["+", 0.7, ["*", pulse, 0.3]],
    "circle-stroke-color": ["case", selected, colors.halo, colors.pulseGlow],
    "circle-stroke-width": ["case", selected, 2, ["*", pulse, colors.pulseStroke]],
    "circle-stroke-opacity": ["case", selected, 0.95, ["*", pulse, colors.pulseStrokeAlpha]],
  };
}

function mapStyle(root: HTMLElement, data: GeoJSON.FeatureCollection, countryNames: string[]): StyleSpecification {
  const colors = palette(root);
  return {
    version: 8,
    projection: { type: "globe" },
    glyphs: MAP_GLYPHS,
    transition: { duration: 240, delay: 0 },
    sky: skyStyle(colors),
    sources: {
      // Avoid a second Douglas-Peucker pass so zoomed-in country highlights keep every vertex.
      countries: { type: "geojson", data: "/maps/countries-50m.json", tolerance: 0, maxzoom: 8 },
      grid: { type: "geojson", data: graticule() },
      footprints: { type: "geojson", data, maxzoom: 9 },
    },
    layers: [
      { id: "ocean", type: "background", paint: { "background-color": colors.ocean } },
      { id: "countries", type: "fill", source: "countries", paint: { "fill-color": colors.land } },
      { id: "borders", type: "line", source: "countries", paint: {
        "line-color": colors.border, "line-width": ["interpolate", ["linear"], ["zoom"], 0, 0.35, 5, 0.8], "line-opacity": 0.65,
      } },
      { id: "grid", type: "line", source: "grid", paint: { "line-color": colors.grid,
        "line-width": 0.5, "line-opacity": ["interpolate", ["linear"], ["zoom"], 1, 0.3, 4, 0] } },
      // feature-state updates all in-view tiles synchronously on the main thread, so large
      // countries spanning multiple tiles light up atomically instead of waiting on worker relayout.
      // Placed after "grid" so detail-land and detail-ocean (inserted before "grid") cannot cover them.
      { id: "country-highlight", type: "fill", source: "countries", filter: matchNames(countryNames),
        paint: { "fill-color": colors.primary,
          "fill-opacity": ["case", ["boolean", ["feature-state", "active"], false], 0.32, 0] } },
      { id: "country-outline", type: "line", source: "countries", filter: matchNames(countryNames),
        paint: { "line-color": colors.primary,
          "line-width": ["interpolate", ["linear"], ["zoom"], 0, 0.8, 6, 1.2],
          "line-opacity": ["case", ["boolean", ["feature-state", "active"], false], 0.9, 0] } },
      { id: "footprints", type: "circle", source: "footprints", paint: footprintPaint(colors) },
    ],
  };
}

export function mountFootprintsGlobe(root: HTMLElement, { data, signal, onError }: FootprintsGlobeOptions): FootprintsGlobe {
  const find = <T extends HTMLElement = HTMLElement>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const wideScreen = matchMedia("(min-width: 900px)");
  const container = find("map");
  const intro = root.querySelector<HTMLElement>(".footprints-intro")!;
  const bottomPanel = root.querySelector<HTMLElement>(".footprints-bottom")!;
  // Measure the rendered UI rails so the resting globe centers inside the clear space between them.
  const viewportPadding = () => {
    if (wideScreen.matches) {
      return { left: intro.offsetLeft + intro.offsetWidth + 24,
        right: container.clientWidth - bottomPanel.offsetLeft + 24, top: 24, bottom: 24 };
    }
    return { left: 0, right: 0,
      top: intro.offsetTop + intro.offsetHeight + 16,
      bottom: container.clientHeight - bottomPanel.offsetTop + 16 };
  };
  const homeZoom = () => {
    const pad = viewportPadding();
    const freeWidth = Math.max(220, container.clientWidth - pad.left - pad.right);
    const freeHeight = Math.max(220, container.clientHeight - pad.top - pad.bottom);
    return Math.log2((Math.min(freeWidth, freeHeight) * 0.88) / 163);
  };
  const status = find("status");
  const selection = find("selection");
  let selectedId: number | string | undefined;
  let updateBasemapTheme: (() => void) | undefined;
  let inView = true;

  const features: GeoJSON.Feature<GeoJSON.Point>[] = data.points.map(([lng, lat, level], id) => ({
    type: "Feature", id, properties: { level }, geometry: { type: "Point", coordinates: [lng, lat] },
  }));
  setWorkerCount(2);
  setWorkerUrl(workerUrl);
  const map = new GlobeMap({
    container,
    style: mapStyle(root, { type: "FeatureCollection", features }, allCountryMapNames),
    center: HOME, zoom: homeZoom(), bearing: HOME_BEARING,
    minZoom: -0.5, maxZoom: 9, maxPitch: 0,
    localIdeographFontFamily: '"Noto Sans SC", sans-serif',
    dragRotate: false, touchPitch: false, attributionControl: false,
    pixelRatio: Math.min(devicePixelRatio, 2),
    canvasContextAttributes: { antialias: true },
    fadeDuration: reducedMotion.matches ? 0 : 180,
  });
  map.touchZoomRotate.disableRotation();
  map.getCanvas().setAttribute("aria-label", "足迹地球，方向键移动，加减键缩放");

  const countryIdsByCode = new Map<string, number[]>();
  let activeCountryIds: number[] = [];
  let pendingCode: string | null = null;
  const applyHighlight = (code: string | null) => {
    pendingCode = code;
    if (code && !countryIdsByCode.has(code)) return;
    const nextIds = code ? countryIdsByCode.get(code)! : [];
    for (const id of activeCountryIds) {
      if (!nextIds.includes(id)) map.setFeatureState({ source: "countries", id }, { active: false });
    }
    for (const id of nextIds) map.setFeatureState({ source: "countries", id }, { active: true });
    activeCountryIds = nextIds;
  };
  // Already fetched by MapLibre, so this resolves from HTTP cache and adds no extra network transfer.
  void fetch("/maps/countries-50m.json", { signal })
    .then((res) => res.json() as Promise<GeoJSON.FeatureCollection>)
    .then((collection) => {
      if (signal.aborted) return;
      const idsByName = new Map(collection.features.map((f, index) => [String(f.properties?.name), Number(f.id ?? index)]));
      for (const [name, country] of allCountryMapNames.map((name) => [name, getCountryByMapName(name)!] as const)) {
        const id = idsByName.get(name);
        if (id === undefined) continue;
        const list = countryIdsByCode.get(country.code) ?? [];
        list.push(id);
        countryIdsByCode.set(country.code, list);
      }
      const target = pendingCode;
      activeCountryIds = [];
      applyHighlight(target);
    })
    .catch(() => {});
  const clearPointSelection = () => {
    if (selectedId !== undefined) map.setFeatureState({ source: "footprints", id: selectedId }, { selected: false });
    selectedId = undefined;
    selection.hidden = true;
  };
  const clearSelection = () => {
    clearPointSelection();
    applyHighlight(null);
  };
  const flyToCountry: FootprintsGlobe["flyToCountry"] = (code) => {
    const country = getCountryByCode(code);
    if (!country) return;
    clearPointSelection();
    map.easeTo({ center: country.center, zoom: country.zoom, bearing: 0, pitch: 0,
      duration: reducedMotion.matches ? 0 : 950, easing: ease });
  };

  const adjustViewport = () => map.setPadding(viewportPadding());
  adjustViewport();
  map.on("resize", adjustViewport);
  wideScreen.addEventListener("change", adjustViewport, { signal });

  let restartPulses: (() => void) | undefined;
  let resumeRotation: (() => void) | undefined;
  const motionActive = () => status.hidden === true && inView;
  const visibilityObserver = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) {
      resumeRotation?.();
      restartPulses?.();
    } else {
      restartPulses?.();
    }
  });
  visibilityObserver.observe(root);
  signal.addEventListener("abort", () => visibilityObserver.disconnect(), { once: true });

  map.on("load", () => {
    status.hidden = true;
    // Reveal only after the first WebGL frame is painted so the canvas never flashes blank white.
    map.once("render", () => { root.dataset.ready = "true"; });
    ({ resume: resumeRotation } = attachGlobeRotation(map, { signal,
      home: () => ({ latitude: HOME[1], zoom: homeZoom(), bearing: HOME_BEARING }),
      canRotate: motionActive, onResume: clearSelection }));
    ({ restart: restartPulses } = attachFootprintPulses(map, data.points, { signal, canRun: motionActive }));
    if (new URLSearchParams(location.search).get("basemap") !== "local") {
      updateBasemapTheme = attachBasemap(map, () => palette(root), signal);
    }
  });
  map.on("error", (event) => {
    console.warn("Footprints map:", event.error);
    const source = "sourceId" in event ? event.sourceId : undefined;
    if (!root.dataset.ready || source === "countries" || source === "footprints") {
      onError("地图暂时未能加载，请再试一次");
    }
  });
  map.on("webglcontextlost", () => onError("地图显示已暂停，正在等待恢复"));
  map.on("webglcontextrestored", () => { status.hidden = true; });
  map.on("zoom", () => { root.dataset.exploring = String(map.getZoom() > 2.8); });
  map.on("mousemove", "footprints", () => { map.getCanvas().style.cursor = "pointer"; });
  map.on("mouseleave", "footprints", () => { map.getCanvas().style.cursor = ""; });
  map.on("click", (event) => {
    if (!root.dataset.ready) return;
    const { x, y } = event.point;
    const point = map.queryRenderedFeatures([[x - 8, y - 8], [x + 8, y + 8]], { layers: ["footprints"] })[0];
    clearSelection();
    if (!point || point.geometry.type !== "Point") return;
    const [longitude, latitude] = point.geometry.coordinates;
    const countryFeature = map.queryRenderedFeatures(map.project([longitude, latitude]), { layers: ["countries"] })[0];
    const countryName = String(countryFeature?.properties.name ?? "");
    const visited = getCountryByMapName(countryName);
    const flagTemplate = visited
      ? root.querySelector<HTMLTemplateElement>(`template[data-flag="${visited.code}"]`)
      : null;
    find("selection-flag").replaceChildren(flagTemplate ? flagTemplate.content.cloneNode(true) : "");
    selectedId = point.id;
    if (selectedId !== undefined) map.setFeatureState({ source: "footprints", id: selectedId }, { selected: true });
    find("selection-title").textContent = visited?.name || countryName || "所选区域";
    const level = Number(point.properties.level);
    for (const [index, dot] of [...find("selection-level").children].entries()) {
      dot.toggleAttribute("data-on", index < level);
    }
    selection.hidden = false;
    map.easeTo({ center: [longitude, latitude], zoom: Math.max(map.getZoom(), 4),
      duration: reducedMotion.matches ? 0 : 700, easing: ease });
  });

  find("close-selection").addEventListener("click", clearSelection, { signal });

  const themeObserver = new MutationObserver(() => {
    const colors = palette(root);
    if (!map.getLayer("ocean")) return;
    map.setPaintProperty("ocean", "background-color", colors.ocean);
    map.setPaintProperty("countries", "fill-color", colors.land);
    map.setPaintProperty("borders", "line-color", colors.border);
    map.setPaintProperty("grid", "line-color", colors.grid);
    map.setPaintProperty("country-highlight", "fill-color", colors.primary);
    map.setPaintProperty("country-outline", "line-color", colors.primary);
    for (const [property, value] of Object.entries(footprintPaint(colors))) {
      map.setPaintProperty("footprints", property as Parameters<GlobeMap["setPaintProperty"]>[1], value);
    }
    map.setSky(skyStyle(colors));
    updateBasemapTheme?.();
  });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

  signal.addEventListener("abort", () => {
    themeObserver.disconnect();
    map.remove();
  }, { once: true });

  return {
    highlightCountry: applyHighlight,
    flyToCountry,
  };
}
