# cross-promises

面向 uni-app 和微信小程序的 Promise API 封装。API 在调用时惰性解析运行平台：无需在业务代码中导入或传递全局 `uni` / `wx` 对象；业务 API 本身仍需从 `cross-promises` 导入。

## 安装

发布到 npm 后，可使用任一包管理器安装：

```sh
npm install cross-promises
# 或 pnpm add cross-promises
```

本地开发或从源码使用时，项目使用 pnpm：

```sh
git clone https://github.com/jiayc4215/cross-promises.git
cd cross-promises
pnpm install
pnpm build
```

## 快速开始

```js
import { getSystemInfo, request, showToast } from "cross-promises";

const systemInfo = await getSystemInfo();
console.log(systemInfo.platform);

const result = await request({
  url: "https://example.com/api/items",
  method: "GET",
});

await showToast({ title: `已加载 ${result.data.length} 项` });
```

封装保留原平台 API 的参数形状。普通回调式 API 返回 Promise：原 `success` 回调的结果会作为 Promise 的 fulfilled 值，原 `fail` 回调会使 Promise rejected；传入的 `success` / `fail` 回调仍会执行。

`request`、`uploadFile` 和 `downloadFile` 会在 Promise 上保留底层 task 提供的 `abort`、进度及响应头监听方法（具体方法取决于运行平台）。

## 平台选择

默认按调用时的全局对象自动检测：优先 `uni`，其次 `wx`。因此在 uni-app 编译到微信小程序、且两者同时存在时，默认走 uni-app 跨端 API。

```js
import {
  getPlatform,
  hasPlatformApi,
  canUsePlatformApi,
  setPlatform,
  resetPlatform,
} from "cross-promises";

console.log(getPlatform().name); // "uni" 或 "wx"
console.log(hasPlatformApi("chooseMedia"));
console.log(canUsePlatformApi("chooseMedia")); // 可用时还会询问平台 canIUse

setPlatform("wx"); // 显式使用原生微信 API
// 调用本包导出的 API……
resetPlatform(); // 恢复自动检测
```

也可以传入自定义平台对象或配置，以适配别的平台、测试环境或 API 命名差异：

```js
setPlatform({
  name: "custom",
  api: myPlatformApi,
  aliases: { chooseFile: "chooseFileInPlatform" },
  hints: { chooseFile: "请改用平台文件选择能力" },
});
```

支持惰性工厂（平台对象在运行时才可取得）：

```js
setPlatform(() => getMyPlatformApi());
```

`withPlatform(platform, callback)` 只在同步回调执行期间临时切换平台，并在回调返回或抛错后恢复。它不适合包裹需要跨 `await` 的异步操作；异步或多实例场景可使用 `createPlatformProxy(platform)` 创建独立代理。

## WxRequest

`WxRequest` 是独立的请求客户端，默认使用当前自动检测的平台，也可以通过 `adapter` 显式传入兼容 `request`、`uploadFile`、`showLoading`、`hideLoading` 的对象。

```js
import { WxRequest } from "cross-promises";

const http = new WxRequest({
  baseURL: "https://example.com/api",
  timeout: 10_000,
  header: { Authorization: "Bearer token" },
});

http.interceptors.request = (config) => ({
  ...config,
  header: { ...config.header, "X-Client": "miniapp" },
});

http.interceptors.response = (response) => {
  if (!response.isSuccess) throw response;
  return response.data;
};

const items = await http.get("/items", { page: 1 });
await http.post("/items", { name: "example" }, { isLoading: false });
```

客户端提供 `get`、`post`、`put`、`delete`、`upload`、`request` 和 `all` 方法。普通请求默认启用并发队列 loading；单次请求可设 `isLoading: false` 关闭。`upload` 使用 `uploadFile`，成功响应的 JSON 字符串会尝试解析，非 JSON 内容保持原样。

## 平台兼容说明

- 本包封装的是 uni-app API 形状；两端同名 API 会委托给当前选中的平台对象。
- 微信原生不存在或语义不同的 API 不会被伪造。调用缺失方法时会抛出 `UnsupportedApiError`，错误包含 API 名称、平台名及可行的替代建议（如有）。
- 部分 API 仅适用于特定端、基础库版本、插件或用户授权。`hasPlatformApi` 检查方法是否存在；`canUsePlatformApi` 在平台提供 `canIUse` 时还会执行版本能力检测，但不能代替权限、业务条件或运行时错误处理。
- 例如 `chooseFile` 在微信原生可改用 `chooseMessageFile`；部分保存文件 API、App 专属 API 在微信端没有直接对应实现。请根据目标 API 文档核对基础库和端限制。
- 平台自动检测依赖运行环境提供全局 `uni` 或 `wx`。在 Node.js 等非小程序环境中测试时，请调用 `setPlatform(mockApi)` 注入 mock。

## 开发

```sh
pnpm test
pnpm check
pnpm build
```

当前入口共有 155 条导出声明，包含 Promise API、平台检测工具和 `WxRequest`；这不是某一平台 API 数量或两端完全兼容数量的统计。API 是否可用取决于运行平台及其版本。
