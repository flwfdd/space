import { getCountryByCode, getCountryName } from "@/data/footprints";
import { getClientLocale } from "@/i18n";
import { getClientUi } from "@/i18n/ui";
import type { FootprintsGlobe } from "./footprints-globe";

/** Wire the server-rendered continent flag stacks to the globe's public interface. */
export function attachCountryMatrix(root: HTMLElement, globe: FootprintsGlobe, signal: AbortSignal): void {
  const lang = getClientLocale();
  const messages = getClientUi().footprints;
  const dots = [...root.querySelectorAll<HTMLButtonElement>("[data-country-dot]")];
  const count = root.querySelector<HTMLElement>("[data-country-count]")!;
  const label = root.querySelector<HTMLElement>("[data-country-label]")!;
  const defaultCount = count.textContent ?? "";
  const defaultLabel = label.textContent ?? "";

  for (const dot of dots) {
    const code = dot.dataset.countryDot!;
    const country = getCountryByCode(code);
    if (!country) continue;
    const preview = () => {
      globe.highlightCountry(code);
      count.textContent = getCountryName(country, lang);
      label.textContent = messages.continents[country.continent] ?? country.continent;
    };
    const restore = () => {
      globe.highlightCountry(null);
      count.textContent = defaultCount;
      label.textContent = defaultLabel;
    };
    dot.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "mouse") preview();
    }, { signal });
    dot.addEventListener("pointerleave", restore, { signal });
    dot.addEventListener("focus", preview, { signal });
    dot.addEventListener("blur", restore, { signal });
    dot.addEventListener("click", () => globe.flyToCountry(code), { signal });
  }
}
