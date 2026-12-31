import worker from "./dist/worker.mjs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
const origin = "https://lab.orbit.curtis.network";
let tries = 0;
const env = {
  LAB_PASSWORD: crypto.randomUUID(),
  LIMIT: { limit: () => ({ success: ++tries <= 6 }) },
};
const get = (path, headers = {}) =>
  worker.fetch(new Request(origin + path, { headers }), env);
for (const p of ["/", "/scene.wasm", "/app.js", "/api/gallery", "/style.css"])
  assert.equal((await get(p)).status, 401);
assert.equal(
  (await worker.fetch(new Request("https://other.workers.dev/"), env)).status,
  404,
);
async function post(pw) {
  return worker.fetch(
    new Request(origin + "/login", {
      method: "POST",
      headers: { origin, "Content-Length": "60" },
      body: new URLSearchParams({ password: pw }),
    }),
    env,
  );
}
assert.equal((await post("bad")).status, 401);
const session = (await post(env.LAB_PASSWORD)).headers.get("set-cookie");
assert.match(session, /Secure; HttpOnly; SameSite=Strict/);
assert.equal((await get("/", { cookie: session })).status, 200);
assert.equal(
  (await get("/", { cookie: session.replace("=", "=1") })).status,
  401,
);
for (let i = 0; i < 4; i++) await post("bad");
assert.equal((await post("bad")).status, 429);
tries = 0;
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  const errors = [];
  page.setDefaultTimeout(6000);
  page.on("console", (msg) => console.log(msg.text().slice(0, 150)));
  page.on("pageerror", (err) => {
    console.log(err);
    errors.push(err);
  });
  await page.route("**/*", async (route) => {
    const q = route.request(),
      headers = await q.allHeaders(),
      body = q.postData();
    if (body) headers["content-length"] = String(body.length);
    const res = await worker.fetch(
      new Request(q.url(), { method: q.method(), headers, body }),
      env,
    );
    await route.fulfill({
      status: res.status,
      headers: Object.fromEntries(res.headers),
      body: Buffer.from(await res.arrayBuffer()),
    });
  });
  await page.goto(origin);
  await page.fill("input", env.LAB_PASSWORD);
  await page.click("button");
  await page.waitForSelector("#live[src]", { timeout: 7000 });
  await page.screenshot({ path: "dist/main.png" });
  await page.click("#create");
  await page.click("#payload button:nth-child(3)");
  await page.click("#payload button:nth-child(4)");
  await page.click("#launch");
  await page.selectOption("#size", { label: "512" });
  for (let i = 0; i < 5; i++) {
    if (i === 2) await page.click("#modes button:nth-child(2)");
    if (i === 4) await page.click("#modes button:first-child");
    await page.click("#shoot");
    await page.waitForFunction(
      (n) => document.querySelector("#count").textContent.startsWith(n + " "),
      i + 1,
      { timeout: 8000 },
    );
    if (i === 0) {
      await page.click(".card");
      await page.click("#meta button");
    }
  }
  assert.equal(await page.locator(".card").count(), 4);
  await page.click("#compare");
  await page.selectOption("#layout", { label: "Slider" });
  assert.equal(await page.locator("#frames img").count(), 2);
  await page.click("#observe");
  await page.check("#auto");
  await page.click('text="+6h"');
  await page.waitForFunction(
    () => document.querySelector("#count").textContent.startsWith("6 "),
    null,
    { timeout: 6000 },
  );
  await page.reload();
  await page.waitForSelector("#live[src]");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "dist/mobile.png", fullPage: true });
  assert(
    await page.evaluate(() => document.documentElement.scrollWidth <= 390),
  );
  await page.click("header form button");
  await page.waitForSelector("input[type=password]");
  assert.deepEqual(errors, []);
  console.log(
    "Auth, launch, capture, rollover, pin, comparison, schedule, mobile and logout passed",
  );
} finally {
  await browser.close();
}
