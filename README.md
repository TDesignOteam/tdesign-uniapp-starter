# TDesign Uniapp Starter 大仓

TDesignOteam 下 TDesign Uniapp 相关的示例与模板工程统一收拢在此仓库。每个 `apps/*` 都是可独立运行、独立安装依赖的完整工程，**根仓库只做脚本编排与说明，不做依赖提升、不接管各 app 的 lockfile**（尤其是 HBuilderX 工程需要保持独立的工程根目录）。

## 工程一览

| 目录 | 类型 | 说明 |
| --- | --- | --- |
| `apps/starter` | Vue3 CLI | 通用模板，含 `develop`（完整）与 `template`（极简）分支的历史内容 |
| `apps/starter-apply` | Vue3 CLI | 活动报名类模板 |
| `apps/starter-vue2-cli` | Vue2 CLI | Vue2 CLI 模式组件库示例 |
| `apps/starter-vue3-hx` | Vue3 HBuilderX | 组件库示例 + `uni_modules` 插件发布工程 |
| `apps/starter-vue2-hx` | Vue2 HBuilderX | Vue2 版组件库示例 |
| `apps/tdesign-x-kit` | uni-app x (HBuilderX) | 88 组件 / 90 页的 uni-app x 转化工程，自带独立验收链（见下） |

```bash
# 列出各 app 及其类型
pnpm run list:apps
```

## 开发方式

各工程保持原有命令，先进入对应目录再安装依赖：

```bash
cd apps/starter
pnpm install
pnpm run dev:h5
```

HBuilderX 工程用 HBuilderX 的「文件 → 导入 → 从本地目录导入」选择 `apps/starter-vue3-hx`（或 `apps/starter-vue2-hx`）。HBuilderX 以目录为项目边界，不要求该目录是 git 仓库根；`uni_modules` 插件目录仍是实体目录，可右键「发布到插件市场」。

`apps/tdesign-x-kit` 是 uni-app x（`.uvue`）工程，与上面 5 个 uni-app 工程的同步链路、编译门禁、聚合站点相互独立：源码在 `uni_modules/tdesign-uniapp-x-lite`，验收脚本在 `tools/`，进入该目录后运行 `node tools/verify-all.mjs` 做全量验收（22 静态门禁 + 28 交互门禁 + 5 端编译 + 总览基线 + 90 页 CDP + Web 打包，合计 54 项），`node tools/verify-all.mjs --skip-heavy` 只跑静态门禁。

验收分层（按耗时审计结果）：默认全量 54 项约 14 分钟；日常迭代用 `node tools/verify-all.mjs --fast`（静态 + 5 端编译 + 8 个高价值交互门禁 + 12 页 CDP 抽样，32 项约 6 分钟）或 `--skip-heavy`（仅 22 个静态门禁，约 3s）；`node tools/verify-all.mjs --audit` 打印各门禁耗时排名（结果写入 `tools/out/acceptance.json` 的 `ms`/`durationMs`）。耗时大头为 `multiend-verify`(82s)、`prop-behavior-interaction-verify`(81s)、`pages-verify`(58s)、`payload-context-interaction-verify`(50s)，均为历史上捕获过真实缺陷的门禁，故保留而非删除。

`uni_modules/tdesign-uniapp-x-lite/components/t-loading` 的 circular 形态：Web 直接用官方 `conic-gradient + radial mask`；App 蒸汽模式不支持该 CSS（官方 `background-image` 仅支持 3 参数 `linear-gradient`，`DrawableContext` 在 Vapor 全端不支持），故组件内保留两条矢量实现并用 `CIRCULAR_NATIVE` 开关切换：

- `true`（当前）：uni-app x 内置 `<loading>`，系统 GPU 线程渲染、不受主线程繁忙影响，`border-color` 支持 `color` 任意着色（含按钮内白色 loading），`paused` 对接 `pause` / `loading` 属性；形态是纯色细环带缺口，无渐变。
- `false`：官方 `<canvas>` 组件 + `arc()` 按 conic-gradient 公式做 36 段矢量渐隐弧，`globalAlpha` 逐段还原渐变并随 UTS 12 帧旋转重绘，视觉更贴官方渐隐 C 环但更淡、需每帧重绘。

两条实现均不使用位图 PNG 或第三方 UTS 插件；`createConicGradient` 虽在文档中出现，但 App UTS 类型未声明且运行时不可靠。

