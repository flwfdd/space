import { resolveLocalized, type Locale, type Localized } from "@/i18n";
import type { GalleryPhoto } from "@/lib/gallery";

export interface GalleryPhotoEntry extends Omit<GalleryPhoto, "title" | "description" | "location" | "tags"> {
  title?: Localized<string>;
  description?: Localized<string>;
  location?: {
    name: Localized<string>;
    latitude?: number;
    longitude?: number;
    altitude?: number;
  };
  tags?: Localized<string[]>;
}

export const galleryPhotos = [
  {
    filename: "dd06f8c1bf066e03d24d292696223e49886646ff41ab41aef5ac80af90f29e90.jpg",
    title: { zh: "上海，上海！", en: "Shanghai, Shanghai!" },
    description: { zh: "2026 年的最后一个日出", en: "The last sunrise of 2026" },
    capturedAt: "2025-12-27T06:54:51+08:00",
    location: { name: { zh: "光华楼", en: "Guanghua Tower, Fudan University" }, latitude: 31.302, longitude: 121.501, altitude: 105 },
    exif: { camera: "Sony A6400", lens: "E 18-55mm F3.5-5.6 OSS", focalLength: 55, aperture: 5.6, shutterSpeed: 0.01, iso: 200 },
    tags: { zh: ["城市", "日出"], en: ["City", "Sunrise"] },
    width: 6000,
    height: 4000,
    size: 5296791,
    format: "JPEG",
  },
  {
    filename: "62c338a356140229b3ae8035cf6d8af4d2623023360d6ee800827c692863f93c.jpeg",
    title: { zh: "不老屯星空", en: "Bulaotun Starry Sky" },
    description: { zh: "北京补完计划之重走不老屯", en: "Beijing Completion Project: Return to Bulaotun" },
    capturedAt: "2025-04-28T02:57:32+08:00",
    location: { name: { zh: "国家天文台密云站", en: "NAOC Miyun Station" }, latitude: 40.5589, longitude: 116.9779, altitude: 163 },
    exif: { camera: "Sony A6400", lens: "E 18-55mm F3.5-5.6 OSS", focalLength: 18, aperture: 3.5, shutterSpeed: 30, iso: 6400 },
    tags: { zh: ["星空", "银河"], en: ["Stars", "Milky Way"] },
    width: 5359,
    height: 3813,
    size: 4801404,
    format: "JPEG",
  },
] satisfies readonly GalleryPhotoEntry[];

export function localizeGalleryPhoto(photo: GalleryPhotoEntry, lang: Locale): GalleryPhoto {
  return {
    ...photo,
    title: resolveLocalized(photo.title, lang),
    description: resolveLocalized(photo.description, lang),
    location: photo.location && {
      ...photo.location,
      name: resolveLocalized(photo.location.name, lang),
    },
    tags: resolveLocalized(photo.tags, lang),
  };
}
