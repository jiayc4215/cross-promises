/**
 * 包入口
 *
 * 没有 API 名单：平台新增或废弃接口都不需要改这里。
 * 业务代码统一走 api 代理，平台工具与 WxRequest 按需引入。
 */
export { api, createApi, NonPromiseApiError } from "./api";
export {
  canUsePlatformApi,
  createPlatformProxy,
  getPlatform,
  hasPlatformApi,
  setPlatform,
  UnsupportedApiError,
  WX_HINTS,
} from "./platform";
export { default as WxRequest } from "./WxRequest";
