const host = "lab.orbit.curtis.network",
  cookie = "__Host-orbitlab",
  ttl = 28800;
const login = `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Orbit Imaging Lab · Sign in</title>
<style>*{box-sizing:border-box}body{display:grid;place-items:center;margin:0;min-height:100svh;background:radial-gradient(ellipse at 50% 140%,#2e686d,transparent 57%),#080e14;color:#eff7f6;font:15px system-ui}form{width:min(90vw,400px);padding:40px;background:#10191ef5;border:1px solid #324048;border-radius:20px}h1{font:36px Georgia;margin:22px 0 32px}small{color:#99efd2;letter-spacing:.16em}input,button{padding:14px;width:100%;margin-top:10px;background:#080e14;color:white;border:1px solid #34454c;font-size:16px;border-radius:8px}button{background:#99efd2;color:#09251d;cursor:pointer;font-weight:bold}p{color:#ffcb8b}</style>
<form method="post" action="/login"><small>◉　PRIVATE EXPERIMENT</small><h1>Orbit Imaging Lab</h1><label>Lab password<input name="password" type="password" autocomplete="current-password" maxlength="128" autofocus required></label><button>Enter lab →</button><p role="alert">MESSAGE</p></form></html>`;
const utf = new TextEncoder();
async function keyFor(password) {
  return crypto.subtle.importKey(
    "raw",
    utf.encode(password),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}
async function sign(key, text) {
  return new Uint8Array(
    await crypto.subtle.sign("HMAC", key, utf.encode(text)),
  );
}
async function valid(key, token, now) {
  if (!/^\d{10}\.[a-f0-9-]{36}\.[a-f0-9]{64}$/.test(token)) return false;
  const [expires, id, mac] = token.split(".");
  return (
    +expires > now &&
    +expires <= now + ttl &&
    crypto.subtle.verify(
      "HMAC",
      key,
      Uint8Array.from(mac.match(/../g), (x) => parseInt(x, 16)),
      utf.encode(expires + "." + id),
    )
  );
}
export default {
  async fetch(req, env) {
    const u = new URL(req.url),
      path = u.pathname,
      now = Math.floor(Date.now() / 1000);
    const send = (body, status = 200, type = "text/plain", extra = {}) =>
      new Response(body, {
        status,
        headers: {
          "Content-Type": type,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "same-origin",
          "X-Robots-Tag": "noindex, nofollow",
          "Content-Security-Policy":
            "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'",
          ...extra,
        },
      });
    if (u.host !== host || u.protocol !== "https:")
      return send("Not found", 404);
    if (!env.LAB_PASSWORD || !env.LIMIT) return send("Locked", 503);
    const key = await keyFor(env.LAB_PASSWORD);
    const form = (message = "", status = 401) =>
      send(
        login.replace("MESSAGE", message),
        status,
        "text/html; charset=utf-8",
      );
    const redirect = (v, age) =>
      send(null, 303, "text/plain", {
        "Set-Cookie":
          cookie +
          "=" +
          v +
          "; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
          age,
        Location: "/",
      });
    if (req.method === "POST") {
      if (req.headers.get("Origin") !== u.origin) return send("Forbidden", 403);
      if (path === "/logout") return redirect("", 0);
      if (path !== "/login") return send("Not found", 404);
      const limit = await env.LIMIT.limit({
        key: req.headers.get("CF-Connecting-IP") || "unknown",
      });
      if (!limit.success)
        return form("Please wait a minute before retrying.", 429);
      if (
        Number(req.headers.get("content-length") || 999) > 512 ||
        !req.headers
          .get("content-type")
          ?.startsWith("application/x-www-form-urlencoded")
      )
        return send("Invalid request", 400);
      const pw = new URLSearchParams(await req.text()).get("password") || "";
      if (
        !(await crypto.subtle.verify(
          "HMAC",
          key,
          await sign(key, "login:" + env.LAB_PASSWORD),
          utf.encode("login:" + pw),
        ))
      )
        return form("Incorrect password.");
      const text = now + ttl + "." + crypto.randomUUID();
      return redirect(
        text +
          "." +
          Array.from(await sign(key, text), (x) =>
            x.toString(16).padStart(2, "0"),
          ).join(""),
        ttl,
      );
    }
    if (req.method !== "GET") return send("Method unavailable", 405);
    const token =
      req.headers
        .get("Cookie")
        ?.split(/; */)
        .find((v) => v.startsWith(cookie + "="))
        ?.slice(cookie.length + 1) || "";
    if (!(await valid(key, token, now)))
      return path === "/" ? form() : send("Authentication required", 401);
    const file = assets[path];
    if (!file) return send("Not found", 404);
    return send(
      path === "/scene.wasm"
        ? Uint8Array.from(atob(file[1]), (x) => x.charCodeAt(0))
        : file[1],
      200,
      file[0],
    );
  },
};
