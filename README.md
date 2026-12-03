# cross-promises

面向 uni-app 和微信小程序的 Promise API 代理。

核心设计：**包里没有 API 清单**。`api` 是一个惰性代理，属性在调用时才去当前平台对象（`wx` / `uni`）上取函数。因此平台新增、废弃或改名接口，都不需要升级本库。

## 安装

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
import { api } from "cross-promises";

const systemInfo = await api.getSystemInfo();
console.log(systemInfo.platform);

const result = await api.request({
  url: "https://example.com/api/items",
  method: "GET",
});

await api.showToast({ title: `已加载 ${result.data.length} 项` });
```

调用形状与原平台 API 一致：`success` 的结果就是 Promise 的 fulfilled 值，`fail` 会让 Promise rejected。你传入的 `success` / `fail` 回调仍会执行，顺序是先回调、后 settle。

微信今天新增的 `wx.futureFeature`，在支持它的基础库上直接 `await api.futureFeature({...})` 即可，**不需要等本库发版**。

## api 代理

### 惰性解析平台

`api` 在调用时才解析当前平台（`uni` 优先，其次 `wx`），模块加载不读取任何全局对象。因此平台对象晚于本包注入（分包、按需加载、测试桩）也能工作。

### 请求类 task

`request`、`uploadFile`、`downloadFile` 等返回 task 的接口，task 上的能力会自动挂到 Promise 上，不依赖 task 名单：

```js
const promise = api.request({ url: "/items" });

promise.onProgressUpdate(({ progress }) => console.log(progress));
promise.onHeadersReceived(({ header }) => console.log(header));

const res = await promise;

promise.abort(); // 需要取消时
```

只有平台 task 真实提供的方法才会被挂载；普通接口返回的 Promise 不会多出 `abort`。

### 双参形状

兼容 `request(url, options)` 写法：

```js
await api.request("/items", { method: "POST", data: {} });
```

### 平台缺失该接口

不会伪造实现。平台对象上取不到函数时，Promise 以 `UnsupportedApiError` rejected，错误带 `api`、`platform`、`hint`：

```js
import { api, setPlatform, UnsupportedApiError } from "cross-promises";

setPlatform("wx");
try {
  await api.chooseFile({});
} catch (error) {
  if (error instanceof UnsupportedApiError) {
    console.log(error.api); // "chooseFile"
    console.log(error.hint); // 微信请用 wx.chooseMessageFile……
  }
}
```

### 非回调式接口不代理

同步返回、返回实例、事件订阅这三类接口无法 Promise 化（包装后 Promise 永远不会 settle）。`api` 遇到它们会在调用时抛 `NonPromiseApiError`，请直接使用全局 `wx` / `uni`：

```js
import { api } from "cross-promises";

api.createCanvasContext(); // 抛 NonPromiseApiError
api.getStorageSync("key"); // 抛 NonPromiseApiError
api.onNetworkStatusChange(cb); // 抛 NonPromiseApiError（事件订阅）
```

判定规则按平台 API 的命名约定：`*Sync`、`*Manager`、`create*`、`on*` / `off*`、`$*`（uni 事件总线）以及一小份例外表（`getWindowInfo`、`canIUse`、`getMenuButtonBoundingClientRect` 等）。例外表只会在平台新增「同步但名字看不出」的接口时追加一行。

### 能力检测

不确定某个接口在当前基础库是否可用时：

```js
import { api, canUsePlatformApi, hasPlatformApi } from "cross-promises";

if (canUsePlatformApi("chooseMedia")) {
  await api.chooseMedia({ count: 1 });
}
```

两者只回答「是否存在 / 版本是否支持」，不替代授权状态和运行时错误处理。

## createApi

`createApi(name)` 创建绑定指定平台的独立代理，用于测试或多实例：入参为 `"uni"` / `"wx"` / `"auto"` / `null`，不传时跟随 `setPlatform()`。

```js
import { api, createApi } from "cross-promises";

const wxApi = createApi("wx");
await wxApi.login(); // 固定走 wx，不受 setPlatform 影响
```

## 平台选择与 platform.js

平台优先级：显式 `setPlatform("uni" / "wx")` > 自动检测（`uni` > `wx`）> 抛错。uni-app 编译到微信时 `uni` 与 `wx` 同时存在，默认选 `uni`（跨端层）；需要绕过 uni 直接调 `wx` 时显式 `setPlatform("wx")`。

| 导出                        | 作用                                                |
| --------------------------- | --------------------------------------------------- |
| `getPlatform()`             | 返回当前平台描述 `{ name, api, hints }`             |
| `setPlatform(name)`         | 设置平台；传 `auto` 恢复自动检测并返回 `null`       |
| `createPlatformProxy(name)` | 创建绑定指定平台的惰性代理（回调式，不 Promise 化） |
| `hasPlatformApi(name)`      | 当前平台对象上是否存在该 API                        |
| `canUsePlatformApi(name)`   | 存在则再询问平台 `canIUse()`                        |
| `UnsupportedApiError`       | 调用缺失 API 时的 Promise rejection 类型            |
| `WX_HINTS`                  | 微信原生缺失 API 的替代建议表                       |

```js
import { setPlatform } from "cross-promises";

setPlatform("wx"); // 显式使用原生微信 API
setPlatform("uni"); // 显式使用 uni-app 跨端层
setPlatform("auto"); // 恢复 uni → wx 自动检测
```

`setPlatform` / `createApi` 只接受 `"uni"` / `"wx"` / `"auto"` / `null`，其余入参抛 `TypeError`；对应全局对象不存在时抛错。

## 从 0.0.x 升级

0.0.x 把每个 API 都做成了具名导出（`import { getSystemInfo } from "cross-promises"`），需要持续追平台变更。0.1.0 起只保留 `api` 代理：

```js
// 0.0.x
import { getSystemInfo, request, showToast } from "cross-promises";
const info = await getSystemInfo();

// 0.1.0
import { api } from "cross-promises";
const info = await api.getSystemInfo();
```

同步 / 实例类接口在 0.0.x 曾直接返回平台对象（如 `createCanvasContext`），现在请直接调用全局 `wx.createCanvasContext()` / `uni.createCanvasContext()`。

导出面：`api`、`createApi`、`NonPromiseApiError`、`WxRequest`，以及 `platform.js` 的 7 个平台工具。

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

- 微信原生不存在或语义不同的 API 不会被伪造，调用时以 `UnsupportedApiError` rejected，错误包含 API 名称、平台名及替代建议（如有）。
- 部分 API 仅适用于特定端、基础库版本、插件或用户授权；`hasPlatformApi` / `canUsePlatformApi` 只做存在性与版本检测。
- 平台自动检测依赖全局 `uni` 或 `wx`。在 Node.js 等环境测试时，请在 `globalThis` 上挂 `uni` / `wx` 桩对象并 `setPlatform`，或给 `WxRequest` 传入 `adapter`。
- 微信「构建 npm」使用 `dist/miniprogram/index.js`（`package.json` 的 `miniprogram` 字段指向目录），该产物已压缩。

## 开发

```sh
pnpm test
pnpm check
pnpm build
```

新增平台接口不需要改本库。只有在平台出现「同步返回但名字不带 `Sync` / `Manager`」的新接口时，往 `src/api.js` 的 `NON_PROMISE_APIS` 补一行即可。