示例形态对齐以官方 live 页（`static.tdesign.tencent.com/uniapp/live/#/pages-more/*`）与 `packages/uniapp-components/<c>/_example/<c>/<sub>/index.vue` 子示例为准：link 为 3 组 7 段全宽 `space-evenly` 行，Layout 为官方 `col` 聚合页的 3 行 base + gutter 行，Fab 为 4 个通栏 outline 按钮 + 骨架背景组，Typography 为 `paragraph` 聚合页 5 段形态（text/title 附属页共用官方 header 文案），按官方 `paragraph/_example/*/index.vue` 的完整实例承载：组合用法含 2 个标题、mark/strong/code 混排、正文与两组项目列表，可复制两实例、文本省略三配置。长文本用 `t-text` / `t-paragraph` 内的 `t-typography-text` / `t-typography-para` 自定义类限定宽度（App 蒸汽模式 `max-width: 100%` 不支持，只接受 number/px），避免在 390px 视口溢出。`tools/demo-variety-verify.mjs` 的变化度按子示例段 + 行容器归组，跨段复用官方组合不算退化；Layout 两页的重复栅格单元由 `demo.variety.grid` 专项对账，官方纯分组页（badge/icon/image/popover 等 7 页）由 `demo.variety.plain` 与 `shape.plainGroups` 保证「无虚构子示例标题、实例不丢」。`t-fab` 拖拽模式由 `t-draggable` 的 `t-draggable--fab` 单类负责 `position: fixed` + `right/bottom`，内层 `.t-fab--draggable` 改 `relative`，避免双层 fixed 把按钮定位到视口外导致手势无法命中。App 蒸汽模式组件样式隔离，该规则必须定义在 `t-draggable.uvue` 自身（由 `steamCss.customClassRules` 守卫）；`onMove` 需 `e.preventDefault()` 阻止 `scroll-view` 抢走 touchmove 手势，否则表现为页面滚动但按钮拖不动。`officialApi.fab.dragMove` 用真实 `Input.dispatchTouchEvent` 断言 Web 位移生效，App 端另有模拟器手势实测。该经验已泛化到 `t-slider` / `t-pull-down-refresh` 的 `onMove`（只在真实拖动/下拉时 `preventDefault`，不妨碍普通滚动），由 `steamCss.touchMoveGuard` 检查所有 `@touchmove` 处理函数；`gesture-interaction-verify` 覆盖 SwipeCell / Slider / PullDownRefresh / Draggable 自由与 vertical 方向的真实位移（8 项）。iOS 模拟器蒸汽模式另做过端到端手势实测：`t-draggable` 自由与 vertical 实例位移、`t-slider` 蓝条随拖动延长、`t-swipe-cell` 右滑露出收藏/删除操作项、`t-pull-down-refresh` 下拉触发 refresh、`t-fab` 拖拽位移与滚动自动收缩，页面均未发生误滚动。`t-fab` 有 `text` 时用 `shape="round"` 胶囊（宽度随内容、单行文字），无 `text` 才是 96rpx 圆形，避免「分享给朋友 / 拖我」被压成竖排；`slotMode` 承载官方 collapsible 形态：`t-demo-page` 的 `scroll-view` 用 `scroll-y` + `@scroll` 转发滚动，fab demo 页据此在「三项展开胶囊」与「chevron-left 收缩小圆」间切换，600ms 停止滚动后恢复。

官方 `desc` 之外的虚构子示例标题已全量收口（57 处 → 0），由 `shape.extraSegments = 0` 满额棘轮约束（收口只删标题、不删组件实例与交互状态载体）；`demo-coverage` 的 `blocks` 按「官方 title 分组数 + desc 子示例数」对账，不把 `<t-demo-header>` 与无文案的 `<t-demo padding>` 算作子示例块。

88 个 demo 页的公共外壳已抽为 `t-demo-page`（对齐官方 `t-demo-header` + `t-demo` 的分层）：组件统一承载标题/描述/页面容器与默认插槽，页面只保留 `page__group` / `page__sub` / `page__row` 内容；`:section="false"` 走官方无白卡片版式。`tools/demo-shell-verify.mjs` 对账复用率、无重复标题节点、插槽与版式开关、导航标题一致性。`tools/out/` 与 `unpackage/` 为本地产物，不入库；其中 `device-coverage` 与 `geometry` 两个静态门禁依赖本地证据（真机巡检截图 `tools/out/device/*.png`、逐页指纹 `tools/out/ui/page-*.json`），干净 clone 需先跑 `device-pages-screenshot.mjs` 与 `pages-verify.mjs` 生成；`geometry.nodes` 阈值已上调至 ≥ 2100，旧证据需重新生成。

首页 `pages/index/index.uvue` 对齐官方 `tdesign-uniapp/example/src/pages/home`：TDesign logo + 7 个官方分类卡片 + 官方图标 + 页脚服务声明，由 `tools/home-alignment-verify.mjs` 对账分类名、图标、77 个官方子项文案与 67 个本工程 demo 页映射。另有多项静态守卫：`demo-official-verify`（官方示例对账）、`demo-example-shape-verify`（子示例形态 + 属性类型/事件/资源/空段守卫）、`template-vars-verify`（模板变量）、`steam-css-verify`（App 蒸汽模式 CSS 后代选择器）、`types-export-verify`（统一类型出口）。

