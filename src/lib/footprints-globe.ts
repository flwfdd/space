import { Map as GlobeMap, setWorkerCount, setWorkerUrl, type ExpressionSpecification, type SkySpecification, type StyleSpecification } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import type * as GeoJSON from "geojson";
import "maplibre-gl/dist/maplibre-gl.css";
import { countryMapNames, visitedCountries } from "@/data/footprints";
import { FOOTPRINT_LEVEL_COUNT, type FootprintData } from "./footprints";
import { attachGlobeRotation } from "./globe-rotation";
import { attachBasemap, MAP_GLYPHS } from "./footprints-basemap";

const HOME: [number, number] = [105, 23.44];
const HOME_BEARING = 0;
const ease = (t: number) => 1 - (1 - t) ** 4;
const countriesByCode = new Map(visitedCountries.map((country) => [country.code, country]));

export interface FootprintsGlobe {
  /** Light up a country polygon while hovered or focused; pass null to clear. */
  highlightCountry(code: string | null): void;
  /** Move the camera to a visited country without changing any highlight. */
  flyToCountry(code: string): void;
  /** Clear selection and return to the global overview. */
  resetView(): void;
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
  return { background: read("color-surface"), ocean: read("footprints-ocean"), land: read("color-surface-raised"),
    border: read("footprints-border"), text: read("color-text"), grid: read("color-primary"), point: read("color-accent"), halo: read("color-surface-raised"),
    primary: read("color-primary"), terrainHighlight: read("footprints-terrain-highlight") };
}

function skyStyle(colors: ReturnType<typeof palette>): SkySpecification {
  return { "sky-color": colors.background, "horizon-color": colors.background,
    "fog-color": colors.ocean, "fog-ground-blend": 0.08, "horizon-fog-blend": 0.1,
    "atmosphere-blend": 0 };
}

function graticule(): GeoJSON.FeatureCollection<GeoJSON.LineString> {
  const lines: GeoJSON.Feature<GeoJSON.LineString>[] = [];
  const add = (coordinates: number[][]) => {
    lines.push({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates } });
  };
  for (let lng = -180; lng < 180; lng += 30) {
    add(Array.from({ length: 73 }, (_, i) => [lng, -90 + i * 2.5]));
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    add(Array.from({ length: 145 }, (_, i) => [-180 + i * 2.5, lat]));
  }
  return { type: "FeatureCollection", features: lines };
}

function matchNames(names: string[]): ExpressionSpecification {
  return ["in", ["get", "name"], ["literal", names]];
}

function mapStyle(root: HTMLElement, data: GeoJSON.FeatureCollection, countryNames: string[]): StyleSpecification {
  const colors = palette(root);
  const weight: ExpressionSpecification = ["/", ["-", ["get", "level"], 1], FOOTPRINT_LEVEL_COUNT - 1];
  // Keep dense areas compact until zooming in separates nearby cells.
  const radius: ExpressionSpecification = ["interpolate", ["linear"], ["zoom"],
    0, ["+", 0.35, ["*", weight, 0.3]],
    4, ["+", 0.7, ["*", weight, 0.65]],
    6, ["+", 1, ["*", weight, 1.2]],
    8, ["+", 1.6, ["*", weight, 2.6]],
    9, ["+", 2.2, ["*", weight, 4.4]]];
  return {
    version: 8,
    projection: { type: "globe" },
    glyphs: MAP_GLYPHS,
    transition: { duration: 240, delay: 0 },
    sky: skyStyle(colors),
    sources: {
      // Avoid a second Douglas-Peucker pass so zoomed-in country highlights keep every vertex.
      countries: { type: "geojson", data: "/maps/countries-50m.json", tolerance: 0 },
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
      // Country fills stay transparent until highlightCountry is called.
      // Placed after "grid" so detail-land and detail-ocean (inserted before "grid") cannot cover them.
      { id: "country-highlight", type: "fill", source: "countries", filter: matchNames(countryNames),
        paint: { "fill-color": colors.primary, "fill-opacity": ["case", matchNames([]), 0.32, 0] } },
      { id: "country-outline", type: "line", source: "countries", filter: matchNames(countryNames),
        paint: { "line-color": colors.primary,
          "line-width": ["interpolate", ["linear"], ["zoom"], 0, 0.8, 6, 1.2],
          "line-opacity": ["case", matchNames([]), 0.9, 0] } },
      { id: "footprints", type: "circle", source: "footprints", paint: {
        "circle-color": colors.point, "circle-radius": radius, "circle-opacity": 0.7,
        "circle-stroke-color": colors.halo,
        "circle-stroke-width": ["case", ["boolean", ["feature-state", "selected"], false], 2, 0],
        "circle-stroke-opacity": 0.95,
      } },
    ],
  };
}

