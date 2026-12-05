import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { canUsePlatformApi, uni as platformProxy } from "../src/platform.js";

const savedGlobals = new Map(
  ["uni", "wx", "getApp"].map((name) => [
    name,
    Object.getOwnPropertyDescriptor(globalThis, name),
  ])
);

const NO_PLATFORM_PATTERN = /未检测到全局 uni \/ wx/u;
const UNSUPPORTED_PATTERN = /不支持 chooseFile\(\)/u;

function setGlobal(name, value) {
  Object.defineProperty(globalThis, name, {
    configurable: true,
    value,
    writable: true,
  });
}

afterEach(() => {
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

  assert.equal(platformProxy.getValue(), "uni");

  setGlobal("uni", undefined);
  assert.equal(platformProxy.getValue(), "wx");
});

test("auto detection throws when neither uni nor wx exists", () => {
  setGlobal("uni", undefined);
  setGlobal("wx", undefined);

  assert.throws(() => platformProxy.anyApi(), NO_PLATFORM_PATTERN);
});

test("platform methods keep the platform object as this", () => {
  setGlobal("wx", {
    getValue() {
      return this.value;
    },
    value: 42,
  });

  assert.equal(platformProxy.getValue(), 42);
});

test("missing APIs throw UnsupportedApiError", () => {
  setGlobal("wx", {});

  assert.throws(
    () => platformProxy.chooseFile({}),
    (error) => {
      assert.equal(error.name, "UnsupportedApiError");
      assert.equal(error.api, "chooseFile");
      assert.equal(error.platform, "wx");
      assert.match(error.message, UNSUPPORTED_PATTERN);
      return true;
    }
  );
});

test("canUsePlatformApi recognizes platform methods and supported global getApp", () => {
  setGlobal("getApp", () => ({}));
  setGlobal("wx", {
    login() {
      return true;
    },
  });

  assert.equal(canUsePlatformApi("login"), true);
  assert.equal(canUsePlatformApi("getApp"), true);
  assert.equal(canUsePlatformApi("missing"), false);
  assert.equal(canUsePlatformApi(null), false);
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

  assert.equal(canUsePlatformApi("available"), true);
  assert.equal(canUsePlatformApi("unavailable"), false);
  assert.equal(canUsePlatformApi("missing"), false);
});

test("auto detection re-runs on every call", () => {
  setGlobal("uni", { login: () => "auto" });
  setGlobal("wx", { login: () => "explicit" });

  assert.equal(platformProxy.login(), "auto");

  setGlobal("uni", undefined);
  assert.equal(platformProxy.login(), "explicit");
});
