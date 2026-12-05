# 贡献指南

感谢你对 `cross-promises` 的关注。本项目通过惰性代理把 uni-app 和微信小程序的回调式 API 变成 Promise，并支持在运行时选择 `uni` 或 `wx`。

提交新功能或较大改动前，请先查看 [已有 issue](https://github.com/jiayc4215/cross-promises/issues)。对于 API 行为变化或新能力，建议先创建 issue 说明使用场景和方案。

## 环境要求

| 依赖     | 版本                                    |
| -------- | --------------------------------------- |
| Node.js  | 开发建议使用 `26`；发布包要求 `>=14.18` |
| 包管理器 | `pnpm@12.16.1`                          |
| Git      | 建议使用 LF 换行符                      |

项目通过 `packageManager` 固定 pnpm 版本。请勿混用 npm 或 yarn 安装项目依赖。

## 本地开发

```sh
git clone https://github.com/jiayc4215/cross-promises.git
cd cross-promises
corepack enable
pnpm install
```

常用命令：

| 命令           | 说明                                                                               |
| -------------- | ---------------------------------------------------------------------------------- |
| `pnpm test`    | 使用 Node 内置测试运行器执行 `test/` 下的测试                                      |
| `pnpm check`   | 使用 Ultracite / Biome 检查格式与 lint                                             |
| `pnpm fix`     | 自动修复可修复的格式与 lint 问题                                                   |
| `pnpm build`   | 使用 tsdown 构建 `dist/index.mjs`、`dist/index.cjs` 与 `dist/miniprogram/index.js` |
| `pnpm release` | 使用 bumpp 更新版本并创建 tag，供维护者发布使用                                    |

提交前至少运行：

```sh
pnpm test
pnpm check
pnpm build
```

## 目录结构

```text
.
├── src/
│   ├── index.js          # 公共入口，导出 crossApi、WxRequest 与 canUsePlatformApi
│   ├── cross-api.js      # 动态 Promise 代理与接口形态判定
│   ├── platform.js       # uni / wx 惰性代理与能力检测
│   ├── utils.js          # mountTaskMethodToPromise
│   └── WxRequest/        # 独立请求客户端
├── test/
│   ├── cross-api.test.js # 动态代理测试
│   ├── platform.test.js  # 平台层测试
│   └── wx-request.test.js # 请求客户端测试
├── .github/workflows/
│   ├── ci.yml            # 构建与规范检查（多系统 × 多 Node 版本）
│   └── release.yml       # 打 tag 后创建 Release 并发布 npm
├── biome.jsonc           # Biome / Ultracite 配置
├── tsdown.config.js      # 构建配置
├── pnpm-workspace.yaml   # pnpm 工作区与依赖构建白名单
└── package.json
```

`dist/` 是构建产物，不应手动修改或提交。

## 构建产物

`pnpm build` 由 `tsdown.config.js` 的两份配置生成，入口同为 `src/index.js`：

| 产物                        | 用途                                               |
| --------------------------- | -------------------------------------------------- |
| `dist/index.mjs`            | ESM 入口，对应 `exports.import` / `module`，不压缩 |
| `dist/index.cjs`            | CJS 入口，对应 `exports.require` / `main`，不压缩  |
| `dist/miniprogram/index.js` | 微信「构建 npm」专用单文件 CJS，已压缩             |

微信开发者工具的「构建 npm」只接受**目录**作为 `package.json` 的 `miniprogram` 字段，会把该目录整体拷贝到 `miniprogram_npm/<包名>/`，因此 `dist/miniprogram/` 根下必须有 `index.js`。若字段指向文件，工具会忽略它并回退到 `main`，还会无条件追加 `.js` 后缀（`index.cjs.js`），导致「Npm package entry file not found」。修改该配置后，请用真实小程序项目执行一次「构建 npm」验证。

`dist/index.mjs` / `dist/index.cjs` 保持不压缩：它们通常还会经 uni-app 或业务打包器二次处理。小程序包体积不经过 gzip，所以小程序产物直接压缩。

## 新增平台接口

本库没有 API 名单，平台新增接口**不需要改动代码**，直接在业务侧调用：

```js
await crossApi.whateverNewApi({ ... });
```

只有两种情况需要动 `src/cross-api.js`：

1. 新接口同步返回或返回实例，但名字不符合 `*Sync` / `*Manager` / `create*` 约定 —— 追加到 `NON_PROMISE_APIS`，否则会被包成永不 settle 的 Promise。
2. 新接口名字像实例方法、实际有 `success` / `fail`（如已有的 `createPushMessage`）—— 追加到 `PROMISE_APIS`。

这两份例外表是刻意保留的最小维护面，不要把任何一份扩写成完整 API 名单。

### 接口形态判定

`src/cross-api.js` 的 `isNonPromiseApi()` 按平台命名约定判定，命中即不做 Promise 化：

| 形态                                 | 处理                              | 原因                   |
| ------------------------------------ | --------------------------------- | ---------------------- |
| `*Sync`、`*Manager`、`create*`       | 拒绝代理，抛 `NonPromiseApiError` | 同步返回或返回实例     |
| `on*` / `off*`、`$*`（uni 事件总线） | 拒绝代理                          | 事件订阅不是一次性完成 |
| 其余（含 `success` / `fail` 选项）   | 包装成 Promise                    | 回调式 API 的标准形态  |

新增或调整判定规则时，必须同时补 `test/cross-api.test.js` 用例：测试在 `globalThis` 上挂 `uni` / `wx` 桩对象，自动检测会直接选中它，不依赖真实小程序环境。

### task API

task 方法由 `mountTaskMethodToPromise` 在 `cross-api.js` 内统一挂载：平台返回什么就挂什么，新增 task 类接口同样无需登记。修改该函数时请覆盖「无 task」场景，确保普通接口的 Promise 不会多出 `abort`。

### 平台兼容

`src/cross-api.js` 通过 `src/platform.js` 的 `uni` 惰性代理取函数，不直接读取全局 `wx` / `uni`。代理在调用时解析平台，优先 `uni`，其次 `wx`；没有全局平台开关，也没有绑定平台的代理，需要绕过 `uni` 直接调 `wx` 时请直接使用全局 `wx`。

若某接口在微信端没有对应实现，无需在库内登记替代建议：`UnsupportedApiError` 只表示「当前平台不支持」，替代方案由业务侧决定。`UnsupportedApiError` 与 `NonPromiseApiError` 都是内部错误类型，不从入口导出，测试与业务侧按 `error.name` 与字段断言。新增接口改动后，请在 `CHANGELOG.md` 的「未发布」中记录。

## 测试与代码风格

- 使用 ESM JavaScript，保持既有 2 空格缩进和双引号风格。
- 新测试放在 `test/`，使用 `node:assert/strict` 和 `node:test`；测试文件由 `pnpm test`（`node --test`）自动发现。
- 修改全局 `uni` / `wx` 时，务必在测试结束后恢复全局状态，避免污染后续测试。
- 仅在必要时添加注释；保留已有的兼容性说明和 Biome 忽略注释，除非同时消除其根因。

## 提交 Pull Request

1. 基于 `main` 创建清晰的分支，例如 `feat/choose-xxx` 或 `fix/request-timeout`。
2. 一个 PR 只处理一项关联的改动，并同步更新入口、测试和必要文档。
3. 确保 `pnpm test`、`pnpm check` 与 `pnpm build` 全部通过。
4. PR 描述说明改动内容、原因与验证方式；相关 issue 可使用 `Closes #123` 关联。

建议使用 Conventional Commits：

```text
feat: add chooseFile wrapper
fix: preserve request task methods
docs: clarify platform selection
```

## 发布说明

发布仅由维护者执行：

1. 运行 `pnpm release`，bumpp 会更新 `package.json` 版本、提交并创建 `v*` tag。
2. 推送提交与 tag（`git push --follow-tags`）。
3. 推送匹配 `v*` 的 tag 会触发 `.github/workflows/release.yml`：工作流用 `changelogithub` 创建 GitHub Release，并执行 `pnpm -r publish` 发布到 npm。npm 发布使用可信发布者（OIDC）配置；贡献者无需在仓库中添加或提交 npm token。

CI（`.github/workflows/ci.yml`）在推送到 `main`、提交 PR 和合并队列时执行 `pnpm build` 与 `pnpm check`；`pnpm test` 请在本地提交前自行执行。
