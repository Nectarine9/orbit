const json = (value, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
async function orbit(request, db, url) {
  if (request.method === "GET") {
    const world = Number(url.searchParams.get("world"));
    if (![0, 1, 2].includes(world)) return json(null, 400);
    const ids = (url.searchParams.get("ids") || "")
      .split(",")
      .filter((id) => /^[a-f0-9]{32}$/.test(id))
      .slice(0, 2);
    const result = await db
      .prepare(
        "SELECT * FROM (SELECT id,color,launched FROM satellites WHERE world=? ORDER BY launched DESC LIMIT 48) UNION SELECT id,color,launched FROM satellites WHERE world=? AND id IN (?,?) ORDER BY launched DESC",
      )
      .bind(world, world, ids[0] || "", ids[1] || "")
      .all();
    return json(result.results);
  }
  if (
    request.method !== "POST" ||
    request.headers.get("Content-Type") !== "application/json" ||
    request.headers.get("Origin") !== url.origin
  )
    return json(null, 403);
  if (Number(request.headers.get("Content-Length") || 1000) > 128)
    return json(null, 413);
  const body = await request.json().catch(() => null);
  if (
    ![0, 1, 2].includes(body?.world) ||
    ![0, 1, 2, 3, 4].includes(body?.color)
  )
    return json(null, 400);
  const id = crypto.randomUUID().replaceAll("-", ""),
    launched = Date.now(),
    { world, color } = body;
  const result = await db
    .prepare("INSERT OR IGNORE INTO satellites VALUES(?,?,?,?,?)")
    .bind(id, world, color, launched, Math.floor(launched / 5000))
    .run();
  return result.meta.changes
    ? json({ id, color, launched }, 201)
    : json(null, 429);
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/orbit") return orbit(request, env.DB, url);
    const file = assets[url.pathname === "/" ? "/index.html" : url.pathname];
    if (!file) return new Response("Not found", { status: 404 });
    if (!["HEAD", "GET"].includes(request.method))
      return new Response(null, { status: 405 });
    const [type, data] = file;
    return new Response(
      request.method === "HEAD"
        ? null
        : Uint8Array.fromBase64
          ? Uint8Array.fromBase64(data)
          : Uint8Array.from(atob(data), (c) => c.charCodeAt(0)),
      {
        headers: {
          "Content-Type":
            type + (type.startsWith("text/") ? "; charset=utf-8" : ""),
          "Cache-Control": type.startsWith("text/")
            ? "no-cache"
            : "public, max-age=86400",
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy":
            "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
          "Referrer-Policy": "no-referrer",
        },
      },
    );
  },
};
