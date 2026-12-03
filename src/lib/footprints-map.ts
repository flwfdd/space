import { isFootprintData } from "./footprints";
import { mountFootprintsGlobe } from "./footprints-globe";
import { attachCountryMatrix } from "./country-matrix";

const number = new Intl.NumberFormat("en");
const distance = new Intl.NumberFormat("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export async function mountFootprints(): Promise<void> {
  const root = document.querySelector<HTMLElement>("[data-footprints]");
  if (!root || root.dataset.mounted) return;
  root.dataset.mounted = "true";
  const find = <T extends HTMLElement = HTMLElement>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
  const abort = new AbortController();
  const status = find("status");
  const controls = root.querySelectorAll<HTMLButtonElement>("[data-map-action]");
  controls.forEach((button) => { button.disabled = true; });

  const showStatus = (message: string) => {
    status.hidden = false;
    status.dataset.error = "true";
    find("status-message").textContent = message;
    find("retry").hidden = false;
  };
  find("retry").addEventListener("click", () => location.reload(), { signal: abort.signal });

  const viewTabs = [...root.querySelectorAll<HTMLButtonElement>("[data-view]")];
  for (const tab of viewTabs) {
    tab.addEventListener("click", () => {
      const view = tab.dataset.view;
      for (const item of viewTabs) item.setAttribute("aria-pressed", String(item === tab));
      find("countries-panel").hidden = view !== "countries";
      find("years-panel").hidden = view !== "years";
      find("country-readout").hidden = view !== "countries";
    }, { signal: abort.signal });
  }

  addEventListener("pagehide", (event) => {
    if (!event.persisted) abort.abort();
  }, { signal: abort.signal });

  try {
    const response = await fetch("/footprints/annual.json", { signal: abort.signal });
    if (!response.ok) throw new Error("足迹数据暂未准备好");
    const data: unknown = await response.json();
    if (!isFootprintData(data)) throw new Error("足迹数据暂时无法读取");

    const years = [...data.years].sort((a, b) => a.year - b.year);
    const entries = [{ year: 0, records: years.reduce((sum, entry) => sum + entry.records, 0),
      distanceMeters: years.reduce((sum, entry) => sum + entry.distanceMeters, 0) }, ...years];
    const range = `${years[0].year} — ${years.at(-1)!.year}`;
    const highestDistance = Math.max(1, ...years.map(({ distanceMeters }) => distanceMeters));
    const buttons: HTMLButtonElement[] = [];

    const chooseStats = (year: number) => {
      const entry = entries.find((entry) => entry.year === year)!;
      for (const button of buttons) button.setAttribute("aria-pressed", String(Number(button.dataset.year) === year));
      find("distance").textContent = distance.format(entry.distanceMeters / 1000);
      find("distance-label").textContent = year ? "年度距离 · km" : "总距离 · km";
      find("records").textContent = number.format(entry.records);
      find("records-label").textContent = year ? "年度记录点" : "总记录点";
      find("period").textContent = year ? `${year} / YEARLY TOTALS` : `${range} / ALL YEARS`;
      find("year-label").textContent = year ? `${year} 年统计` : "累计统计";
    };

    for (const { year, distanceMeters } of entries) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn btn-ghost";
      button.dataset.year = String(year);
      button.setAttribute("aria-label", year ? `查看 ${year} 年统计` : "查看累计统计");
      const bar = document.createElement("span");
      bar.className = "footprints-year-bar";
      bar.style.setProperty("--activity", String(year ? Math.max(0.08, Math.sqrt(distanceMeters / highestDistance)) : 1));
      const label = document.createElement("span");
      label.textContent = year ? String(year) : "全部";
      button.append(bar, label);
      button.addEventListener("click", () => chooseStats(year), { signal: abort.signal });
      buttons.push(button);
    }
    find("years").replaceChildren(...buttons);
    chooseStats(0);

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
