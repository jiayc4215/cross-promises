import { uni } from "../platform";
import { mountTaskMethodToPromise, noop } from "../utils";

/**
 * 下载文件
 *
 * 文档 https://uniapp.dcloud.net.cn/api/request/network-file?id=downloadfile
 */
export function downloadFile(urlOrOptions, options) {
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
    task = uni.downloadFile(_options);
  });

  mountTaskMethodToPromise(task, promise);

  return promise;
}
