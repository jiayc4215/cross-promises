import { defineConfig } from "tsdown";

export default defineConfig({
  dts: false,
  entry: "./src/index.js",
  format: ["esm", "cjs"],
  target: "es2017",
});
