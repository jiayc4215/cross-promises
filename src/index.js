/**
 * 包入口
 *
 * 没有 API 名单：平台新增或废弃接口都不需要改这里。
 * 业务代码统一走 crossApi 代理，能力检测与 WxRequest 按需引入。
 * 错误类（UnsupportedApiError / NonPromiseApiError）属于内部实现，不对外导出，
 * 业务侧按 error.name 与 api / platform 字段识别。
 */
export { crossApi } from "./cross-api";
export { canUsePlatformApi } from "./platform";
export { default as WxRequest } from "./WxRequest";
