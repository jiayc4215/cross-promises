// 把 task 上的事件监听与 abort 挂载到返回的 Promise 上，使调用方在 await 之外仍能订阅进度/头部并主动取消任务，
// 与原生 uni.request/uploadFile/downloadFile 返回 task 的用法保持一致。
// 由 cross-api.js 统一调用，不依赖 task 名单：平台返回什么就挂什么。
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
