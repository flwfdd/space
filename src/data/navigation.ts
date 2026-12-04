export interface SiteMenu {
  name: string;
  href: string;
  icon: string;
}

export const siteMenus: SiteMenu[] = [
  { name: "笔记", href: "/notes", icon: "mdi:notebook-outline" },
  { name: "项目", href: "/projects", icon: "mdi:lightbulb-outline" },
  { name: "画廊", href: "/gallery", icon: "mdi:camera-outline" },
  { name: "足迹", href: "/footprints", icon: "mdi:earth" },
  { name: "博客", href: "https://blog.flwfdd.xyz", icon: "mdi:script-text-outline" },
  { name: "关于", href: "/about", icon: "mdi:account-circle-outline" },
];
