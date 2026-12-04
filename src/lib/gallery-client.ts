import { galleryPhotos } from "@/data/gallery";
import { getClientUi } from "@/i18n/ui";
import { launchImageViewer } from "@/lib/image-viewer-launch";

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
