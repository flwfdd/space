import { resolveLocalized, type Locale, type Localized } from "@/i18n";

export interface ProjectImage {
  src: string;
  alt: Localized<string>;
  width: number;
  height: number;
  kind: "cover" | "icon";
}

export interface ProjectLink {
  label: Localized<string>;
  href: string;
  icon?: string;
}

export interface Project {
  name: string;
  description: Localized<string>;
  href: string;
  icon: string;
  period?: Localized<string>;
  github?: string | string[];
  links?: ProjectLink[];
}

export interface FeaturedProject extends Project {
  image?: ProjectImage;
}

export interface ProjectGroup {
  title: Localized<string>;
  projects: Project[];
}

export interface ResolvedProjectLink {
  label: string;
  href: string;
  icon?: string;
}

export interface ResolvedProject {
  name: string;
  description: string;
  href: string;
  icon: string;
  period?: string;
  github?: string | string[];
  links?: ResolvedProjectLink[];
  image?: {
    src: string;
    alt: string;
    width: number;
    height: number;
    kind: "cover" | "icon";
  };
}

export interface ResolvedProjectGroup {
  title: string;
  projects: ResolvedProject[];
}

export const featuredProjects: FeaturedProject[] = [
  {
    name: "TokenTour",
    description: {
      zh: "交互式 LLM/Agent 教程企划。",
      en: "An interactive explorable on the LLM & Agent stack.",
    },
    href: "https://tokentour.flwfdd.xyz",
    github: "https://github.com/flwfdd/TokenTour",
    icon: "mdi:timeline-text-outline",
    period: "2026",
    image: {
      src: "/projects/tokentour.webp",
      alt: { zh: "TokenTour · Token 之旅主视觉", en: "TokenTour key visual" },
      width: 1200,
      height: 750,
      kind: "cover",
    },
  },
  {
    name: "BIT101",
    description: {
      zh: "校园社区平台、开源组织。",
      en: "A campus community platform and open-source organization at BIT.",
    },
    href: "https://bit101.cn",
    github: "https://github.com/BIT101-dev",
    icon: "mdi:school-outline",
    period: { zh: "2022 – 至今", en: "2022 – Present" },
    image: {
      src: "/projects/bit101.webp",
      alt: { zh: "BIT101 主视觉", en: "BIT101 key visual" },
      width: 845,
      height: 528,
      kind: "cover",
    },
  },
  {
    name: "MergeMusic",
    description: {
      zh: "聚合网易云、QQ、bilibili的音乐播放下载平台。",
      en: "A unified music player and downloader for NetEase, QQ Music, and Bilibili.",
    },
    href: "http://mergemusic.cn",
    github: ["https://github.com/flwfdd/MergeMusic", "https://github.com/flwfdd/MergeMusicDesktop"],
    links: [{ label: { zh: "桌面版", en: "Desktop" }, href: "https://desktop.mergemusic.cn/", icon: "mdi:monitor" }],
    icon: "mdi:music-note-outline",
    period: { zh: "2020 – 至今", en: "2020 – Present" },
    image: {
      src: "/projects/mergemusic.webp",
      alt: { zh: "MergeMusic 聚合音乐封面", en: "MergeMusic cover" },
      width: 1200,
      height: 750,
      kind: "cover",
    },
  },
];

export const projectGroups: ProjectGroup[] = [
  {
    title: { zh: "生命在于折腾", en: "Life Is for Tinkering" },
    projects: [
      {
        name: "FluentChat",
        description: {
          zh: "基于 Qt 的即时通讯软件（大三小学期大作业）。",
          en: "A Qt-based instant messaging app (junior-year summer project).",
        },
        href: "https://github.com/flwfdd/FluentChat",
        icon: "mdi:message-text-outline",
        period: "2023",
      },
      {
        name: "北理润",
        description: {
          zh: "基于 x86 汇编写的校园跑酷小游戏（汇编课大作业）。",
          en: "A campus parkour game written in x86 assembly (assembly course project).",
        },
        href: "https://github.com/flwfdd/BIT-Run",
        icon: "mdi:gamepad-variant-outline",
        period: "2023",
      },
      {
        name: "memori-screen",
        description: {
          zh: "灵感来自辉光管的 ESP32 五联屏桌面时钟。",
          en: "A Nixie-inspired five-screen ESP32 desk clock.",
        },
        href: "https://github.com/flwfdd/memori-screen",
        icon: "mdi:chip",
        period: "2021",
      },
      {
        name: "SakuraCloud",
        description: {
          zh: "基于 Vue 和 Flask 的单页面个人云盘。",
          en: "A single-page personal cloud drive built with Vue and Flask.",
        },
        href: "https://github.com/flwfdd/SakuraCloud",
        icon: "mdi:cloud-outline",
        period: "2020",
      },
      {
        name: "ManimOnline",
        description: {
          zh: "基于 Manim 的在线数学动画渲染工具（高中时期作品）。",
          en: "An online math animation renderer powered by Manim (high school project).",
        },
        href: "https://github.com/flwfdd/ManimOnline",
        icon: "mdi:animation-outline",
        period: "2020",
      },
    ],
  },
];

export function localizeProject(project: FeaturedProject, lang: Locale): ResolvedProject {
  return {
    name: project.name,
    description: resolveLocalized(project.description, lang),
    href: project.href,
    icon: project.icon,
    period: resolveLocalized(project.period, lang),
    github: project.github,
    links: project.links?.map((link) => ({
      ...link,
      label: resolveLocalized(link.label, lang),
    })),
    image: project.image && {
      ...project.image,
      alt: resolveLocalized(project.image.alt, lang),
    },
  };
}

export function localizeProjectGroup(group: ProjectGroup, lang: Locale): ResolvedProjectGroup {
  return {
    title: resolveLocalized(group.title, lang),
    projects: group.projects.map((project) => localizeProject(project, lang)),
  };
}
