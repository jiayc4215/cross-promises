# 更新日志

本文件记录 `cross-promises` 的重要变更，版本号遵循语义化版本，链接指向 GitHub 仓库。

## [未发布]

### 文档

- 补全 `src/platform.js` 的全部用法：自动检测、`setPlatform` 入参、`withPlatform`、`createPlatformProxy`、可用性检测与 `UnsupportedApiError`。
- 新增「支持的 API」清单，按 17 个分类列出 152 个 API 封装，并说明 task、`getApp` 与上下文类 API 的差异。
- `CONTRIBUTING.md` 对齐当前工程结构：构建产物、小程序 npm 入口、文档同步要求与发布流程。

### 其它

- 修正阅读文档中的导出口径：当前入口共 167 条导出。

## [0.0.6] - 2026-11-30

### 变更

- 小程序构建产物开启压缩，减小 `miniprogram_npm` 包体积。

## [0.0.5] - 2026-11-30

### 修复

- 修正小程序「构建 npm」入口：产物单独输出到 `dist/miniprogram/index.js`，`package.json` 的 `miniprogram` 字段指向目录。
- 修正构建产物的输出目录与扩展名（`dist/index.mjs`、`dist/index.cjs`）。

## [0.0.4] - 2026-11-29

### 新增

- 低版本真机缺少 `globalThis` 时回退探测全局 `wx` / `uni`，保证自动检测与 `setPlatform("wx")` 可用。

### 变更

- 调整构建配置与 Biome 忽略规则，兼容小程序产物。

## [0.0.3] - 2026-11-29

### 新增

- CI 工作流：Ubuntu / macOS / Windows × Node 22 / 24 / 26 执行构建与规范检查。
- `CHANGELOG.md`、`CONTRIBUTING.md`、`LICENSE`。
- pnpm workspace 配置。

### 变更

- `bumpp` 从 `dependencies` 移至 `devDependencies`。

## [0.0.2] - 2026-11-29

### 新增

- `.editorconfig`。
- 发布工作流：推送 `v*` tag 后创建 GitHub Release 并发布到 npm。

## [0.0.1] - 2026-11-29

### 新增

- 首个版本：uni-app 与微信小程序 API 的 Promise 化封装。
- 运行时平台选择：`uni`、`wx`、自定义平台对象与惰性工厂。
- `WxRequest` 请求客户端，支持请求/响应拦截器与并发 loading 队列。
- 平台层与请求客户端的单元测试。

[未发布]: https://github.com/jiayc4215/cross-promises/compare/v0.0.6...HEAD
[0.0.6]: https://github.com/jiayc4215/cross-promises/compare/v0.0.5...v0.0.6
[0.0.5]: https://github.com/jiayc4215/cross-promises/compare/v0.0.4...v0.0.5
[0.0.4]: https://github.com/jiayc4215/cross-promises/compare/v0.0.3...v0.0.4
[0.0.3]: https://github.com/jiayc4215/cross-promises/compare/v0.0.2...v0.0.3
[0.0.2]: https://github.com/jiayc4215/cross-promises/compare/v0.0.1...v0.0.2
[0.0.1]: https://github.com/jiayc4215/cross-promises/releases/tag/v0.0.1
