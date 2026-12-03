/**
 * 动态 Promise 代理
 *
 * 这里没有 API 名单：平台对象（wx / uni）本身就是清单，属性在**访问时**才决定怎么处理。
 * 因此微信新增接口不需要改本库；废弃接口也不需要删除代码。
 *
 * 只有一件事需要判断：某个属性是不是「回调式 API」。
 * 回调式 → 包成 Promise；其余（同步返回、返回实例、事件订阅）→ 明确报错，
 * 由业务直接调用全局 wx / uni，库不代劳、也不伪造。
 */

import { createPlatformProxy, uni } from "./platform.js";
import { mountTaskMethodToPromise } from "./utils.js";

/**
 * 例外表：名称看不出形态、但实际不是回调式的接口。
 * 微信新增同步 API 时最多往这里加一行，不构成持续维护。
 */
const NON_PROMISE_APIS = new Set([
  "canIUse",
  "getAppAuthorizeSetting",
  "getAppBaseInfo",
  "getDeviceBenchmarkInfo",
  "getDeviceInfo",
  "getMenuButtonBoundingClientRect",
  "getNFCAdapter",
  "getPerformance",
  "getRendererUserAgent",
  "getSkylineInfo",
  "getSystemSetting",
  "getUserCryptoManager",
  "getWindowInfo",
]);

/** 反向例外：名字像「返回实例」，实际是回调式 API */
const PROMISE_APIS = new Set(["createPushMessage"]);

/** 访问了不能 Promise 化的接口 */
export class NonPromiseApiError extends Error {
  constructor(name) {
    super(
      `[promise] ${name}() 不是回调式 API（同步返回、返回实例或事件订阅），本库不做 Promise 化。` +
        "请直接在业务代码中调用全局 wx / uni。"
    );
    this.name = "NonPromiseApiError";
    this.api = name;
  }
}

/**
 * 按名称判断形态。前缀 / 后缀规则覆盖了平台 API 的命名约定：
 * Sync 结尾同步返回，Manager 结尾返回实例，createXxx 返回上下文，onXxx / offXxx 是事件订阅，
 * uni 的 $ 前缀是事件总线。判不准时宁可不包装 —— 报错好过永久 pending。
 */
function isNonPromiseApi(name) {
  if (PROMISE_APIS.has(name)) {
    return false;
  }
  return (
    name === "getApp" ||
    name.startsWith("$") ||
    name.startsWith("create") ||
    name.startsWith("off") ||
    name.startsWith("on") ||
    name.endsWith("Manager") ||
    name.endsWith("Sync") ||
    NON_PROMISE_APIS.has(name)
  );
}

/**
 * 把平台上的回调式函数包成 Promise。
 * - 保留调用方传入的 success / fail：先执行用户回调，再 settle，与原 API 行为一致。
 * - 支持 (options) 与 (url, options) 两种入参形状。
 * - 平台返回 task 时把 abort / 进度 / 响应头监听挂到 Promise 上，不依赖 task 名单。
 * - 平台缺失该 API（UnsupportedApiError）时转为 reject，而不是同步抛出。
 */
function createPromiseApi(fn) {
  return (...args) => {
    // 单参直接展开，双参时把第一参当作 url —— 兼容 uni.request(url, options)
    const [first, second] = args;
    const input =
      typeof first === "string"
        ? { ...second, url: first }
        : { ...first, ...second };
    const { fail, success } = input;

    let rejectPromise;
    let resolvePromise;
    const promise = new Promise((resolve, reject) => {
      rejectPromise = reject;
      resolvePromise = resolve;
    });

    let task;
    try {
      task = fn({
        ...input,
        fail: (error) => {
          fail?.(error);
          rejectPromise(error);
        },
        success: (result) => {
          success?.(result);
          resolvePromise(result);
        },
      });
    } catch (error) {
      rejectPromise(error);
    }

    mountTaskMethodToPromise(task, promise);

    return promise;
  };
}

/**
 * 创建 Promise 代理。不传参时跟随 setPlatform() 的全局状态，
 * 传入 "uni" / "wx" 时绑定到该平台（用于测试或多实例）。
 */
export function createApi(input) {
  const source =
    input === undefined || input === null || input === "auto"
      ? uni
      : createPlatformProxy(input);
  const cache = new Map();

  return new Proxy(Object.create(null), {
    get(_target, name) {
      // 避免代理被当成 thenable / 被 JSON 序列化时产生意外调用
      if (typeof name !== "string" || name === "then" || name === "toJSON") {
        return;
      }
      let fn = cache.get(name);
      if (!fn) {
        fn = isNonPromiseApi(name)
          ? () => {
              throw new NonPromiseApiError(name);
            }
          : createPromiseApi(source[name]);
        cache.set(name, fn);
      }
      return fn;
    },
  });
}

/** 全局 Promise 代理，业务代码从这里调用任意平台 API */
export const api = createApi();
