# 架构与组件

## 总体结构

Space 是 Astro 静态站点。构建时生成全部 HTML、CSS、JavaScript 和媒体，运行时不依赖 Node.js 服务或数据库。

笔记的主要流程：

```text
Obsidian Markdown
  → astro-loader-obsidian 读取文件与 frontmatter
  → src/content.config.ts 使用 Zod 4 校验项目字段
  → getCollection 读取并过滤 publish: false
  → Sätteri 渲染正文
  → Astro 生成静态页面
```

`src/content.config.ts` 显式禁用 Loader 自带的 Zod 3 Schema，并使用 `astro/zod` 声明项目需要的字段。扩展字段通过 `.loose()` 保留。

## 路由

| 路由 | 实现 | 职责 |
| --- | --- | --- |
| `/` | `src/pages/index.astro` | 首页 |
| `/about` | `src/pages/about.astro` | 关于页 |
| `/projects` | `src/pages/projects.astro` | 精选项目展台与分组项目索引 |
| `/gallery` | `src/pages/gallery.astro` | 照片墙与照片查看器 |
| `/footprints` | `src/pages/footprints.astro` | 全历史足迹地球、国家图鉴与年度汇总 |
| `/notes` | `src/pages/notes/index.astro` | 按更新时间排序的笔记列表 |
| `/notes/[...id]` | `src/pages/notes/[...id].astro` | 笔记正文、封面、日期和目录 |
| `/en/*` | `src/pages/en/*.astro` | 上述页面的英文版（薄封装复用同一页面组件） |

## 多语言（i18n）

使用 Astro 内置 `i18n` 路由（`locales: ["zh-CN", "en"]`，`defaultLocale: "zh-CN"`，`prefixDefaultLocale: false`），不引入第三方 i18n 库：

- **路由与页面**：中文路径保持不变，英文路径统一加 `/en`。`src/pages/en/*.astro` 仅作为薄入口渲染根路由对应的页面组件；语言由 `Astro.currentLocale` 经 `getLocale()` 判定。`src/pages/en/notes/[...id].astro` 单独调用 `getNoteStaticPaths("en")` 生成英文笔记路径。
- **界面词条**：`src/i18n/ui.ts` 以中文对象为类型基准（`Record<Locale, typeof zh>`），新增词条必须同时补齐英文，否则编译报错。服务端用 `getUi(lang)`，客户端脚本用 `getClientUi()`（读取 `<html lang>`，构建时随交互模块按需打包，无额外请求）。
- **路径工具**：`src/i18n/index.ts` 提供 `localePath(lang, path)`（外链原样返回，英文自动加 `/en`）、`stripLocalePrefix` 和 `switchLocalePath`。站内链接统一经过 `localePath`（含 Gallery ↔ Footprints 联动 URL）。
- **结构化数据**：`src/data/projects.ts` 与 `src/data/gallery.ts` 保持单一数据源，可翻译字段使用 `Localized<T>`（`{ zh, en? }`），通过 `resolveLocalized` / `localizeProject` / `localizeGalleryPhoto` 取值，未提供英文时回退中文。足迹国家英文名由 `Intl.DisplayNames` 按 ISO 代码生成（`getCountryName`），中文 `name` 保留用于地图轮廓匹配。
- **语言切换与 SEO**：Header 采用左品牌（`flwfdd'Space`）、右导航与工具的布局，`中 / EN` 切换与主题切换统一放在最右侧（桌面端位于导航图标之后，移动端位于菜单按钮之前）；`Layout.astro` 自动输出 `<html lang>` 与 `hreflang` 互链，未翻译的笔记通过 `getNoteAlternates` 将英文切换链接回退到 `/en/notes`，避免 404。
- **笔记集合**：`src/lib/notes.ts` 统一按 `en/` 前缀区分语言（`getNoteLocale`、`getNoteSlug`、`getLocalizedNotes`），中文目录不包含英文笔记，`/en/notes` 只列出英文笔记。

`src/layouts/Layout.astro` 提供页面元信息、主题初始化和整体布局。`NotesLayout.astro` 增加笔记目录、大纲及移动端抽屉。

