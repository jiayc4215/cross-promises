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

## 平台选择与 platform.js

`src/platform.js` 是整套封装的运行基础：各 API 模块里的 `uni.xxx` 都是一个惰性代理，平台在**调用时**才解析，因此同一份封装可以跑在 uni-app、微信原生小程序和自定义平台对象上。

`platform.js` 的全部导出：

| 导出                         | 作用                                                     |
| ---------------------------- | -------------------------------------------------------- |
| `uni`                        | 全局惰性代理，API 模块内部使用，也可在业务代码里直接调用 |
| `getPlatform()`              | 返回当前平台描述 `{ name, api, aliases, hints }`         |
| `setPlatform(input)`         | 设置平台；传入 `auto` 时返回 `null`，其余返回平台描述    |
| `resetPlatform()`            | 丢弃显式配置，恢复 `uni` → `wx` 自动检测                 |
| `withPlatform(input, cb)`    | 只在同步回调执行期间临时切换平台                         |
| `createPlatformProxy(input)` | 创建绑定指定平台的独立代理，用于多实例或测试             |
| `hasPlatformApi(name)`       | 当前平台对象上是否存在该 API                             |
| `canUsePlatformApi(name)`    | 在存在的前提下再询问平台 `canIUse()`                     |
| `UnsupportedApiError`        | 调用缺失 API 时抛出的错误类型                            |
| `WX_HINTS`                   | 微信原生缺失 API 的替代建议表                            |
| `WX_ALIASES`                 | 微信平台的方法名映射表，当前为空                         |

### 自动检测

未显式设置平台时，`getPlatform()` 在每次调用时读取全局对象：优先 `uni`，其次 `wx`。uni-app 编译到微信小程序时两者同时存在，默认走 uni-app 跨端层；需要绕过 uni 直接调原生 wx 时显式 `setPlatform("wx")`。两者都不存在时抛出错误，提示先调用 `setPlatform()`。

```js
import { getPlatform, hasPlatformApi, canUsePlatformApi } from "cross-promises";

console.log(getPlatform().name); // "uni" 或 "wx"
console.log(hasPlatformApi("chooseMedia")); // 平台对象上是否有该方法
console.log(canUsePlatformApi("chooseMedia")); // 有则再问平台 canIUse()
```

### setPlatform

`setPlatform(input)` 支持五种入参：

| 入参                                     | 说明                                                                      |
| ---------------------------------------- | ------------------------------------------------------------------------- |
| `"uni"` / `"wx"`                         | 使用全局 `uni` / `wx`；对应全局对象不存在时抛错                           |
| `"auto"` / `null` / `undefined`          | 恢复自动检测，返回 `null`                                                 |
| 平台对象                                 | 直接作为 `api`，平台名记为 `custom`                                       |
| 配置对象 `{ name, api, aliases, hints }` | `api` 也可写作 `platform`，`name` 默认 `custom`，`aliases`/`hints` 默认空 |
| 工厂函数 `() => 平台对象或名称`          | 惰性工厂，每次解析时求值，适合平台对象晚于模块加载才注入的场景            |

```js
import { setPlatform, resetPlatform } from "cross-promises";

setPlatform("wx"); // 显式使用原生微信 API
setPlatform("auto"); // 等价于 resetPlatform()

setPlatform({
  name: "alipay",
  api: myAlipayApi,
  aliases: { chooseFile: "chooseFileInAlipay" }, // uni 名 → 平台方法名
  hints: { chooseFile: "支付宝请使用 chooseFileInAlipay" },
});

setPlatform(() => getMyPlatformApi()); // 平台对象运行时才可取到
```

### 平台描述对象

`getPlatform()` 与 `setPlatform()` 的返回值：

```js
{
  name: "wx",                                    // 平台名，用于错误信息
  api: globalThis.wx,                            // 真正的平台对象
  aliases: { chooseFile: "chooseFileInAlipay" },  // 方法名映射，默认空
  hints: { chooseFile: "替换建议" },              // 缺失 API 的提示，默认空
}
```

### resetPlatform

```js
import { resetPlatform } from "cross-promises";

resetPlatform(); // 回到 uni → wx 自动检测
```

### withPlatform

