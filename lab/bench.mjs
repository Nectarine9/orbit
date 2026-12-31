import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { scene } from "./model.mjs";
import { writeFileSync, readFileSync } from "node:fs";
const s = { id: "reference", world: 0 };
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const page = await browser.newPage();
try {
  await page.route("**/*", (route) => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill(
      path === "/"
        ? { body: "<title>Benchmark</title>", contentType: "text/html" }
        : {
            body: readFileSync(
              path === "/render.js" ? "render.js" : "dist/scene.wasm",
            ),
            contentType:
              path === "/render.js" ? "text/javascript" : "application/wasm",
          },
    );
  });
  await page.goto("https://example.test/");
  await page.evaluate(() => (window.engine = new Worker("/render.js")));
  let csv =
    "size,run,native_render_cpu_ms,native_webp_cpu_ms,native_bytes,native_peak_KiB,wasm_render_wall_ms,canvas_webp_wall_ms,canvas_bytes,wasm_heap_bytes\n";
  for (const n of [512, 1024, 1536]) {
    const r = scene(s, 24, 0, 0, n);
    for (let i = 1; i <= 3; i++) {
      const native = execFileSync("dist/native", [
        ...r.args,
        "dist/peak-" + n + ".webp",
      ])
        .toString()
        .trim();
      const result = await page.evaluate(
        (r) =>
          new Promise((resolve, reject) => {
            engine.onmessage = ({ data: d }) =>
              d.error
                ? reject(Error(d.error))
                : resolve([d.render, d.encode, d.blob.size, d.heap]);
            engine.postMessage(r);
          }),
        r,
      );
      csv += [n, i, native, ...result].join(",") + "\n";
      writeFileSync("bench.csv", csv);
    }
  }
} finally {
  await browser.close();
}
for (const [world, mode, h, name] of [
  [0, 0, -24, "before"],
  [0, 0, 24, "mature"],
  [0, 0, 72, "after"],
  [0, 1, 24, "thermal"],
  [0, 2, 24, "radar"],
  [0, 3, 24, "spectral"],
  [1, 0, 24, "vesta"],
  [2, 0, 24, "aurelia"],
]) {
  const r = scene({ ...s, world }, h, mode, 0, 768);
  execFileSync("dist/native", [...r.args, "dist/" + name + ".webp"]);
}
