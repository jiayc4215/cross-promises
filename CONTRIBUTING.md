# 贡献指南

感谢你对 `cross-promises` 的关注。本项目为 uni-app 和微信小程序 API 提供 Promise 化封装，并支持在运行时选择 `uni`、`wx` 或自定义平台对象。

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

| 命令           | 说明                                            |
| -------------- | ----------------------------------------------- |
| `pnpm test`    | 使用 Node 内置测试运行器执行 `test/` 下的测试   |
| `pnpm check`   | 使用 Ultracite / Biome 检查格式与 lint          |
| `pnpm fix`     | 自动修复可修复的格式与 lint 问题                |
| `pnpm build`   | 使用 tsdown 构建 ESM 与 CJS 产物到 `dist/`      |
| `pnpm release` | 使用 bumpp 更新版本并创建 tag，供维护者发布使用 |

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
│   ├── index.js          # 公共入口，按字母序导出 API
│   ├── platform.js       # uni / wx / 自定义平台的惰性代理与能力检测
│   ├── utils.js          # Promise 封装与 task 方法挂载工具
│   ├── WxRequest/        # 独立请求客户端
│   └── <apiName>/        # 每个 API 一个目录，入口为 index.js
├── test/                 # node:test 测试
├── .github/workflows/    # 发布工作流
├── biome.jsonc           # Biome / Ultracite 配置
├── tsdown.config.js      # 构建配置
└── package.json
```

`dist/` 是构建产物，不应手动修改或提交。

## 新增 API 封装

大多数带 `success` / `fail` 回调的 API 可以直接使用 `promisify`：

```js
// src/<apiName>/index.js
import { uni } from "../platform";
import { promisify } from "../utils";

/**
 * 一句话描述 API 的作用
 *
 * 文档 https://uniapp.dcloud.net.cn/api/...
 */
export const <apiName> = promisify(uni.<apiName>);
```

完成后请同时：

1. 在 `src/index.js` 按字母序添加 `export * from "./<apiName>";`。
2. 如 API 在微信原生端不存在，在 `src/platform.js` 的 `WX_HINTS` 中补充可行的替代建议。
3. 为新逻辑或兼容分支添加 `node:test` 测试；测试不应依赖真实小程序运行环境，应通过 `setPlatform()` 注入 mock 平台。
4. 查阅官方文档，确认参数、回调值、端与基础库限制没有被封装改变。

### task API

`request`、`uploadFile` 和 `downloadFile` 返回的 task 带有 `abort`、进度和响应头监听方法。新增同类 API 时，不能只使用 `promisify`；请参考 `src/request/index.js`：

- 保留调用方的 `success` 和 `fail` 回调；
- 用 `noop` 为 `complete` 提供默认值；
- 调用 `mountTaskMethodToPromise(task, promise)`，将 task 方法挂到返回的 Promise 上。

### 平台兼容

API 模块必须从 `src/platform.js` 导入 `uni` 代理，不能直接读取全局 `uni` 或 `wx`。代理会在调用时解析平台，优先自动使用 `uni`，再使用 `wx`；使用者也可通过 `setPlatform()` 注入自定义平台。

同步 API、事件订阅 API 或没有回调选项的 API，不应机械地套用 `promisify`。请先根据官方签名选择保持同步、单独封装或不导出的策略。

## 测试与代码风格

- 使用 ESM JavaScript，保持既有 2 空格缩进和双引号风格。
- 新测试放在 `test/`，使用 `node:assert/strict` 和 `node:test`。
- 修改平台状态或全局 `uni` / `wx` 时，务必在测试结束后调用 `resetPlatform()` 并恢复全局状态，避免污染后续测试。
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

发布仅由维护者执行。推送匹配 `v*` 的 tag 会触发 `.github/workflows/release.yml`：工作流创建 GitHub Release，并将包发布到 npm。npm 发布使用可信发布者（OIDC）配置；贡献者无需在仓库中添加或提交 npm token。
