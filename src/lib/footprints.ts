export const FOOTPRINT_RESOLUTION = 7;
export const FOOTPRINT_LEVEL_COUNT = 8;

function coordinateDecimals(value: number): number {
  const match = /^-?\d+(?:\.(\d+))?$/.exec(String(value));
  if (match) return match[1]?.length ?? 0;
  return 6;
}

function getLocationZoom(longitude: number, latitude: number): number {
  const precision = Math.min(coordinateDecimals(latitude), coordinateDecimals(longitude));
  return Math.min(8, 3 + precision);
}

export function getFootprintsLocationUrl(longitude: number, latitude: number, label?: string, from?: string): string {
  const params = new URLSearchParams({
    at: `${longitude},${latitude}`,
    z: String(getLocationZoom(longitude, latitude)),
  });
  if (label?.trim()) params.set("label", label.trim().slice(0, 60));
  if (from) params.set("from", from.split("?")[0].slice(0, 200));
  return `/footprints?${params}`;
}

export interface FootprintsLocationTarget {
  center: [longitude: number, latitude: number];
  zoom: number;
  label?: string;
  returnUrl?: string;
}

export function parseFootprintsLocationTarget(search: string): FootprintsLocationTarget | undefined {
  const params = new URLSearchParams(search);
  const raw = params.get("at");
  if (!raw) return undefined;
  const parts = raw.split(",");
  if (parts.length !== 2 || parts.some((part) => part.trim() === "")) return undefined;
  const [lng, lat] = parts.map(Number);
  if (!Number.isFinite(lng) || Math.abs(lng) > 180 || !Number.isFinite(lat) || Math.abs(lat) > 90) return undefined;
  const rawZoom = Number(params.get("z"));
  const zoom = Number.isFinite(rawZoom) && rawZoom >= 2 && rawZoom <= 8.5 ? rawZoom : getLocationZoom(lng, lat);
  const label = params.get("label")?.trim().slice(0, 60);
  const from = params.get("from")?.trim();
  const returnUrl = from ? `/gallery?photo=${encodeURIComponent(from)}` : undefined;
  return { center: [lng, lat], zoom, label: label || undefined, returnUrl };
}

export type FootprintPoint = [longitude: number, latitude: number, level: number];

export interface FootprintYear {
  year: number;
  distanceMeters: number;
  records: number;
}

export interface FootprintData {
  version: 4;
  resolution: typeof FOOTPRINT_RESOLUTION;
  points: FootprintPoint[];
  years: FootprintYear[];
}

export function isFootprintData(value: unknown): value is FootprintData {
  if (!value || typeof value !== "object") return false;
  const data = value as Partial<FootprintData>;
  return data.version === 4 && data.resolution === FOOTPRINT_RESOLUTION && Object.keys(data).length === 4
    && Array.isArray(data.points) && data.points.length > 0
    && data.points.every((point) => Array.isArray(point)
      && point.length === 3 && Number.isFinite(point[0]) && Math.abs(point[0]) <= 180
      && Number.isFinite(point[1]) && Math.abs(point[1]) <= 90
      && Number.isInteger(point[2]) && point[2] >= 1 && point[2] <= FOOTPRINT_LEVEL_COUNT)
    && Array.isArray(data.years)
    && data.years.length > 0
    && new Set(data.years.map((entry) => entry?.year)).size === data.years.length
    && data.years.every((entry) => entry && Object.keys(entry).length === 3 && Number.isInteger(entry.year)
      && entry.year >= 1970 && entry.year <= 9999
      && typeof entry.distanceMeters === "number" && Number.isFinite(entry.distanceMeters) && entry.distanceMeters >= 0
      && Number.isSafeInteger(entry.records) && entry.records >= 0);
}
