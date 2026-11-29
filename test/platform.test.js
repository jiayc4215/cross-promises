import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  canUsePlatformApi,
  createPlatformProxy,
  hasPlatformApi,
  uni as platformProxy,
  resetPlatform,
  setPlatform,
  UnsupportedApiError,
  withPlatform,
} from "../src/platform.js";

const savedGlobals = new Map(
  ["uni", "wx", "getApp"].map((name) => [
    name,
    Object.getOwnPropertyDescriptor(globalThis, name),
  ])
);

function setGlobal(name, value) {
  Object.defineProperty(globalThis, name, {
    configurable: true,
    value,
    writable: true,
  });
}

afterEach(() => {
  resetPlatform();
  for (const [name, descriptor] of savedGlobals) {
    if (descriptor) {
      Object.defineProperty(globalThis, name, descriptor);
    } else {
      delete globalThis[name];
    }
  }
});

test("auto detection prefers uni, then falls back to wx", () => {
  const uni = { getValue: () => "uni" };
  const wx = { getValue: () => "wx" };
  setGlobal("uni", uni);
  setGlobal("wx", wx);

  const proxy = createPlatformProxy("auto");
  assert.equal(proxy.getValue(), "uni");

  globalThis.uni = undefined;
  assert.equal(proxy.getValue(), "wx");
});

test("platform methods preserve their receiver and aliases", () => {
  const api = {
    actualName() {
      return this.value;
    },
    value: 42,
  };
  const proxy = createPlatformProxy({
    aliases: { publicName: "actualName" },
    api,
    name: "custom",
  });

  assert.equal(proxy.publicName(), 42);
});

test("custom platforms do not fall through to the host getApp", () => {
  setGlobal("getApp", () => ({ host: true }));
  setPlatform({ api: {}, name: "custom" });

  assert.throws(() => platformProxy.getApp(), UnsupportedApiError);
});

test("hasPlatformApi recognizes platform methods and supported global getApp", () => {
  setGlobal("getApp", () => ({}));
  setPlatform({
    api: {
      login() {
        return true;
      },
    },
    name: "wx",
  });

  assert.equal(hasPlatformApi("login"), true);
  assert.equal(hasPlatformApi("getApp"), true);
  assert.equal(hasPlatformApi("missing"), false);
  assert.equal(hasPlatformApi(null), false);
});

test("canUsePlatformApi consults canIUse when available", () => {
  setPlatform({
    api: {
      available() {
        return true;
      },
      canIUse(name) {
        return name === "available";
      },
      unavailable() {
        return true;
      },
    },
    name: "wx",
  });

  assert.equal(canUsePlatformApi("available"), true);
  assert.equal(canUsePlatformApi("unavailable"), false);
  assert.equal(canUsePlatformApi("missing"), false);
});

test("withPlatform restores the previous platform after return and throw", () => {
  const outer = { api: { name: () => "outer" }, name: "outer" };
  const inner = { api: { name: () => "inner" }, name: "inner" };
  setPlatform(outer);
  const proxy = platformProxy;

  assert.equal(
    withPlatform(inner, () => proxy.name()),
    "inner"
  );
  assert.equal(proxy.name(), "outer");

  assert.throws(
    () =>
      withPlatform(inner, () => {
        throw new Error("expected");
      }),
    { message: "expected" }
  );
  assert.equal(proxy.name(), "outer");
});

test("resetPlatform returns to automatic detection", () => {
  setGlobal("uni", { login: () => "auto" });
  setPlatform({ api: { login: () => "explicit" }, name: "custom" });

  assert.equal(createPlatformProxy("auto").login(), "auto");
  resetPlatform();
  assert.equal(createPlatformProxy(() => null).login(), "auto");
});
