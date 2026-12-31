const ready = WebAssembly.instantiateStreaming(fetch("/scene.wasm"), {
  env: { sinf: Math.sin, cosf: Math.cos },
});
onmessage = async ({ data: r }) => {
  try {
    const {
      instance: { exports: m },
    } = await ready;
    const a = performance.now(),
      ptr = m.render(...r.args),
      b = performance.now();
    const buf = new Uint8ClampedArray(m.memory.buffer, ptr, r.n * r.n * 4);
    const canvas = new OffscreenCanvas(r.n, r.n);
    canvas.getContext("2d").putImageData(new ImageData(buf, r.n), 0, 0);
    const blob = await canvas.convertToBlob({
      type: "image/webp",
      quality: r.q / 100,
    });
    if (!blob.size || blob.type !== "image/webp")
      throw Error("WebP encoder unavailable");
    const end = performance.now();
    postMessage({
      ...r,
      blob,
      render: b - a,
      encode: end - b,
      total: end - a,
      heap: m.memory.buffer.byteLength,
    });
  } catch (e) {
    postMessage({ error: e.message });
  }
};
