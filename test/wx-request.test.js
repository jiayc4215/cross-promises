import assert from "node:assert/strict";
import { test } from "node:test";
import { setPlatform } from "../src/platform.js";
import WxRequest from "../src/WxRequest/index.js";

// platform.js 在调用时才解析平台，所以这里挂 globalThis 上的桩对象即可模拟运行环境
function stubGlobalUni(api) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "uni");
  Object.defineProperty(globalThis, "uni", {
    configurable: true,
    value: api,
    writable: true,
  });
  setPlatform("uni");

  return () => {
    setPlatform("auto");
    if (descriptor) {
      Object.defineProperty(globalThis, "uni", descriptor);
    } else {
      globalThis.uni = undefined;
    }
  };
}

test("request merges defaults and runs request/response interceptors", async () => {
  let received;
  const restore = stubGlobalUni({
    request(options) {
      received = options;
      options.success({ data: { id: 1 } });
      options.complete({ errMsg: "request:ok" });
    },
  });

  try {
    const client = new WxRequest({
      baseURL: "https://example.test/api",
      header: { "X-Default": "default" },
      isLoading: false,
    });
    client.interceptors.request = (config) => ({
      ...config,
      data: { ...config.data, fromInterceptor: true },
    });
    client.interceptors.response = (response) => ({ ...response, seen: true });

    const result = await client.get(
      "/items",
      { page: 2 },
      {
        header: { "X-Request": "request" },
      }
    );

    assert.equal(received.url, "https://example.test/api/items");
    assert.deepEqual(received.data, { page: 2, fromInterceptor: true });
    assert.deepEqual(received.header, { "X-Request": "request" });
    assert.equal(result.isSuccess, true);
    assert.equal(result.seen, true);
  } finally {
    restore();
  }
});

test("request keeps absolute urls untouched", async () => {
  let received;
  const restore = stubGlobalUni({
    request(options) {
      received = options;
      options.success({ data: "ok" });
      options.complete({});
    },
  });

  try {
    const client = new WxRequest({
      baseURL: "https://example.test/api",
      isLoading: false,
    });

    await client.get("https://cdn.example.test/config.json");

    assert.equal(received.url, "https://cdn.example.test/config.json");
  } finally {
    restore();
  }
});

test("request rejects failures after passing them through the response interceptor", async () => {
  const restore = stubGlobalUni({
    request(options) {
      options.fail({ errMsg: "network error" });
      options.complete({ errMsg: "request:fail" });
    },
  });

  try {
    const client = new WxRequest({ isLoading: false });
    client.interceptors.response = (response) => ({
      ...response,
      wrapped: true,
    });

    await assert.rejects(client.get("/items"), (error) => {
      assert.equal(error.isSuccess, false);
      assert.equal(error.wrapped, true);
      assert.equal(error.config.url, "/items");
      return true;
    });
  } finally {
    restore();
  }
});

test("upload parses JSON response data and uses uploadFile", async () => {
  let received;
  const restore = stubGlobalUni({
    uploadFile(options) {
      received = options;
      options.success({ data: '{"url":"/file"}' });
    },
  });

  try {
    const client = new WxRequest({ baseURL: "https://example.test" });

    const result = await client.upload("/upload", "temp/path.jpg");

    assert.equal(received.url, "https://example.test/upload");
    assert.equal(received.filePath, "temp/path.jpg");
    assert.equal(received.name, "file");
    assert.deepEqual(result.data, { url: "/file" });
  } finally {
    restore();
  }
});

test("default adapter follows the currently selected platform", async () => {
  let received;
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "wx");
  Object.defineProperty(globalThis, "wx", {
    configurable: true,
    value: {
      request(options) {
        received = options;
        options.success({ data: "ok" });
      },
    },
    writable: true,
  });
  setPlatform("wx");

  try {
    const result = await new WxRequest({ isLoading: false }).get("/native");
    assert.equal(received.url, "/native");
    assert.equal(result.data, "ok");
  } finally {
    setPlatform("auto");
    if (descriptor) {
      Object.defineProperty(globalThis, "wx", descriptor);
    } else {
      globalThis.wx = undefined;
    }
  }
});
