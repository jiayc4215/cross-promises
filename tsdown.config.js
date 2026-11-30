import { defineConfig } from "tsdown";

// 微信「构建 npm」的入口规则（见开发者工具 packNpm 实现）：
// 1. package.json 的 "miniprogram" 字段必须是**目录**，工具会把该目录整个拷进
//    miniprogram_npm/<pkg>/，也就是说目录根下必须有 index.js；指向文件会被忽略。
// 2. 忽略后回退到 "main"，并且会无条件补 ".js" 后缀（dist/index.cjs →
//    dist/index.cjs.js），于是报 “Npm package entry file not found”。
// 因此单独产出一份 CJS 单文件 bundle 到 dist/miniprogram/index.js。
const extensions = { cjs: ".cjs", es: ".mjs" };

export default defineConfig([
  {
    dts: false,
    entry: "./src/index.js",
    format: ["esm", "cjs"],
    target: "es2017",
    outExtensions: ({ format }) => ({ js: extensions[format] }),
  },
  {
    dts: false,
    entry: "./src/index.js",
    format: ["cjs"],
    target: "es2017",
    outDir: "dist/miniprogram",
    // 小程序包体积不经过 gzip，直接受益于压缩；小程序运行时也不需要可读的产物
    minify: true,
    // 小程序只认 .js，且该文件由微信 npm 构建直接拷走，不经过 Node 的模块解析
    outExtensions: () => ({ js: ".js" }),
    clean: false,
  },
]);
