import assert from "node:assert/strict";
import { test } from "node:test";
import { setPlatform } from "../src/platform.js";
import WxRequest from "../src/WxRequest/index.js";

test("request merges defaults and runs request/response interceptors", async () => {
  let received;
  const client = new WxRequest({
    adapter: {
      request(options) {
        received = options;
        options.success({ data: { id: 1 } });
        options.complete({ errMsg: "request:ok" });
      },
    },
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
  assert.deepEqual(received.header, {
    "Content-type": "application/json",
    "X-Default": "default",
    "X-Request": "request",
  });
  assert.equal(received.isLoading, undefined);
  assert.equal(result.isSuccess, true);
  assert.equal(result.seen, true);
});

test("request rejects failures after passing them through the response interceptor", async () => {
  const client = new WxRequest({
    adapter: {
      request(options) {
        options.fail({ errMsg: "network error" });
        options.complete({ errMsg: "request:fail" });
      },
    },
    isLoading: false,
  });
  client.interceptors.response = (response) => ({ ...response, wrapped: true });

  await assert.rejects(client.get("/items"), (error) => {
    assert.equal(error.isSuccess, false);
    assert.equal(error.wrapped, true);
    assert.equal(error.config.url, "/items");
    return true;
  });
});

test("upload parses JSON response data and uses uploadFile", async () => {
  let received;
  const client = new WxRequest({
    adapter: {
      uploadFile(options) {
        received = options;
        options.success({ data: '{"url":"/file"}' });
      },
    },
    baseURL: "https://example.test",
  });

  const result = await client.upload("/upload", "temp/path.jpg");

  assert.equal(received.url, "https://example.test/upload");
  assert.equal(received.filePath, "temp/path.jpg");
  assert.equal(received.name, "file");
  assert.deepEqual(result.data, { url: "/file" });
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
