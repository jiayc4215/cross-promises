import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  canUsePlatformApi,
  createPlatformProxy,
  getPlatform,
  hasPlatformApi,
  uni as platformProxy,
  setPlatform,
  UnsupportedApiError,
  WX_HINTS,
} from "../src/platform.js";

const savedGlobals = new Map(
  ["uni", "wx", "getApp"].map((name) => [
    name,
    Object.getOwnPropertyDescriptor(globalThis, name),
  ])
);

const NO_PLATFORM_PATTERN = /未检测到全局 uni \/ wx/u;
const NO_UNI_PATTERN = /未检测到全局 uni/u;

function setGlobal(name, value) {
  Object.defineProperty(globalThis, name, {
    configurable: true,
    value,
    writable: true,
  });
}

afterEach(() => {
  setPlatform("auto");
  for (const [name, descriptor] of savedGlobals) {
    if (descriptor) {
      Object.defineProperty(globalThis, name, descriptor);
    } else {
      delete globalThis[name];
    }
  }
});

test("auto detection prefers uni, then falls back to wx", () => {
  setGlobal("uni", { getValue: () => "uni" });
  setGlobal("wx", { getValue: () => "wx" });

  const proxy = createPlatformProxy("auto");
  assert.equal(proxy.getValue(), "uni");

  setGlobal("uni", undefined);
  assert.equal(proxy.getValue(), "wx");
});

test("auto detection throws when neither uni nor wx exists", () => {
  setGlobal("uni", undefined);
  setGlobal("wx", undefined);

  assert.throws(() => getPlatform(), NO_PLATFORM_PATTERN);
});

test("setPlatform only accepts uni and wx", () => {
  setGlobal("wx", {});
  setPlatform("wx");

  assert.throws(() => setPlatform("alipay"), TypeError);
  assert.throws(() => setPlatform({ api: {} }), TypeError);
  assert.equal(getPlatform().name, "wx");
});

test("setPlatform throws when the global object is missing", () => {
  setGlobal("uni", undefined);

  assert.throws(() => setPlatform("uni"), NO_UNI_PATTERN);
});

test("platform methods keep the platform object as this", () => {
  setGlobal("wx", {
    getValue() {
      return this.value;
    },
    value: 42,
  });
  setPlatform("wx");

  assert.equal(platformProxy.getValue(), 42);
});

test("missing APIs throw UnsupportedApiError with the wx hint", () => {
  setGlobal("wx", {});
  setPlatform("wx");

  assert.throws(
    () => platformProxy.chooseFile({}),
    (error) => {
      assert.ok(error instanceof UnsupportedApiError);
      assert.equal(error.api, "chooseFile");
      assert.equal(error.platform, "wx");
      assert.equal(error.hint, WX_HINTS.chooseFile);
      return true;
    }
  );
});

test("hasPlatformApi recognizes platform methods and supported global getApp", () => {
  setGlobal("getApp", () => ({}));
  setGlobal("wx", {
    login() {
      return true;
    },
  });
  setPlatform("wx");

  assert.equal(hasPlatformApi("login"), true);
  assert.equal(hasPlatformApi("getApp"), true);
  assert.equal(hasPlatformApi("missing"), false);
  assert.equal(hasPlatformApi(null), false);
});

test("canUsePlatformApi consults canIUse when available", () => {
  setGlobal("wx", {
    available() {
      return true;
    },
    canIUse(name) {
      return name === "available";
    },
    unavailable() {
      return true;
    },
  });
  setPlatform("wx");

  assert.equal(canUsePlatformApi("available"), true);
  assert.equal(canUsePlatformApi("unavailable"), false);
  assert.equal(canUsePlatformApi("missing"), false);
});

test('setPlatform("auto") returns to automatic detection', () => {
  setGlobal("uni", { login: () => "auto" });
  setGlobal("wx", { login: () => "explicit" });
  setPlatform("wx");

  assert.equal(createPlatformProxy("auto").login(), "auto");
  setPlatform("auto");
  assert.equal(getPlatform().name, "uni");
  assert.equal(platformProxy.login(), "auto");
});
