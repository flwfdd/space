import { visitedCountries } from "@/data/footprints";
import type { FootprintsGlobe } from "./footprints-globe";

const countriesByCode = new Map(visitedCountries.map((country) => [country.code, country]));

/** Wire the server-rendered continent dot matrix to the globe's public interface. */
export function attachCountryMatrix(root: HTMLElement, globe: FootprintsGlobe, signal: AbortSignal): void {
  const dots = [...root.querySelectorAll<HTMLButtonElement>("[data-country-dot]")];
  const readout = root.querySelector<HTMLElement>("[data-country-readout]")!;
  const defaultReadout = readout.textContent ?? "";

  for (const dot of dots) {
    const code = dot.dataset.countryDot!;
    const country = countriesByCode.get(code);
    if (!country) continue;
    const preview = () => {
      globe.highlightCountry(code);
      readout.textContent = `${country.name} · ${country.continent}`;
    };
    const restore = () => {
      globe.highlightCountry(null);
      readout.textContent = defaultReadout;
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
