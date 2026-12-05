# 更新日志

本文件记录 `cross-promises` 的重要变更，版本号遵循语义化版本，链接指向 GitHub 仓库。

## [未发布]

### 破坏性变更

- 入口改为动态 Promise 代理 `crossApi`，不再提供 152 个 API 具名导出（如 `getSystemInfo`）；升级后改为 `crossApi.getSystemInfo()`。
- 删除 `promisify`、`noop` 及全部单 API 模块目录：接口形态改由命名约定在运行时判定，平台新增接口无需升级本库。
- 同步返回、返回实例与事件订阅类接口不再由库代理，调用 `crossApi.createCanvasContext()` 会抛 `NonPromiseApiError`，请直接使用全局 `wx` / `uni`。

### 新增

- 新增 `src/cross-api.js`：导出 `crossApi`（`NonPromiseApiError` 仅内部使用），按 `*Sync` / `*Manager` / `create*` / `on*` / `off*` / `$*` 约定区分回调式接口，另有 `NON_PROMISE_APIS`、`PROMISE_APIS` 两份最小例外表。
- task 方法（`abort`、进度、响应头、chunk 监听）改为自动挂载，不再依赖 task 名单。

### 变更

- `src/platform.js` 收敛为只支持 `uni` 与 `wx`：移除自定义平台对象、方法名别名（`WX_ALIASES` / `aliases`）、自定义 `hints` 与惰性工厂入参，并移除 `resetPlatform()`、`withPlatform()`、`setPlatform()` 与 `createPlatformProxy()`；平台改为每次调用时自动检测（`uni` > `wx`），需要绕过 `uni` 直接调 `wx` 时使用全局 `wx`。
- 移除 `createApi()`：`crossApi` 只保留一个自动检测平台的单例代理，不再支持绑定平台的独立实例。
- 删除 `WX_HINTS` 与 `UnsupportedApiError.hint`：缺失接口只表达「当前平台不支持」，仅保留 `api`、`platform` 两个字段，替代方案由业务侧决定；平台描述同步简化为 `{ name, api }`。
- 导出口径收敛为 3 项：`crossApi`、`WxRequest` 与 `canUsePlatformApi`；`UnsupportedApiError` 与 `NonPromiseApiError` 改为内部错误类型，`getPlatform` 不再导出、`hasPlatformApi` 删除，均不属于公共 API。

### 文档

- README 重写为动态代理用法，新增 0.0.x → 0.1.0 迁移说明。
- `CONTRIBUTING.md` 对齐当前工程结构：构建产物、小程序 npm 入口、接口形态判定与发布流程。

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