全站导航统一为吸顶纯色半透明毛玻璃（55% 底色 + `blur(16px) saturate(1.2)`，无渐变与页面特例）。`Layout.astro` 的 `immersive` 选项为足迹页提供全宽主区域，地球容器以 `margin-top: -4rem` 与 `100svh` 延伸至导航背后透出地图纹理，字体、设计 token 与波浪页脚保持一致。该选项不定义独立主题。足迹地图按需加载 MapLibre，空间数据在本地跨年聚合为 r7 并分级封顶，不公开位置对应的年份；页面横屏为全幅地球配左右半透明悬浮信息栏（左标题统计、右大洲旗帜与年度横向条形图），竖屏为上下流式布局。`footprints-globe.ts` 封装地球并暴露国家高亮与相机移动接口，`country-matrix.ts` 将手动维护的国家图鉴（`src/data/footprints.ts`）与该接口解耦连接。`footprints-basemap.ts` 在本地地球可用后增加 VersaTiles 的矢量底图与按需地形，远程服务不可用时保留本地轮廓；导入、地理资源和发布说明见 [footprints.md](footprints.md)。

## 客户端交互

项目不设置全局 hydration 框架，交互使用原生浏览器能力：

- `MobileNav.astro`：Header 移动端导航，使用全屏 `<dialog>` 配合 `::backdrop` 磨砂玻璃层（56% 底色 + `blur(24px) saturate(0.85)` 压弱背景干扰，退出时文字先淡出、玻璃再平滑退晕以避免闪帧），菜单项（图标 + 文字，图标以 `oklab` 调和主色与文字色保证对比度）在屏幕中央依次上浮浮现并标出当前页，支持点击空白处、Esc、右上角关闭按钮、背景滚动锁定和桌面尺寸自动关闭。
- `Drawer.astro`：笔记目录与大纲的侧边 `<dialog>` 抽屉，统一处理 Escape、遮罩、焦点、关闭按钮和背景滚动。`showHeader={false}` 隐藏标题栏和分隔线，关闭按钮悬浮在右上角。
- `NoteTree.astro`：递归渲染目录树，使用 `<details>` 展开文件夹，不需要目录脚本。
- `Time.astro`：输出语义化 `<time>`，静态内容按 `Asia/Shanghai` 兜底，随后由浏览器按客户端时区更新。
- `ThemeToggle.astro`：处理 system、light、dark 三种状态；未存储偏好时视为 system。
- `integrations/mermaid.ts`：仅在页面存在 Mermaid 代码块时动态加载渲染器。
- `media-preview.ts`：统一处理正文图片和 Mermaid 的点击及键盘预览入口；`media-lightbox.ts` 在首次点击时加载 PhotoSwipe，复用现有图片和渲染后的 SVG。
- `image-viewer.ts`：Gallery 与笔记共用的 PhotoSwipe 基础层，统一开合动画、缩略图交接、缩放按钮、控件自动隐藏和焦点保护；`image-viewer-launch.ts` 合并加载期间的重复点击，两个入口只负责收集各自的数据与专用界面。
- `gallery-client.ts`：只在 Gallery 页面绑定照片入口与缩略图加载态，首次点击加载 PhotoSwipe；加载过程中合并重复点击，避免跳转到原图。照片墙保留图片比例，按「`.orbit-loader` 呼吸动画 → `low` 模糊占位（`blur(14px)`，淡入后收起动画）→ `mid` 清晰缩略图淡入覆盖」渐进加载，容器在加载期间标记 `aria-busy="true"`，每张图均在 `decode()` 后再过渡以避免解码掉帧；已命中缓存的 `mid` 直接显示，若 `mid` 失败则保留已加载的 `low` 模糊图并收起动画，无 JS 时 `mid` 绘制在上层正常显示。打开放大查看器时加载 `high` 高清图（若缩略图尚未就绪则用已缓存的 `low` 作为 `msrc` 过渡）。悬停或键盘聚焦时只将裁切框内的图片放大至 101.5%，外框保持不变，并显示标题、简介、地点和标签，日期位于右下角；按下时保留轻微缩小反馈。
- `gallery-lightbox.ts`：查看器用中清图作占位、高清图作正式内容，舞台四周不留白（仅桌面信息栏展开时预留右侧栏宽），以 `contain` 让图片长边贴满可用舞台边缘且完整不裁切；「加载原图」的原生 `<progress>` 内嵌于按钮底层，下载时自左向右填充；带经纬度的照片可通过信息面板底部「在足迹中查看」按钮跳转到 `/footprints?at=...` 查看拍摄地，点击青色涟漪定位针可跳回 `/gallery?photo=...` 并自动打开该照片。宽度至少 800px 且横屏时，信息默认展开为右侧栏（开场先预留栏位让照片直接飞向落点，照片起飞约 120ms 后信息栏以 220ms 交叠滑入，与照片几乎同时落定）；其他尺寸使用可下拉关闭的底部抽屉。竖屏展开时，图片、控件和左下信息在同一层同步上移并缩小，背景保持铺满。面板动画从当前画面继续，图片布局动画将屏幕坐标换算到 PhotoSwipe 的缩放坐标，拖动把手直接跟随指针；旋转屏幕会清除旧方向的动画。面板关闭后将焦点还给信息按钮。
- Gallery 和笔记图片展开为 320ms，收回为 400ms，两者共用 `cubic-bezier(0.1, 1, 0.2, 1)` 强减速曲线：起步迅速完成大部分位移，随后缓慢落位，无过冲或回弹。展开时复用缩略图作占位，临时隐藏下方原图，避免出现两份图片；收回时同样隐藏原图，结束后恢复。Gallery 以固定裁切框测量缩略图位置，竖屏收回坐标包含舞台缩放和位移，背景用当前照片双层交叉淡化。减少动态效果时停用动画。无操作时隐藏控件和 Gallery 左下信息，键盘聚焦的控件保持可见。
- `gallery-info.ts` 负责照片说明、元数据和原图按钮的 DOM 渲染。原图通过流式 `fetch` 加载并显示下载进度，切图或关闭时用 `AbortController` 取消未完成请求。图片解码成功后通过 `refreshSlideContent` 更新内容和真实尺寸，并保留当前缩放与位置；同一张照片只更新图片和按钮状态，保留信息面板、焦点及背景。已加载原图的对象 URL 在本次查看期间持续有效，查看器销毁时统一释放，同时取消监听器和计时器。

