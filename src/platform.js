/**
 * 平台适配层
 *
 * 核心思路：`src` 下各 API 模块写的都是 `uni.xxx`，但这里的 `uni` 不是全局对象，
 * 而是一个惰性代理 —— 它在**调用时**才解析当前平台，而不是在模块加载时把某个
 * 平台的函数引用固定下来。因此同一份封装可以同时跑在 uni-app 与微信原生小程序上。
 *
 * 当前只支持 uni 与 wx 两种平台，平台在**调用时**自动检测，没有全局开关。
 * 检测顺序：全局 uni > 全局 wx > 抛错。uni-app 编译到微信小程序时两者同时存在，
 * 默认选 uni（跨端层）；需要绕过 uni 直接调 wx 时请直接使用全局 wx。
 */

// 原生全局对象在「调用时」读取，兼容平台对象晚于本模块加载才注入的场景。
// 部分低版本 iOS 真机没有 globalThis，此时回退为直接探测全局 wx / uni，
// 否则 GLOBAL 退化成空对象，自动检测会失败。
function detectGlobal() {
  if (typeof globalThis === "object") {
    return globalThis;
  }
  if (typeof wx !== "undefined") {
    return { wx };
  }
  if (typeof uni !== "undefined") {
    return { uni };
  }
  return {};
}

const GLOBAL = detectGlobal();

// 此后模块内出现的 `uni` 一律指本文件导出的代理，不会与全局 uni 冲突。

/**
 * 当前平台不提供某个 API 时抛出的错误（内部错误类型，不对外导出）。
 * 只表达「不支持」这一个语义：不带替代建议，业务识别后直接放弃调用即可。
 */
class UnsupportedApiError extends Error {
  constructor(api, platform) {
    super(`[promise] 当前平台 "${platform}" 不支持 ${api}()`);
    this.name = "UnsupportedApiError";
    this.api = api;
    this.platform = platform;
  }
}

/** 当前平台描述 { name, api }；api 存在性已由 autoDetect 保证 */
function describePlatform(name) {
  return { api: GLOBAL[name], name };
}

function autoDetect() {
  if (GLOBAL.uni) {
    return describePlatform("uni");
  }
  if (GLOBAL.wx) {
    return describePlatform("wx");
  }
  throw new Error(
    "[promise] 未检测到全局 uni / wx，请在 uni-app 或微信小程序中调用，或确认平台对象已挂到 globalThis"
  );
}

/** 返回当前平台描述 { name, api }，每次调用时重新检测（内部使用，不导出） */
function getPlatform() {
  return autoDetect();
}

function supportsApi(platform, name) {
  if (typeof name !== "string") {
    return false;
  }
  if (typeof platform.api?.[name] === "function") {
    return true;
  }
  // getApp 是框架级全局函数，不属于 wx / uni 对象
  return name === "getApp" && typeof GLOBAL.getApp === "function";
}

/** 检查 API 在当前运行环境是否可用，支持时使用平台的 canIUse() 做版本检测 */
export function canUsePlatformApi(name) {
  const platform = getPlatform();
  if (!supportsApi(platform, name)) {
    return false;
  }
  const canIUse = platform.api?.canIUse;
  return typeof canIUse === "function"
    ? Boolean(canIUse.call(platform.api, name))
    : true;
}

function resolveMethod(platform, name) {
  const raw = platform.api?.[name];
  if (typeof raw === "function") {
    return { fn: raw.bind(platform.api) };
  }
  // getApp 是框架级全局函数，不属于 wx / uni 对象
  if (name === "getApp" && typeof GLOBAL.getApp === "function") {
    return { fn: GLOBAL.getApp };
  }
  return { fn: undefined };
}

/**
 * 创建一个惰性代理：属性函数在**调用时**才通过 getPlatform() 解析平台。
 * 代理按属性名缓存函数，调用时以平台对象作为 this。
 */
function createProxy() {
  const cache = new Map();
  return new Proxy(Object.create(null), {
    get(_target, property) {
      // 避免代理被当成 thenable / 被 JSON 序列化时产生意外调用
      if (
        typeof property !== "string" ||
        property === "then" ||
        property === "toJSON"
      ) {
        return;
      }
      let proxyFn = cache.get(property);
      if (!proxyFn) {
        proxyFn = (...args) => {
          const platform = getPlatform();
          const { fn } = resolveMethod(platform, property);
          if (typeof fn !== "function") {
            throw new UnsupportedApiError(property, platform.name);
          }
          return fn(...args);
        };
        cache.set(property, proxyFn);
      }
      return proxyFn;
    },
  });
}

/**
 * 供各 API 模块 import 的全局惰性代理，调用时自动检测平台。
 * 各模块 `import { uni } from "../platform"` 后，`uni.xxx` 即走当前检测到的平台。
 */
export const uni = createProxy();
