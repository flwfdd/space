import { SATURN_BANDS, saturnCapPath } from "./saturn-bands";

/** Run a scene only while the card is active, visible, and motion is allowed. */
function animateCard(card: HTMLElement, render: (seconds: number) => void, signal: AbortSignal) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false;
  let frame = 0;
  let elapsed = 0;
  let previous = 0;

  const tick = (now: number) => {
    if (previous) elapsed += Math.min((now - previous) / 1000, 0.05);
    previous = now;
    render(elapsed);
    frame = requestAnimationFrame(tick);
  };
  const update = () => {
    cancelAnimationFrame(frame);
    previous = 0;
    const active = card.matches(":hover, :focus-visible");
    if (visible && active && !document.hidden && !motion.matches && !signal.aborted) {
      frame = requestAnimationFrame(tick);
    }
  };
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  });
  observer.observe(card);
  for (const event of ["pointerenter", "pointerleave", "focus", "blur"]) {
    card.addEventListener(event, update, { signal });
  }
  document.addEventListener("visibilitychange", update, { signal });
  addEventListener("pageshow", update, { signal });
  addEventListener("pagehide", () => { cancelAnimationFrame(frame); previous = 0; }, { signal });
  motion.addEventListener("change", update, { signal });
  signal.addEventListener("abort", () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
  }, { once: true });
}

function initTypewriter(card: HTMLElement, signal: AbortSignal) {
  const keys = [...card.querySelectorAll<SVGGElement>(".tw-key")];
  const carriage = card.querySelector<SVGGElement>(".tw-carriage");
  const lever = card.querySelector<SVGGElement>(".tw-lever");
  const lines = card.querySelector<SVGGElement>(".tw-paper-lines");
  const hammer = card.querySelector<SVGGElement>(".tw-hammer");
  if (!keys.length || !carriage) return;
  const sequence = [12, 5, 19, 8, 23, 2, 16, 10, 25, 6, 21, 14, 4, 27, 17, 9];
  let lastKey = -1;

  animateCard(card, (seconds) => {
    const cycle = seconds % 4.6;
    const typing = cycle < 3.68;
    const column = Math.min(16, Math.floor(cycle / 0.23));
    const striking = typing && cycle % 0.23 < 0.09;
    const key = striking ? sequence[column] % keys.length : -1;
    if (key !== lastKey) {
      keys[lastKey]?.classList.remove("is-pressed");
      keys[key]?.classList.add("is-pressed");
      lastKey = key;
    }
    const returning = Math.max(0, Math.min(1, (cycle - 3.88) / 0.56));
    const travel = column * 1.25 * (1 - returning) ** 3;
    carriage.style.translate = `${-travel}px 0`;
    lever?.classList.toggle("is-return", cycle > 3.7 && cycle < 4.15);
    hammer?.classList.toggle("is-striking", striking);
    // Three identical groups of rules make a 24-unit paper feed seamless.
    const feeds = Math.floor(seconds / 4.6) % 3;
    if (lines) lines.style.translate = `0 ${-(feeds + returning) * 8}px`;
  }, signal);
}

function initSaturn(card: HTMLElement, signal: AbortSignal) {
  const bands = [...card.querySelectorAll<SVGPathElement>("[data-saturn-band]")];
  if (bands.length !== SATURN_BANDS.length) return;
  animateCard(card, (seconds) => {
    // One shared latitude offset preserves the bands' order and spacing.
    // Their projected widths, curvature and limb intersections change together.
    const drift = Math.sin(seconds * 2 * Math.PI / 7) * 8;
    bands.forEach((band, index) => {
      band.setAttribute("d", saturnCapPath(SATURN_BANDS[index].latitude + drift));
    });
  }, signal);
}

export function initHomeScenes() {
  const controller = new AbortController();
  const { signal } = controller;
  document.querySelectorAll<HTMLCanvasElement>("[data-home-globe]").forEach((canvas) => {
    const card = canvas.closest<HTMLElement>(".home-card");
    if (!card) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      void import("./home-globe").then(({ createHomeGlobe }) => {
        if (signal.aborted) return;
        const render = createHomeGlobe(canvas, signal);
        if (render) animateCard(card, render, signal);
      });
    }, { rootMargin: "120px" });
    observer.observe(canvas);
    signal.addEventListener("abort", () => observer.disconnect(), { once: true });
  });
  document.querySelectorAll<HTMLElement>("[data-typewriter]").forEach((card) => initTypewriter(card, signal));
  document.querySelectorAll<HTMLElement>("[data-saturn]").forEach((card) => initSaturn(card, signal));
  addEventListener("pagehide", (event) => {
    if (!event.persisted) controller.abort();
  }, { signal });
}
