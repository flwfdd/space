export const CONTINENTS = [
  { name: "亚洲", total: 50 },
  { name: "欧洲", total: 52 },
  { name: "非洲", total: 60 },
  { name: "北美洲", total: 42 },
  { name: "南美洲", total: 16 },
  { name: "大洋洲", total: 28 },
] as const;

export const WORLD_COUNTRY_TOTAL = 249;

export type Continent = (typeof CONTINENTS)[number]["name"];

export interface VisitedCountry {
  code: string;
  name: string;
  continent: Continent;
  center: [longitude: number, latitude: number];
  zoom: number;
  /** 对应 public/maps/countries-50m.json 的 name，省略时取 name */
  mapNames?: string[];
}

export function countryMapNames(country: VisitedCountry): string[] {
  return country.mapNames ?? [country.name];
}

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

export function getCountryName(country: VisitedCountry, lang: "zh-CN" | "en"): string {
  if (lang === "zh-CN") return country.name;
  if (country.code === "CN") return "Mainland China";
  return regionNames.of(country.code) ?? country.name;
}

export const visitedCountries: VisitedCountry[] = [
  { code: "CN", name: "中国大陆", mapNames: ["中华人民共和国"], continent: "亚洲", center: [105, 35.5], zoom: 2.5 },
  { code: "HK", name: "中国香港", mapNames: ["香港"], continent: "亚洲", center: [114.15, 22.32], zoom: 7.8 },
  { code: "MO", name: "中国澳门", mapNames: ["澳门"], continent: "亚洲", center: [113.55, 22.19], zoom: 8.2 },
  { code: "GB", name: "英国", continent: "欧洲", center: [-2.2, 53.8], zoom: 4.0 },
  { code: "JP", name: "日本", continent: "亚洲", center: [138, 38], zoom: 3.7 },
  { code: "US", name: "美国", continent: "北美洲", center: [-98, 38.5], zoom: 2.7 },
  { code: "NL", name: "荷兰", continent: "欧洲", center: [5.5, 52.2], zoom: 5.0 },
  { code: "DE", name: "德国", continent: "欧洲", center: [10.3, 51.1], zoom: 4.2 },
  { code: "MY", name: "马来西亚", continent: "亚洲", center: [109.5, 4.0], zoom: 3.9 },
  { code: "PL", name: "波兰", continent: "欧洲", center: [19.1, 52.0], zoom: 4.6 },
  { code: "RU", name: "俄罗斯", continent: "欧洲", center: [36, 57], zoom: 3.5 },
  { code: "FR", name: "法国", continent: "欧洲", center: [2.5, 46.6], zoom: 4.0 },
  { code: "IT", name: "意大利", continent: "欧洲", center: [12.6, 42.4], zoom: 4.0 },
  { code: "ES", name: "西班牙", continent: "欧洲", center: [-3.3, 40.2], zoom: 4.2 },
  { code: "BA", name: "波黑", mapNames: ["波斯尼亚和黑塞哥维那"], continent: "欧洲", center: [17.7, 44.0], zoom: 5.6 },
  { code: "DK", name: "丹麦", continent: "欧洲", center: [10.2, 56.0], zoom: 5.0 },
  { code: "LA", name: "老挝", continent: "亚洲", center: [103.8, 18.2], zoom: 4.2 },
  { code: "TH", name: "泰国", continent: "亚洲", center: [101.2, 13.5], zoom: 3.9 },
  { code: "SG", name: "新加坡", continent: "亚洲", center: [103.82, 1.35], zoom: 7.6 },
  { code: "VN", name: "越南", continent: "亚洲", center: [106.0, 16.2], zoom: 3.9 },
  { code: "IE", name: "爱尔兰", continent: "欧洲", center: [-8.1, 53.3], zoom: 5.4 },
  { code: "AE", name: "阿联酋", mapNames: ["阿拉伯联合酋长国"], continent: "亚洲", center: [54.2, 24.1], zoom: 5.4 },
];

const byCode = new Map<string, VisitedCountry>();
const byMapName = new Map<string, VisitedCountry>();
for (const country of visitedCountries) {
  byCode.set(country.code, country);
  for (const name of countryMapNames(country)) byMapName.set(name, country);
}

export const allCountryMapNames = [...byMapName.keys()];
export const getCountryByCode = (code: string) => byCode.get(code);
export const getCountryByMapName = (name: string) => byMapName.get(name);
