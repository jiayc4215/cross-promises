import { copyFile } from "node:fs/promises";
import { defineConfig } from "tsdown";

// 微信「构建 npm」只稳定识别 .js 入口，而 package.json 的 "type": "module"
// 让 .js 在 Node 里被视为 ESM，因此单独产出一份 CJS 副本供 miniprogram 字段指向。
const MINIPROGRAM_ENTRY = "dist/index.miniprogram.js";

const extensions = { cjs: ".cjs", es: ".mjs" };

export default defineConfig({
  dts: false,
  entry: "./src/index.js",
  format: ["esm", "cjs"],
  target: "es2017",
  outExtensions: ({ format }) => ({ js: extensions[format] }),
  onSuccess: () => copyFile("dist/index.cjs", MINIPROGRAM_ENTRY),
});