`withPlatform(input, callback)` 只在**同步**回调执行期间临时切换平台，回调返回或抛错后恢复原配置。它不能包住跨 `await` 的异步流程。

```js
import { createSelectorQuery, withPlatform } from "cross-promises";

const query = withPlatform("wx", () => createSelectorQuery());
```

异步或多实例场景请改用 `createPlatformProxy()`。

### createPlatformProxy

`createPlatformProxy(input)` 返回一个绑定指定平台的独立代理，入参范围与 `setPlatform()` 一致（`"uni"` / `"wx"` / 平台对象 / 配置对象 / 工厂函数 / `"auto"`）。代理按属性名缓存函数、调用时以平台对象作为 `this`，缺失方法时抛 `UnsupportedApiError`；访问 `then`、`toJSON` 等非字符串属性返回 `undefined`，避免被误当作 thenable。

```js
import { createPlatformProxy, promisify } from "cross-promises";

const wxApi = createPlatformProxy("wx");
const login = promisify(wxApi.login);

const myApi = createPlatformProxy(() => getMyPlatformApi());
```

### 可用性检测

- `hasPlatformApi(name)`：当前平台对象上是否有该函数。`getApp` 属于框架级全局函数，会额外检查全局 `getApp`。
- `canUsePlatformApi(name)`：在 `hasPlatformApi` 为真的前提下，若平台对象提供 `canIUse()` 则继续询问，返回布尔值。

两者只回答「接口是否存在 / 版本是否支持」，不替代授权状态、业务条件和运行时错误处理。

### 缺失 API 与 WX_HINTS

微信原生没有的 uni API 不会被伪造。调用时抛出 `UnsupportedApiError`，错误对象带有 `api`、`platform`、`hint` 字段；`hint` 取自当前平台的 `hints`（内置微信平台为 `WX_HINTS`）。

```js
import { chooseFile, setPlatform, UnsupportedApiError } from "cross-promises";

setPlatform("wx");
try {
  await chooseFile({});
} catch (error) {
  if (error instanceof UnsupportedApiError) {
    console.log(error.api); // "chooseFile"
    console.log(error.platform); // "wx"
    console.log(error.hint); // 微信请用 wx.chooseMessageFile……
  }
}
```

`WX_ALIASES` 是微信平台的方法名映射表，当前为空（uni 与 wx 基本同名）；自定义平台按需通过 `aliases` 传入映射。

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

## 支持的 API

入口共 167 条导出：152 个 API 封装、`platform.js` 的 11 个平台工具、`utils.js` 的 3 个工具（`promisify`、`noop`、`mountTaskMethodToPromise`）和 `WxRequest`。

除下列特例外，所有 API 都是 `promisify` 封装：参数形状与原 API 一致，`success` 的结果作为 Promise 的 fulfilled 值，`fail` 使 Promise rejected，调用方传入的 `success` / `fail` 回调仍会执行。

- `request`、`uploadFile`、`downloadFile`：除支持 `(options)` 外还接受 `(url, options)`；Promise 上挂载 `abort` 以及平台 task 提供的 `onProgressUpdate` / `offProgressUpdate`、`onHeadersReceived` / `offHeadersReceived`、`onChunkReceived` / `offChunkReceived`。
- `getApp`：同步 API，包装为 Promise；拿不到 App 实例时 reject。传 `{ allowDefault: true }` 可在 `App` 尚未定义时返回默认实例（独立分包场景）。
- 上下文获取类：`createCameraContext`、`createCanvasContext`、`createInnerAudioContext`、`createLivePlayerContext`、`createLivePusherContext`、`createMapContext`、`createMediaContainer`、`createSelectorQuery`、`createVideoContext`、`getBackgroundAudioManager`、`getRecordManager` 直接返回平台对象，不做 Promise 化。

### 请求与网络

`request`、`uploadFile`、`downloadFile`、`configMTLS`、`connectSocket`、`closeSocket`、`sendSocketMessage`

### 数据缓存

`getStorage`、`setStorage`、`removeStorage`、`clearStorage`、`getStorageInfo`

### 登录、授权与开放能力

`login`、`checkSession`、`preLogin`、`getCheckBoxState`、`getUserInfo`、`getUserProfile`、`authorize`、`getSetting`、`openSetting`、`getProvider`、`getExtConfig`、`requestSubscribeMessage`、`createPushMessage`、`getPushClientId`

