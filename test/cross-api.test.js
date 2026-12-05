import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { crossApi } from "../src/cross-api.js";

function setGlobal(name, value) {
  Object.defineProperty(globalThis, name, {
    configurable: true,
    value,
    writable: true,
  });
}

afterEach(() => {
  globalThis.wx = undefined;
  globalThis.uni = undefined;
});

test("任意新增接口无需登记即可 Promise 化", async () => {
  setGlobal("wx", {
    someBrandNewApi(options) {
      options.success({ ok: true });
    },
  });

  assert.deepEqual(await crossApi.someBrandNewApi({ foo: 1 }), { ok: true });
});

test("保留调用方的 success / fail 回调", async () => {
  const calls = [];
  setGlobal("wx", {
    broken(options) {
      options.fail({ errMsg: "boom" });
    },
    sample(options) {
      options.success({ value: 1 });
    },
  });

  const result = await crossApi.sample({
    success: (value) => calls.push(["success", value]),
  });
  assert.deepEqual(result, { value: 1 });
  assert.deepEqual(calls, [["success", { value: 1 }]]);

  await assert.rejects(
    crossApi.broken({ fail: (error) => calls.push(["fail", error]) }),
    (error) => error.errMsg === "boom"
  );
  assert.deepEqual(calls.at(-1), ["fail", { errMsg: "boom" }]);
});

test("平台返回 task 时自动挂载 abort 与进度监听", async () => {
  let aborted = false;
  let progressHandler;
  setGlobal("wx", {
    request(options) {
      setTimeout(() => {
        progressHandler?.({ progress: 50 });
        options.success({ data: "ok" });
      }, 0);
      return {
        abort() {
          aborted = true;
        },
        onProgressUpdate(handler) {
          progressHandler = handler;
        },
      };
    },
  });

  const progresses = [];
  const promise = crossApi.request({ url: "/items" });
  assert.equal(typeof promise.abort, "function");
  assert.equal(typeof promise.onProgressUpdate, "function");

  promise.onProgressUpdate((event) => progresses.push(event.progress));
  promise.abort();

  assert.deepEqual((await promise).data, "ok");
  assert.deepEqual(progresses, [50]);
  assert.equal(aborted, true);
});

test("支持 (url, options) 双参形状", async () => {
  let received;
  setGlobal("wx", {
    request(options) {
      received = options;
      options.success({ data: 1 });
    },
  });

  await crossApi.request("/path", { method: "POST" });
  assert.equal(received.url, "/path");
  assert.equal(received.method, "POST");
});

test("同步与实例类接口明确报错，而不是永久 pending", () => {
  setGlobal("wx", {
    createCanvasContext: () => ({}),
    getStorageSync: () => "value",
  });

  assert.throws(
    () => crossApi.createCanvasContext(),
    (error) =>
      error.name === "NonPromiseApiError" && error.api === "createCanvasContext"
  );
  assert.throws(
    () => crossApi.getStorageSync("key"),
    (error) => error.name === "NonPromiseApiError"
  );
});

test("createPushMessage 是 create 规则的例外，仍会被 Promise 化", async () => {
  setGlobal("uni", {
    createPushMessage(options) {
      options.success({ ok: 1 });
    },
  });

  assert.deepEqual(await crossApi.createPushMessage({}), { ok: 1 });
});

test("平台缺失接口时 reject UnsupportedApiError", async () => {
  setGlobal("wx", {});

  await assert.rejects(crossApi.chooseFile({}), (error) => {
    assert.equal(error.name, "UnsupportedApiError");
    assert.equal(error.api, "chooseFile");
    assert.equal(error.platform, "wx");
    return true;
  });
});

test("代理不会被当成 thenable 或参与序列化", () => {
  setGlobal("wx", {});

  assert.equal(crossApi.then, undefined);
  assert.equal(crossApi.toJSON, undefined);
});
