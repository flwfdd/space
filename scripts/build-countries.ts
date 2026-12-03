import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type * as GeoJSON from "geojson";

const SIMPLIFY_PERCENT = "20%";
type CountryCollection = GeoJSON.FeatureCollection<GeoJSON.Polygon | GeoJSON.MultiPolygon, { name: string }>;

const input = process.argv[2];
if (!input) {
  throw new Error("用法：pnpm countries:build /path/to/ne_50m_admin_0_countries.geojson [--output 输出路径]");
}
const outputIndex = process.argv.indexOf("--output");
const output = outputIndex > 0 && process.argv[outputIndex + 1]
  ? resolve(process.argv[outputIndex + 1])
  : fileURLToPath(new URL("../public/maps/countries-50m.json", import.meta.url));

const tempDir = await mkdtemp(join(tmpdir(), "space-countries-"));
const simplifiedPath = join(tempDir, "simplified.json");

try {
  execFileSync("corepack", [
    "pnpx", "mapshaper", resolve(input),
    "-each", "name=NAME_ZH, delete NAME_ZH",
    "-simplify", SIMPLIFY_PERCENT, "keep-shapes",
    "-filter-fields", "name",
    "-o", "format=geojson", "precision=0.001", simplifiedPath,
  ], { stdio: "inherit" });
  const simplified = JSON.parse(await readFile(simplifiedPath, "utf8")) as CountryCollection;
  simplified.features.forEach((feature, id) => { feature.id = id; });
  await writeFile(output, JSON.stringify(simplified));
  console.log(`已导出 ${simplified.features.length} 个要素（简化 ${SIMPLIFY_PERCENT}）：${output}`);
} finally {
  await rm(tempDir, { recursive: true, force: true });
}
