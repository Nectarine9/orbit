import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { chromium } from "playwright";
import worker from "./worker.mjs";
import assert from "node:assert/strict";
const db = new DatabaseSync(":memory:");
db.exec(readFileSync("schema.sql", "utf8"));
const DB = {
  prepare(sql) {
    return {
      bind(...args) {
        const stmt = db.prepare(sql);
        return {
          all: () => ({ results: stmt.all(...args) }),
          run: () => ({ meta: stmt.run(...args) }),
        };
      },
    };
  },
};
const server = createServer(async (req, res) => {
  const chunks = [];
  for await (const part of req) chunks.push(part);
  const request = new Request("http://" + req.headers.host + req.url, {
    method: req.method,
    headers: req.headers,
    body: chunks.length ? Buffer.concat(chunks) : undefined,
  });
  const r = await worker.fetch(request, { DB });
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(4389, "127.0.0.1");
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const base = process.argv[2] || "http://127.0.0.1:4389";
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 568],
    [768, 1024],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(base);
    await page.waitForTimeout(820);
    await page.screenshot({ path: "/tmp/orbit" + width + ".png" });
    console.log(width, await page.locator("#count").textContent());
    await page.click("#next");
    assert.equal(await page.locator("h1").textContent(), "Neris");
    await page.click("#prev");
    await page.click("#pause");
    await page.click("#fleet");
    await page.locator(".row").first().click();
    await page.click("#close");
    await page.click("#launch");
    await page.click("[aria-label=Rose]");
    if (!process.argv[2] && width === 844) {
      await page.click("#go");
      await page.waitForSelector("#share");
      const name = await page.textContent("h2");
      await page.reload();
      await page.waitForSelector("#share");
      assert.equal(await page.textContent("h2"), name);
    }
    await page.click("#close");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
