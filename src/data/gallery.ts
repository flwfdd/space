import type { GalleryPhoto } from "@/lib/gallery";

export const galleryPhotos = [
  {
    filename: "dd06f8c1bf066e03d24d292696223e49886646ff41ab41aef5ac80af90f29e90.jpg",
    title: "上海，上海！",
    description: "2026 年的最后一个日出",
    capturedAt: "2025-12-27T06:54:51+08:00",
    location: { name: "光华楼", latitude: 31.302, longitude: 121.501, altitude: 105 },
    exif: { camera: "Sony A6400", lens: "E 18-55mm F3.5-5.6 OSS", focalLength: 55, aperture: 5.6, shutterSpeed: 0.01, iso: 200 },
    tags: ["城市", "日出"],
    width: 6000,
    height: 4000,
    size: 5296791,
    format: "JPEG",
  },
  {
    filename: "62c338a356140229b3ae8035cf6d8af4d2623023360d6ee800827c692863f93c.jpeg",
    title: "不老屯星空",
    description: "北京补完计划之重走不老屯",
    capturedAt: "2025-04-28T02:57:32+08:00",
    location: { name: "国家天文台密云站", latitude: 40.5589, longitude: 116.9779, altitude: 163 },
    exif: { camera: "Sony A6400", lens: "E 18-55mm F3.5-5.6 OSS", focalLength: 18, aperture: 3.5, shutterSpeed: 30, iso: 6400 },
    tags: ["星空", "银河"],
    width: 5359,
    height: 3813,
    size: 4801404,
    format: "JPEG",
  },
] satisfies readonly GalleryPhoto[];