## 笔记目录

`src/lib/note-tree.ts` 定义目录数据：

```ts
type NoteNode =
  | { type: "file"; name: string; title: string; note: NoteEntry }
  | { type: "folder"; name: string; children: NoteTree };
```

`NoteTree.astro` 递归输出 `<ul>`、`<li>`、`<details>` 和链接。文本由 Astro 自动转义，不使用 `set:html`。当前目录自动展开，当前笔记通过 `aria-current="page"` 标识。

## 样式与静态资源

- Tailwind CSS v4 通过 `@tailwindcss/vite` 接入，配置入口为 `src/styles/global.css`。
- `src/styles/design.css` 定义语义色、表面、文字、边线、基础组件和 Markdown 正文样式。`heading-1`、`heading-2` 等通用类可全局复用，Gallery 与 Projects 共用只含大标题的 `.page-intro` 页头；`.hover-pop` 与 `.btn-ghost` 共用同一套 `--color-list-hover` 回弹渐显背景（320ms，85% 不透明度，从 0.955 倍弹出，通过 `::before` 绘制避免双层底色），覆盖主页菜单、项目展台与操作链接、笔记目录、大纲、最近更新、竖屏菜单及各类幽灵/图标按钮（顶栏横向展开的导航项仅做纯淡入）；加载态统一使用 `.orbit-loader`（三层半透明青色同心圆错落呼吸 + 青色圆心脉动，与首页主视觉呼应，足迹加载与 PhotoSwipe 预加载共用，减少动态效果时放慢并减小振幅），`.prose` 规则仅作用于 Markdown 正文。`src/data/notes/设计系统.md` 是面向使用者与 Agent 的设计规范，示例使用同一套样式。
- `src/styles/projects.css` 只由 Projects 页面导入，数据维护在 `src/data/projects.ts`（仅收录原创公开项目，按开始年份从新到旧排列），整页为纯静态 HTML/CSS：上半部分为 `featuredProjects` 整卡展台，下半部分为 `projectGroups` 分组货架；两者均复用全局 `.hover-pop` 悬停回弹渐显背景，标题文字不变色，货架图标从去饱和恢复主题色。标题链接通过 `::after` 覆盖整张卡片，独立的源码链接置于上层。`src/lib/project-stars.ts` 在构建时从 GitHub REST API 并发读取 Star 数并静态写入页面（`github` 字段填单仓库则取该仓库 Star，填数组则将多个关联仓库的 Star 累加（按钮指向首个仓库），填组织或用户则汇总其前 100 个公开非 fork 仓库的 Star；未填 `github` 时自动识别 GitHub `href`；结果缓存于 `node_modules/.cache/project-stars.json`（有效期 6 小时，不提交仓库），有效期内构建与本地刷新不重复请求；遇到匿名限流（60 次/小时/IP）或超时时回退到上次缓存值并输出警告，无缓存时才省略 Star。支持可选的 `GITHUB_TOKEN` 环境变量将限额提升至 5000 次/小时）。精选卡片可通过 `links` 追加桌面版等独立入口。
- 站点入口统一维护在 `src/data/navigation.ts`（`siteMenus`）：桌面端顶部导航平时只显示图标，悬停或键盘聚焦时按字数精确过渡 `inline-size`（`calc(var(--chars) * 1em + 0.875rem)`），使相邻项切换时宽度严格此消彼长、左侧按钮不抖动，并标出当前页（`aria-current="page"`）；`<li>` 用内边距保留视觉间距且命中区域无缝相接。首页同心圆内展示「欢迎来到范滇东的美丽新世界 / Welcome to flwfdd's Brave New World」，下方为单层无边框的等权场景入口矩阵（全端 3×2，窄屏下收窄外边距；首排为笔记、画廊、博客的纸张与桌面拟态物件，次排为项目、足迹、关于的几何与星球图形，DOM 顺序与键盘焦点顺序一致），样式在 `src/styles/home.css`、轻量交互在 `src/lib/home-scenes.ts`：所有场景默认去色为黑白灰，悬停或聚焦时恢复品牌色并唤醒动效——足迹由 `home-globe.ts` 按需绘制原生 2D Canvas 矢量线稿地球（`globe-land.ts` 内联约 8 KB 的 Natural Earth 简化大陆海岸线，不请求外部地图或国家轮廓）：先用 Canvas `evenodd` 将海岸线栅格化为内存陆地掩码，再对圆盘像素做逆向正交投影采样出无裁切伪影的浅青海洋、白色大陆、海岸线与平滑经纬网，表面叠加 22 个到访国家和地区的橙色足迹点；默认静止，悬停时放大并平滑旋转；画廊将最新两张照片做成与笔记同一光影语言的拍立得相片纸叠放（平时斜叠去色，悬停扇形散开并恢复彩色）；项目为无阴影的彭罗斯三角（三段连续折转的实体梁，三重旋转对称；悬停时以 6.6 秒周期做鲜明的非线性加减速，每次转过 120° 并短暂停顿）；笔记为层叠活页卡扇形展开；博客为正面浅色 SVG 打字机（与笔记共用表面色和轻投影，浅灰键盘槽、纯色键帽和简洁拨杆，保留纸张层次；键帽按下仅有物理下沉位移、不变色；仅在悬停或键盘聚焦时同步击键、字锤、字车、回车走纸，不显示文章文字；移开后保留进度）；关于沿用 `saturn.svg` 的蓝环、外部星环与全部色值；`saturn-bands.ts` 将色带视为球面纬度截面，固定 30° 俯视投影，边界按纬度同步改变曲率、宽度与球面边缘交点，仅保留正面可见弧；球体轮廓固定，星环分前后两层遮挡，悬停时色带纬度以 7 秒周期上下移动 ±8°，外部同心蓝环保持慢速呼吸。地球、打字机和球面色带在离屏、后台或减少动态效果时暂停，重新激活后接续；减少动态效果也会停用彭罗斯三角与土星的循环动画。入口矩阵最大宽度为 26rem，图形默认缩放为 90%，标签继承站点的宋体字体；首页原主视觉尺寸不变。`md`（768px）以下顶部切换为全屏毛玻璃菜单，菜单项为「调和色图标 + 文字」。
- `src/styles/gallery.css` 只由 Gallery 页面导入，包含照片墙和查看器样式；界面元素（遮罩、信息栏、参数标签、徽标与操作按钮）统一采用中性灰白与磨砂质感，背景模糊层降低饱和度，避免抢占照片本身色彩，仅键盘焦点环与链接悬停保留主题青色。
- `src/styles/image-viewer.css` 随共用查看器按需加载，统一控件外观与过渡；`media-lightbox.css` 仅负责笔记预览的页面模糊背景。
- `MarkdownContent.astro` 负责正文容器、复制按钮和媒体预览初始化。
- `public/` 中的文件原样复制到构建产物，小型 SVG 同时作为 `astro-icon` 的本地图标。
- 栅格图片、音频、视频和 PDF 默认使用 Git LFS；公开足迹数据 `public/footprints/annual.json` 和国家轮廓 `public/maps/countries-50m.json` 也使用 Git LFS。`public/**/*.svg`（包括子目录）直接由 Git 管理。
- 路径别名 `@/*` 指向 `src/*`。
