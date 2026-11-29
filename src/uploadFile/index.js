import { uni } from "../platform";
import { mountTaskMethodToPromise, noop } from "../utils";

/**
 * 上传文件
 *
 * 文档 https://uniapp.dcloud.net.cn/api/request/network-file?id=uploadfile
 */
export function uploadFile(urlOrOptions, options) {
  const _options =
    typeof urlOrOptions === "string"
      ? { ...options, complete: options?.complete ?? noop, url: urlOrOptions }
      : {
          ...urlOrOptions,
          ...options,
          complete: urlOrOptions?.complete ?? options?.complete ?? noop,
        };
  const { success, fail } = _options;

  let task;
  const promise = new Promise((resolve, reject) => {
    _options.success = (r) => {
      success?.(r);
      resolve(r);
    };
    _options.fail = (e) => {
      fail?.(e);
      reject(e);
    };
    task = uni.uploadFile(_options);
  });

  mountTaskMethodToPromise(task, promise);

  return promise;
}