按组件逐批对齐官方 TDesign uniapp 时，用 `node tools/alignment-audit.mjs [--top 20]` 生成「prop 类型语义差异 + 分区文案缺口 + 示例实例缺口」的排行与 `tools/out/alignment.json`，每轮复跑看收敛；它与 21 个静态门禁的字段数/分组数口径互补。

## 模板使用

本仓库是 GitHub Template 仓库，「Use this template」会复制整个大仓。只需要单个模板时用分发脚本：

```bash
node scripts/create-template.mjs starter-vue3-hx my-app
```

脚本会复制 `apps/<name>` 并排除 `node_modules`、`dist`、`unpackage` 等目录。

## HBuilderX CLI 自动化

本机 HBuilderX 自带 cli（默认 `/Applications/HBuilderX.app/Contents/MacOS/cli`，可用 `HBUILDERX_CLI` 覆盖），根脚本封装了三类操作：

```bash
pnpm run check:compile                          # 两个 HX 工程纯 CLI 编译 + lsp lint（lint 缺平台配置只告警）
pnpm run check:plugin -- --dry-publish          # 发布前校验；不带参数时用 uni_modules --validate
pnpm run preview:publish -- --app starter-vue3-hx   # cli publish web 生成 H5 并提交到 dist/<app> 分支
```

`check:compile` 默认只跑插件版本与示例一致的 `starter-vue3-hx`；加 `-- --all` 会带上 `starter-vue2-hx`（该工程插件仍是 0.7.1，缺 1.1.0 的 comment 组件，编译会如实报错），`-- --with-lint` 才执行耗时较长的 `lsp lint`。`check:plugin` 加 `-- --dry-publish` 改用 `--publish --dryRun --json`。

`preview:publish` 会先 `cli publish web`，校验产物资源为相对路径，再用临时 git 索引构造 orphan 提交并 push 到 `dist/<app>`（不切换当前工作区）；加 `--dry-run` 只生成不提交。`dist/*` 是 orphan 产物分支（不含 workflow 文件），脚本在 push 后会发 `repository_dispatch`(`preview-updated`) 自动触发聚合 Pages；也可用 `workflow_dispatch` 手动触发。CLI 需要 HBuilderX 已启动且项目可访问；Linux CLI 版本可用于自托管 CI runner。

## 同步链路

组件、示例与页面清单的源头在 `Tencent/tdesign-miniprogram`，一次同步用单入口脚本串起所有步骤：

```bash
pnpm run sync:all                 # 源大仓 init → 各 app alias 后处理 → pages.json 一致性断言 → 编译感知
pnpm run sync:all -- --skip-init # 只跑后处理与校验
```

可用 `TDESIGN_MINIPROGRAM_ROOT` / `TDESIGN_STARTER_APPS_ROOT` 覆盖默认路径。各工程对 `@tdesign/uniapp` 的处理不同：`starter-vue3-hx` 需替换为 `uni_modules` 相对路径，`starter-vue2-hx` 只需给样式 alias 加 `~`，`starter-vue2-cli` 靠 npm 包或 `--alias` 开关解析，无需替换。

## 预览站点

聚合站点：https://tdesignoteam.github.io/tdesign-uniapp-starter/ ，按 `/<app 名>/` 子路径访问 5 个工程的 H5 预览，根页是模板总览。

- `starter` / `starter-apply` 由 `aggregate-pages.yml` 在 CI 里 `build:h5` 构建
- `starter-vue2-cli` 与两个 HX 工程的预览是既有静态产物，分别提交在 orphan 分支 `dist/starter-vue2-cli`、`dist/starter-vue3-hx`、`dist/starter-vue2-hx`；聚合 workflow 只 checkout 搬运、不重新编译（产物使用相对路径 `./`，可直接放到子路径，也避开 vue2-cli 旧 lockfile 与 1.1.0 comment 组件不匹配的问题）

原 4 个独立站点在旧仓归档前仍可访问。

## 与 tdesign-miniprogram 的关系

组件源码与示例源头仍在 `Tencent/tdesign-miniprogram`：

- `packages/uniapp-components` → `pnpm run uniapp -- run init` → 各工程的 `uni_modules/*/components`、`pages-more`
- 各 app 的 `script/publish-tdesign-uniapp`、`script/replace-alias` 等脚本负责同步 dist 与替换 alias
- 同步脚本的源仓库路径通过 `TDESIGN_MINIPROGRAM_ROOT` 环境变量指定（默认同级目录）

本大仓暂不与 `tdesign-miniprogram` 合并。

## 迁移说明

使用 `git subtree add` 把 4 个原仓库的 `develop` 分支历史并入 `apps/<name>`，容器仓自身内容以一次 rename commit 下沉到 `apps/starter`，历史均保留。原仓库在聚合站点上线后归档。

## License

[MIT](LICENSE)
