import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const files = {};
for (const f of readdirSync("public")) files["/" + f] = "public/" + f;
for (const [name, folder, file] of [
  ["sans", "@fontsource-variable/dm-sans", "dm-sans-latin-wght-normal"],
  [
    "serif",
    "@fontsource/instrument-serif",
    "instrument-serif-latin-400-normal",
  ],
]) {
  files["/" + name + ".woff2"] =
    "node_modules/" + folder + "/files/" + file + ".woff2";
  files["/" + name + ".txt"] = "node_modules/" + folder + "/LICENSE";
}
const assets = {};
for (const [key, path] of Object.entries(files)) {
  const ext = key.split(".").pop();
  const type = {
    html: "text/html",
    css: "text/css",
    js: "text/javascript",
    webp: "image/webp",
    woff2: "font/woff2",
    svg: "image/svg+xml",
    txt: "text/plain",
  }[ext];
  assets[key] = [type, readFileSync(path, "base64")];
}
writeFileSync(
  "worker.mjs",
  "const assets=" +
    JSON.stringify(assets) +
    ";\n" +
    readFileSync("handler.js", "utf8"),
);
