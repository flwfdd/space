import { getClientUi } from "@/i18n/ui";
import { launchImageViewer } from "@/lib/image-viewer-launch";

const TRIGGER_SELECTOR = ".prose img, .prose pre.mermaid";

function canPreview(element: HTMLElement): boolean {
  return !(element instanceof HTMLImageElement && element.closest("a"));
}

function previewLabel(element: HTMLElement): string {
  const messages = getClientUi().markdown;
  if (!(element instanceof HTMLImageElement)) return messages.zoomMermaid;
  return element.alt ? messages.zoomImageAlt(element.alt) : messages.zoomImage;
}

async function openPreview(trigger: HTMLElement) {
  try {
    await launchImageViewer(trigger, async () => {
      const { openMediaLightbox } = await import("./media-lightbox");
      await openMediaLightbox(trigger);
    });
  } catch (error) {
    console.error(getClientUi().markdown.mediaLoadFailed, error);
    if (trigger instanceof HTMLImageElement) {
      window.open(trigger.currentSrc || trigger.src, "_blank", "noopener");
    }
  }
}

export function initMediaPreview(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>(TRIGGER_SELECTOR).forEach((trigger) => {
    if (!canPreview(trigger) || trigger.dataset.previewBound) return;
    trigger.dataset.previewBound = "true";
    trigger.classList.add("media-preview-trigger");
    trigger.tabIndex = 0;
    trigger.setAttribute("role", "button");
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-label", previewLabel(trigger));

    trigger.addEventListener("click", (event) => {
      if (event.target instanceof Element && event.target.closest("button, a")) return;
      void openPreview(trigger);
    });
    trigger.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      if (event.target instanceof Element && event.target.closest("button, a")) return;
      event.preventDefault();
      void openPreview(trigger);
    });
  });
}
