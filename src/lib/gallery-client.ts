import { galleryPhotos } from "@/data/gallery";
import { getClientUi } from "@/i18n/ui";
import { launchImageViewer } from "@/lib/image-viewer-launch";

function bindImageLoading(trigger: HTMLElement): void {
  const media = trigger.querySelector<HTMLElement>(".gallery-item-media");
  const image = media?.querySelector<HTMLImageElement>(".gallery-item-photo");
  const placeholder = media?.querySelector<HTMLImageElement>(".gallery-item-placeholder");
  if (!media || !image) return;

  const whenDecoded = (img: HTMLImageElement, done: () => void) => {
    if (img.complete) {
      if (img.naturalWidth > 0) void img.decode().catch(() => {}).finally(done);
      return;
    }
    img.addEventListener("load", () => {
      void img.decode().catch(() => {}).finally(done);
    }, { once: true });
  };
  const settle = (loaded: boolean) => {
    media.classList.remove("is-loading");
    media.classList.add(loaded ? "is-loaded" : "is-error");
    media.removeAttribute("aria-busy");
  };
  if (image.complete) {
    settle(image.naturalWidth > 0);
    return;
  }
  media.classList.add("is-loading");
  media.setAttribute("aria-busy", "true");
  if (placeholder) {
    whenDecoded(placeholder, () => {
      if (media.classList.contains("is-loading")) media.classList.add("has-placeholder");
    });
  }
  whenDecoded(image, () => settle(true));
  image.addEventListener("error", () => settle(false), { once: true });
}

export function initGallery(): void {
  const triggers = Array.from(document.querySelectorAll<HTMLAnchorElement>("[data-gallery-trigger]"));

  const openPhoto = async (index: number) => {
    const trigger = triggers[index];
    if (!Number.isInteger(index) || !trigger) return;
    try {
      await launchImageViewer(trigger, async () => {
        const { openGalleryLightbox } = await import("@/lib/gallery-lightbox");
        await openGalleryLightbox(galleryPhotos, index, trigger);
      });
    } catch (error) {
      console.error(getClientUi().gallery.previewFailed, error);
      window.location.assign(trigger.href);
    }
  };

  for (const trigger of triggers) {
    if (trigger.dataset.galleryBound) continue;
    trigger.dataset.galleryBound = "true";
    bindImageLoading(trigger);
    trigger.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      void openPhoto(Number(trigger.dataset.galleryIndex));
    });
  }

  const requested = new URLSearchParams(location.search).get("photo");
  if (!requested) return;
  const index = galleryPhotos.findIndex((photo) => photo.filename === requested || photo.filename.startsWith(`${requested}?`));
  if (index >= 0) {
    triggers[index]?.scrollIntoView({ block: "nearest" });
    void openPhoto(index);
  }
}
