// 作为 complete 回调的占位符。request/uploadFile/downloadFile 需要重写 options.success/fail，
// 用 noop 保证 complete 始终有值，避免向原始 API 传入 undefined。
export function noop() {
  // 刻意留空：仅作为 complete 等回调的占位符，调用时不执行任何逻辑。
}

// 将回调式 uni API 包装成 Promise。保留调用方传入的 success/fail 回调，同时用 resolve/reject 衔接 Promise。
// 包装后的函数沿用原 API 的 options 形状，Promise 的值就是 success 回调的第一个入参。
export function promisify(callback) {
  return (...args) => {
    const [options] = args;
    return new Promise((resolve, reject) => {
      callback({
        ...options,
        fail: (error) => {
          options?.fail?.(error);
          reject(error);
        },
        success: (result) => {
          options?.success?.(result);
          resolve(result);
        },
      });
    });
  };
}

// 把 task 上的事件监听与 abort 挂载到返回的 Promise 上，使调用方在 await 之外仍能订阅进度/头部并主动取消任务，
// 与原生 uni.request/uploadFile/downloadFile 返回 task 的用法保持一致。
export function mountTaskMethodToPromise(task, promise) {
  if (!(task && promise)) {
    return;
  }
  for (const fn of [
    "onHeadersReceived",
    "offHeadersReceived",
    "onChunkReceived",
    "offChunkReceived",
    "onProgressUpdate",
    "offProgressUpdate",
  ]) {
    if (fn in task) {
      promise[fn] = task[fn].bind(task);
    }
  }
  promise.abort = () => {
    task?.abort();
    return promise;
  };
}
