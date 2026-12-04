import { localePath, type Locale } from "@/i18n";
import { getUi } from "@/i18n/ui";

export type SiteMenuKey = "notes" | "projects" | "gallery" | "footprints" | "blog" | "about";

export interface SiteMenu {
  key: SiteMenuKey;
  href: string;
  icon: string;
}

export interface ResolvedSiteMenu extends SiteMenu {
  name: string;
}

const siteMenus: SiteMenu[] = [
  { key: "notes", href: "/notes", icon: "mdi:notebook-outline" },
  { key: "projects", href: "/projects", icon: "mdi:lightbulb-outline" },
  { key: "gallery", href: "/gallery", icon: "mdi:camera-outline" },
  { key: "footprints", href: "/footprints", icon: "mdi:earth" },
  { key: "blog", href: "https://blog.flwfdd.xyz", icon: "mdi:script-text-outline" },
  { key: "about", href: "/about", icon: "mdi:account-circle-outline" },
];

export function getSiteMenus(lang: Locale): ResolvedSiteMenu[] {
  const messages = getUi(lang);
  return siteMenus.map((menu) => ({
    ...menu,
    name: messages.nav[menu.key],
    href: localePath(lang, menu.href),
  }));
}
