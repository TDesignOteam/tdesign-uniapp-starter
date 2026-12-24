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

## 模板使用

本仓库是 GitHub Template 仓库，「Use this template」会复制整个大仓。只需要单个模板时，使用分发脚本（阶段 3 提供）或自行下载对应子目录；旧仓库归档后会在各自 README 指向这里的对应路径。

## 预览站点

Pages 暂时保持现状，5 个工程各有独立站点：

- https://tdesignoteam.github.io/tdesign-uniapp-starter/
- https://tdesignoteam.github.io/tdesign-uniapp-starter-apply/
- https://tdesignoteam.github.io/tdesign-uniapp-starter-vue2-cli/
- https://tdesignoteam.github.io/tdesign-uniapp-starter-vue3-hx/
- https://tdesignoteam.github.io/tdesign-uniapp-starter-vue2-hx/

其中两个 HX 站点的来源是各仓库 `docs` 分支里 HBuilderX GUI 打包的静态产物（相对路径 `./`），不经过 CLI 构建；后续聚合站点只搬运这些产物，不重新编译 HX 工程。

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
