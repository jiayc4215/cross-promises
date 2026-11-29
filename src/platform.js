/**
 * 平台适配层
 *
 * 核心思路：`src` 下各 API 模块写的都是 `uni.xxx`，但这里的 `uni` 不是全局对象，
 * 而是一个惰性代理 —— 它在**调用时**才解析当前平台，而不是在模块加载时把某个
 * 平台的函数引用固定下来。因此同一份封装可以同时跑在 uni-app、微信原生小程序，
 * 以及用户自己传入的平台对象上。
 *
 * 平台优先级：显式 setPlatform() > 自动检测（uni > wx）> 抛错提示传入平台。
 * 注意 uni-app 编译到微信小程序时 uni 与 wx 同时存在，默认选 uni（跨端层）；
 * 需要绕过 uni 直接调 wx 时显式 setPlatform("wx")。
 *
 * 用法：
 *   setPlatform("wx");                          // 强制使用微信原生 wx
 *   setPlatform(myApiObject);                   // 自定义平台对象
 *   setPlatform(() => getMyApi());               // 惰性工厂（对象晚于模块加载才存在时）
 *   setPlatform({ name: "alipay", api: my, aliases: { chooseFile: "chooseFileInAli" } });
 *   resetPlatform();                            // 回到自动检测
 *   withPlatform(custom, () => doSomething());  // 同步作用域内临时切换
 */

const GLOBAL = typeof globalThis === "object" ? globalThis : {};

// 原生全局对象在「调用时」读取，兼容平台对象晚于本模块加载才注入的场景。
// 此后模块内出现的 `uni` 一律指本文件导出的代理，不会与全局 uni 冲突。

/**
 * 微信原生平台缺少部分 uni API 时的替代建议。
 * 只用于报错文案，不参与拦截 —— 拦截统一由「平台对象上取不到方法」触发。
 */
export const WX_HINTS = {
  chooseFile: "微信请用 wx.chooseMessageFile，本库对应 chooseMessageFile",
  closePreviewImage: "微信的图片预览由系统页面接管，没有关闭 API",
  configMTLS: "仅 App 端支持，mTLS 请在服务端配置",
  createPushMessage: "小程序请用订阅消息（requestSubscribeMessage）",
  getCheckBoxState: "一键登录（App 端）专属能力",
  getProvider: "uni-app 自有 API，原生 wx 无对应实现",
  getPushClientId: "uni-push 2.0 客户端 API，原生 wx 无对应实现",
  preLogin: "一键登录（App 端）专属能力",
  share: "微信请用 onShareAppMessage / button open-type=share",
  shareWithSystem: "仅 App 端支持",
  vibrate: "微信请用 vibrateShort / vibrateLong",
};

/**
 * uni 名 → 平台方法名的别名表。uni 与 wx 的 API 基本同名，这里留空；
 * 自定义平台若方法名不同，通过 setPlatform({ aliases }) 传入。
 */
export const WX_ALIASES = {};

/** 当前平台不提供某个 API 时抛出的错误，带上平台名与替代建议 */
export class UnsupportedApiError extends Error {
  constructor(api, platform, hint) {
    super(
      `[promise] 当前平台 "${platform}" 不提供 ${api}()` +
        (hint ? `。建议：${hint}` : "。请检查平台对象或改用其他 API。")
    );
    this.name = "UnsupportedApiError";
    this.api = api;
    this.platform = platform;
    this.hint = hint ?? "";
  }
}

function isDescriptor(input) {
  return (
    input !== null &&
    typeof input === "object" &&
    ("api" in input ||
      "platform" in input ||
      "aliases" in input ||
      "hints" in input)
  );
}

function normalize(input) {
  if (input === "uni") {
    if (!GLOBAL.uni) {
      throw new Error('[promise] 未检测到全局 uni，无法 setPlatform("uni")');
    }
    return { aliases: {}, api: GLOBAL.uni, hints: {}, name: "uni" };
  }
  if (input === "wx") {
    if (!GLOBAL.wx) {
      throw new Error('[promise] 未检测到全局 wx，无法 setPlatform("wx")');
    }
    return { aliases: WX_ALIASES, api: GLOBAL.wx, hints: WX_HINTS, name: "wx" };
  }
  if (isDescriptor(input)) {
    const api = input.api ?? input.platform;
    if (!api || typeof api !== "object") {
      throw new TypeError("[promise] 配置对象的 api / platform 必须是平台对象");
    }
    return {
      aliases: input.aliases ?? {},
      api,
      hints: input.hints ?? {},
      name: input.name ?? "custom",
    };
  }
  if (input !== null && typeof input === "object") {
    return { aliases: {}, api: input, hints: {}, name: "custom" };
  }
  throw new TypeError(
    "[promise] setPlatform 只接受 'uni' / 'wx' / 'auto' / 平台对象 / 配置对象 / 惰性工厂"
  );
}

function autoDetect() {
  if (GLOBAL.uni) {
    return normalize("uni");
  }
  if (GLOBAL.wx) {
    return normalize("wx");
  }
  throw new Error(
    "[promise] 未检测到全局 uni / wx，请先调用 setPlatform(...) 传入平台对象"
  );
}

// null = 自动检测；否则是一个返回平台描述的 resolver（支持惰性工厂）
let resolver = null;

/** 设置当前平台；auto / 空值返回 null，其余返回解析后的平台描述 */
export function setPlatform(input) {
  // 显式写出 null / undefined，避免 `== null` 被 lint 禁止，同时保留两者都视为「空值」的语义
  if (input === null || input === undefined || input === "auto") {
    resolver = null;
    return null;
  }
  if (typeof input === "function") {
    resolver = () => normalize(input());
  } else {
    const platform = normalize(input);
    resolver = () => platform;
  }
  return getPlatform();
}

/** 返回当前平台描述 { name, api, aliases, hints } */
export function getPlatform() {
  return resolver ? resolver() : autoDetect();
}

function resolveMethod(platform, name) {
  const key = platform.aliases?.[name] ?? name;
  const raw = platform.api?.[key];
  if (typeof raw === "function") {
    return { fn: raw.bind(platform.api) };
  }
  // getApp 是框架级全局函数，不属于 wx / uni 对象
  if (name === "getApp" && typeof GLOBAL.getApp === "function") {
    return { fn: GLOBAL.getApp };
  }
  return { fn: undefined, hint: platform.hints?.[name] };
}

/**
 * 创建一个绑定指定平台的惰性代理。
 * input 可以是 'uni' / 'wx' / 平台对象 / 配置对象 / 返回上述值的函数。
 * 多实例场景（测试、同进程多端）可用它配合 promisify 自行组合。
 */
export function createPlatformProxy(input) {
  const resolve = () => {
    const value = typeof input === "function" ? input() : input;
    return value === null || value === undefined || value === "auto"
      ? autoDetect()
      : normalize(value);
  };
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
          const platform = resolve();
          const { fn, hint } = resolveMethod(platform, property);
          if (typeof fn !== "function") {
            throw new UnsupportedApiError(property, platform.name, hint);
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
 * 供各 API 模块 import 的全局惰性代理。
 * 各模块 `import { uni } from "../platform"` 后，`uni.xxx` 即走当前平台。
 */
export const uni = createPlatformProxy(() =>
  resolver ? resolver() : autoDetect()
);
