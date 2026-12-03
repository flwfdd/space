import { isFootprintData } from "./footprints";
import { mountFootprintsGlobe } from "./footprints-globe";
import { attachCountryMatrix } from "./country-matrix";

const distance = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });

export async function mountFootprints(): Promise<void> {
  const root = document.querySelector<HTMLElement>("[data-footprints]");
  if (!root || root.dataset.mounted) return;
  root.dataset.mounted = "true";
  const find = <T extends HTMLElement = HTMLElement>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
  const abort = new AbortController();
  const status = find("status");

  const showStatus = (message: string) => {
    status.hidden = false;
    status.dataset.error = "true";
    find("status-message").textContent = message;
    find("retry").hidden = false;
  };
  find("retry").addEventListener("click", () => location.reload(), { signal: abort.signal });

  addEventListener("pagehide", (event) => {
    if (!event.persisted) abort.abort();
  }, { signal: abort.signal });

  try {
    const response = await fetch("/footprints/annual.json", { signal: abort.signal });
    if (!response.ok) throw new Error("足迹数据暂未准备好");
    const data: unknown = await response.json();
    if (!isFootprintData(data)) throw new Error("足迹数据暂时无法读取");

    const years = [...data.years].sort((a, b) => a.year - b.year);
    const totalMeters = years.reduce((sum, entry) => sum + entry.distanceMeters, 0);
    const highest = Math.max(1, ...years.map((entry) => entry.distanceMeters));
    find("distance").textContent = distance.format(totalMeters / 1000);

    const caption = document.createElement("figcaption");
    caption.textContent = "年度里程 · km";
    const rows = document.createElement("div");
    rows.className = "footprints-chart-bars";
    for (const [index, { year, distanceMeters }] of years.entries()) {
      const row = document.createElement("div");
      row.className = "footprints-chart-row";
      const label = document.createElement("small");
      label.textContent = String(year);
      const track = document.createElement("span");
      track.className = "footprints-chart-track";
      const bar = document.createElement("i");
      bar.style.setProperty("--bar", String(Math.max(0.06, distanceMeters / highest)));
      bar.style.setProperty("--tone", String(0.4 + 0.6 * (years.length > 1 ? index / (years.length - 1) : 1)));
      bar.style.setProperty("--delay", `${index * 70}ms`);
      track.append(bar);
      const value = document.createElement("strong");
      value.textContent = distance.format(distanceMeters / 1000);
      row.append(label, track, value);
      rows.append(row);
    }
    find("years").replaceChildren(caption, rows);

    const globe = mountFootprintsGlobe(root, {
      data,
      signal: abort.signal,
      onError: showStatus,
    });
    attachCountryMatrix(root, globe, abort.signal);
  } catch (error) {
    if (abort.signal.aborted) return;
    showStatus(error instanceof Error && !root.dataset.ready ? "足迹数据暂时无法读取，请稍后重试" : "当前浏览器暂时无法显示地球");
  }
}
