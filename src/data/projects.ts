export interface ProjectImage {
  src: string;
  alt: string;
  width: number;
  height: number;
  kind: "cover" | "icon";
}

export interface ProjectLink {
  label: string;
  href: string;
  icon?: string;
}

export interface Project {
  name: string;
  description: string;
  href: string;
  icon: string;
  period?: string;
  github?: string | string[];
  links?: ProjectLink[];
}

export interface FeaturedProject extends Project {
  image?: ProjectImage;
}

export interface ProjectGroup {
  title: string;
  projects: Project[];
}

export const featuredProjects: FeaturedProject[] = [
  {
    name: "TokenTour",
    description: "交互式 LLM/Agent 教程企划。",
    href: "https://tokentour.flwfdd.xyz",
    github: "https://github.com/flwfdd/TokenTour",
    icon: "mdi:timeline-text-outline",
    period: "2026",
    image: {
      src: "/projects/tokentour.webp",
      alt: "TokenTour · Token 之旅主视觉",
      width: 1200,
      height: 750,
      kind: "cover",
    },
  },
  {
    name: "BIT101",
    description: "校园社区平台、开源组织。",
    href: "https://bit101.cn",
    github: "https://github.com/BIT101-dev",
    icon: "mdi:school-outline",
    period: "2022 – 至今",
    image: {
      src: "/projects/bit101.webp",
      alt: "BIT101 主视觉",
      width: 845,
      height: 528,
      kind: "cover",
    },
  },
  {
    name: "MergeMusic",
    description: "聚合网易云、QQ、bilibili的音乐播放下载平台。",
    href: "http://mergemusic.cn",
    github: ["https://github.com/flwfdd/MergeMusic", "https://github.com/flwfdd/MergeMusicDesktop"],
    links: [{ label: "桌面版", href: "https://desktop.mergemusic.cn/", icon: "mdi:monitor" }],
    icon: "mdi:music-note-outline",
    period: "2020 – 至今",
    image: {
      src: "/projects/mergemusic.webp",
      alt: "MergeMusic 聚合音乐封面",
      width: 1200,
      height: 750,
      kind: "cover",
    },
  },
];

export const projectGroups: ProjectGroup[] = [
  {
    title: "生命在于折腾",
    projects: [
      {
        name: "FluentChat",
        description: "基于 Qt 的即时通讯软件（大三小学期大作业）。",
        href: "https://github.com/flwfdd/FluentChat",
        icon: "mdi:message-text-outline",
        period: "2023",
      },
      {
        name: "北理润",
        description: "基于 x86 汇编写的校园跑酷小游戏（汇编课大作业）。",
        href: "https://github.com/flwfdd/BIT-Run",
        icon: "mdi:gamepad-variant-outline",
        period: "2023",
      },
      {
        name: "memori-screen",
        description: "灵感来自辉光管的 ESP32 五联屏桌面时钟。",
        href: "https://github.com/flwfdd/memori-screen",
        icon: "mdi:chip",
        period: "2021",
      },
      {
        name: "SakuraCloud",
        description: "基于 Vue 和 Flask 的单页面个人云盘。",
        href: "https://github.com/flwfdd/SakuraCloud",
        icon: "mdi:cloud-outline",
        period: "2020",
      },
      {
        name: "ManimOnline",
        description: "基于 Manim 的在线数学动画渲染工具（高中时期作品）。",
        href: "https://github.com/flwfdd/ManimOnline",
        icon: "mdi:animation-outline",
        period: "2020",
      },
    ],
  },
];
