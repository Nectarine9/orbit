import { readFileSync, writeFileSync } from "node:fs";
const assets = {};
for (const name of [
  "index.html",
  "style.css",
  "app.js",
  "model.mjs",
  "render.js",
  "dist/scene.wasm",
]) {
  const ext = name.split(".").pop();
  const type = {
    html: "text/html; charset=utf-8",
    css: "text/css",
    js: "text/javascript",
    mjs: "text/javascript",
    wasm: "application/wasm",
  }[ext];
  assets[name === "index.html" ? "/" : "/" + name.split("/").pop()] = [
    type,
    readFileSync(name, ext === "wasm" ? "base64" : "utf8"),
  ];
}
writeFileSync(
  "dist/worker.mjs",
  "const assets=" +
    JSON.stringify(assets) +
    ";\n" +
    readFileSync("gateway.mjs", "utf8"),
);