### 支付与分享

`requestPayment`、`requestVirtualPayment`、`requestMerchantTransfer`、`share`、`shareWithSystem`、`showShareMenu`、`hideShareMenu`

### 路由与页面

`navigateTo`、`navigateBack`、`redirectTo`、`switchTab`、`reLaunch`、`navigateToMiniProgram`、`navigateBackMiniProgram`

### 界面交互

`showToast`、`showModal`、`showLoading`、`showActionSheet`、`pageScrollTo`、`startPullDownRefresh`、`loadFontFace`、`setBackgroundColor`、`setBackgroundTextStyle`

### 导航栏与 TabBar

`setNavigationBarTitle`、`setNavigationBarColor`、`showNavigationBarLoading`、`hideNavigationBarLoading`、`hideHomeButton`、`setTabBarBadge`、`removeTabBarBadge`、`setTabBarItem`、`setTabBarStyle`、`showTabBarRedDot`、`hideTabBarRedDot`、`showTabBar`、`hideTabBar`

### 媒体

`chooseImage`、`chooseMedia`、`chooseVideo`、`chooseFile`、`chooseMessageFile`、`getImageInfo`、`previewImage`、`closePreviewImage`、`compressImage`、`compressVideo`、`getVideoInfo`、`saveImageToPhotosAlbum`、`saveVideoToPhotosAlbum`、`openVideoEditor`、`createInnerAudioContext`、`getBackgroundAudioManager`、`getRecordManager`、`createCameraContext`、`createVideoContext`、`createLivePlayerContext`、`createLivePusherContext`、`createMediaContainer`

### Canvas

`createCanvasContext`、`canvasToTempFilePath`、`canvasGetImageData`、`canvasPutImageData`

### 地理位置

`getLocation`、`chooseLocation`、`openLocation`、`startLocationUpdate`、`startLocationUpdateBackground`、`stopLocationUpdate`、`createMapContext`

### 设备与系统

`getSystemInfo`、`getNetworkType`、`getBatteryInfo`、`openAppAuthorizeSetting`、`getScreenBrightness`、`setScreenBrightness`、`setKeepScreenOn`、`vibrate`、`vibrateShort`、`vibrateLong`、`setClipboardData`、`getClipboardData`、`addPhoneContact`、`makePhoneCall`、`scanCode`、`setEnableDebug`、`getSelectedTextRange`、`startAccelerometer`、`stopAccelerometer`、`startCompass`、`stopCompass`、`startGyroscope`、`stopGyroscope`

### 蓝牙（BLE）

`openBluetoothAdapter`、`closeBluetoothAdapter`、`getBluetoothAdapterState`、`startBluetoothDevicesDiscovery`、`stopBluetoothDevicesDiscovery`、`getBluetoothDevices`、`getConnectedBluetoothDevices`、`createBLEConnection`、`closeBLEConnection`、`getBLEDeviceServices`、`getBLEDeviceCharacteristics`、`getBLEDeviceRSSI`、`notifyBLECharacteristicValueChange`、`readBLECharacteristicValue`、`writeBLECharacteristicValue`、`setBLEMTU`

### iBeacon

`startBeaconDiscovery`、`stopBeaconDiscovery`、`getBeacons`

### 文件

`openDocument`、`getFileInfo`、`saveFile`、`getSavedFileInfo`、`getSavedFileList`、`removeSavedFile`

### 生物认证

`checkIsSupportSoterAuthentication`、`checkIsSoterEnrolledInDevice`、`startSoterAuthentication`、`startFacialRecognitionVerify`

### 其它开放能力

`chooseAddress`、`chooseInvoice`、`chooseInvoiceTitle`

### 框架与查询

`getApp`、`createSelectorQuery`

### 工具函数

`promisify`（回调式 API → Promise）、`noop`（回调占位）、`mountTaskMethodToPromise`（把 task 方法挂到 Promise 上）。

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

当前入口共有 167 条导出声明，包含 Promise API、平台检测工具、工具函数和 `WxRequest`；这不是某一平台 API 数量或两端完全兼容数量的统计。API 是否可用取决于运行平台及其版本。