export function mountFootprintsGlobe(root: HTMLElement, { data, signal, onError }: FootprintsGlobeOptions): FootprintsGlobe {
  const find = <T extends HTMLElement = HTMLElement>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const smallScreen = matchMedia("(max-width: 760px)");
  const container = find("map");
  const homeZoom = () => Math.log2(Math.min(container.clientWidth * (smallScreen.matches ? 0.84 : 0.56),
    container.clientHeight * (smallScreen.matches ? 0.53 : 0.74)) / 163);
  const status = find("status");
  const selection = find("selection");
  const controls = root.querySelectorAll<HTMLButtonElement>("[data-map-action]");
  let selectedId: number | string | undefined;
  let updateBasemapTheme: (() => void) | undefined;

  const features: GeoJSON.Feature<GeoJSON.Point>[] = data.points.map(([lng, lat, level], id) => ({
    type: "Feature", id, properties: { level }, geometry: { type: "Point", coordinates: [lng, lat] },
  }));
  setWorkerCount(2);
  setWorkerUrl(workerUrl);
  const map = new GlobeMap({
    container,
    style: mapStyle(root, { type: "FeatureCollection", features }, visitedCountries.flatMap(countryMapNames)),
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

  const applyHighlight = (code: string | null) => {
    if (!map.getLayer("country-highlight")) return;
    const country = code ? countriesByCode.get(code) : undefined;
    const names = country ? countryMapNames(country) : [];
    map.setPaintProperty("country-highlight", "fill-opacity", ["case", matchNames(names), 0.32, 0]);
    map.setPaintProperty("country-outline", "line-opacity", ["case", matchNames(names), 0.9, 0]);
  };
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
    const country = countriesByCode.get(code);
    if (!country) return;
    clearPointSelection();
    map.easeTo({ center: country.center, zoom: country.zoom, bearing: 0, pitch: 0,
      duration: reducedMotion.matches ? 0 : 950, easing: ease });
  };
  const resetView: FootprintsGlobe["resetView"] = () => {
    clearSelection();
    map.easeTo({ center: HOME, zoom: homeZoom(), bearing: HOME_BEARING, pitch: 0,
      duration: reducedMotion.matches ? 0 : 700, easing: ease });
  };

  const adjustViewport = () => {
    const desktop = !smallScreen.matches;
    map.setPadding({ left: desktop ? Math.min(container.clientWidth * 0.23, 330) : 0,
      right: 0, top: desktop ? 0 : 100, bottom: desktop ? 95 : 90 });
  };
  adjustViewport();
  map.on("resize", adjustViewport);
  smallScreen.addEventListener("change", adjustViewport, { signal });

  map.on("load", () => {
    status.hidden = true;
    root.dataset.ready = "true";
    controls.forEach((button) => { button.disabled = false; });
    attachGlobeRotation(map, { signal,
      home: () => ({ latitude: HOME[1], zoom: homeZoom(), bearing: HOME_BEARING }),
      canRotate: () => status.hidden === true, onResume: clearSelection });
    if (new URLSearchParams(location.search).get("basemap") !== "local") {
      updateBasemapTheme = attachBasemap(map, root, () => palette(root), signal);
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
  map.on("zoomend", () => { root.dataset.exploring = String(map.getZoom() > 2.8); });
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
    const visited = visitedCountries.find((item) => countryMapNames(item).includes(countryName));
    const flagTemplate = visited
      ? root.querySelector<HTMLTemplateElement>(`template[data-flag="${visited.code}"]`)
      : null;
    find("selection-flag").replaceChildren(flagTemplate ? flagTemplate.content.cloneNode(true) : "");
    selectedId = point.id;
    if (selectedId !== undefined) map.setFeatureState({ source: "footprints", id: selectedId }, { selected: true });
    find("selection-title").textContent = visited?.name || countryName || "所选区域";
    find("selection-level").textContent = String(point.properties.level);
    selection.hidden = false;
    map.easeTo({ center: [longitude, latitude], zoom: Math.max(map.getZoom(), 4),
      duration: reducedMotion.matches ? 0 : 700, easing: ease });
  });

  find("close-selection").addEventListener("click", clearSelection, { signal });
  for (const button of controls) {
    button.addEventListener("click", () => {
      const duration = reducedMotion.matches ? 0 : 500;
      if (button.dataset.mapAction === "home") resetView();
      else map.easeTo({ zoom: map.getZoom() + (button.dataset.mapAction === "in" ? 1 : -1), duration, easing: ease });
    }, { signal });
  }

  const themeObserver = new MutationObserver(() => {
    const colors = palette(root);
    if (!map.getLayer("ocean")) return;
    map.setPaintProperty("ocean", "background-color", colors.ocean);
    map.setPaintProperty("countries", "fill-color", colors.land);
    map.setPaintProperty("borders", "line-color", colors.border);
    map.setPaintProperty("grid", "line-color", colors.grid);
    map.setPaintProperty("country-highlight", "fill-color", colors.primary);
    map.setPaintProperty("country-outline", "line-color", colors.primary);
    map.setPaintProperty("footprints", "circle-color", colors.point);
    map.setPaintProperty("footprints", "circle-stroke-color", colors.halo);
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
    resetView,
  };
}
