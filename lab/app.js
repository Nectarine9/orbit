import { epoch, worlds, names, event, scene, iso } from "./model.mjs";
const $ = (id) => document.getElementById(id),
  node = (tag, t) => {
    const x = document.createElement(tag);
    x.textContent = t;
    return x;
  };
const button = (t, fn) => {
  const b = node("button", t);
  b.type = "button";
  b.onclick = fn;
  return b;
};
let notice;
function toast(t) {
  $("toast").textContent = t;
  clearTimeout(notice);
  notice = setTimeout(() => ($("toast").textContent = ""), 3400);
}
const legends = [
  "Natural colour · White clouds, blue ice and teal shallows on Neris.",
  "Relative temperature · Deep violet → red → pale yellow, cold to hot.",
  "Simulated radar approximation · Bright rough terrain, dark smooth water. No coherent SAR processing.",
  "False colour · SWIR / NIR / red proxy. Cyan ice, orange minerals, pink clouds.",
];
function legend(w, m) {
  return m === 2 && w === 2
    ? "Radar proxy · Ring density and band texture, no solid surface or coherent SAR."
    : m === 0 && w
      ? [
          "",
          "Natural colour · Dark crust, incandescent lava and ash.",
          "Natural colour · Atmospheric bands and dust rings.",
        ][w]
      : legends[m];
}
const db = await new Promise((resolve, reject) => {
  const req = indexedDB.open("orbit-imaging-lab", 1);
  req.onupgradeneeded = () =>
    req.result.createObjectStore("fleet", { keyPath: "id" });
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
// Read, rotate and increment within one serialized read-write transaction, even across tabs.
function save(s, r) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("fleet", "readwrite"),
      store = tx.objectStore("fleet");
    let next;
    if (r) {
      const req = store.get(s.id);
      req.onsuccess = () => {
        next = req.result;
        if (!next?.modes.includes(r.mode) || r.sat !== next.id)
          return tx.abort();
        next.frames = [
          r,
          ...next.frames.filter(
            (x) =>
              x.mode !== r.mode ||
              x.id === next.frames.find((y) => y.mode === r.mode)?.id,
          ),
        ];
        next.count++;
        store.put(next);
      };
    } else {
      const req = store.count();
      req.onsuccess = () => {
        if (req.result >= 10) return tx.abort();
        next = s;
        store.add(s);
      };
    }
    tx.oncomplete = () => resolve(next);
    tx.onabort = () =>
      reject(
        Error(
          "Storage unavailable or 10-satellite limit reached. Gallery unchanged.",
        ),
      );
  });
}
const fleet = await new Promise((resolve, reject) => {
  const q = db.transaction("fleet").objectStore("fleet").getAll();
  q.onsuccess = () => resolve(q.result);
  q.onerror = () => reject(q.error);
});
function satellite(name, world, color, modes) {
  return {
    name,
    id: crypto.randomUUID(),
    world,
    color,
    modes,
    count: 0,
    frames: [],
    alt: world === 2 ? 1.85 : 0.38 + Math.random() * 0.32,
    phase: Math.random() * 360,
    inc: 28 + Math.random() * 48,
  };
}
if (!fleet.length)
  fleet.push(await save(satellite("Lyra–07", 0, "#99efd2", [0, 1])));
let s,
  mode,
  h = 24,
  paused = true,
  last = performance.now(),
  due = 30,
  autoIndex = 0,
  busy = false,
  dirty = false,
  current,
  pins = [],
  pool = [],
  blink,
  previewURL;
const renderer = new Worker("/render.js");
function run(r) {
  return new Promise((resolve, reject) => {
    renderer.onmessage = ({ data }) =>
      data.error ? reject(Error(data.error)) : resolve(data);
    renderer.onerror = () =>
      reject(Error("Renderer unavailable. Reload to renew your session."));
    renderer.postMessage(r);
  });
}
const params = (m, n) => scene(s, h, m, $("view").selectedIndex, n);
async function preview() {
  dirty = true;
  if (busy) return;
  busy = true;
  dirty = false;
  try {
    const r = await run(params(mode, 512));
    if (!dirty) {
      prune();
      current = r;
      URL.revokeObjectURL(previewURL);
      previewURL = URL.createObjectURL(r.blob);
      $("live").src = previewURL;
      $("live").alt =
        worlds[s.world] + " · " + names[r.mode] + " · " + r.e.stage;
      $("coord").textContent = coords(r) + "  /  " + names[r.mode];
    }
  } catch (e) {
    toast(e.message);
  } finally {
    busy = false;
    if (dirty) preview();
  }
}
let pending = false;
async function capture(m = mode) {
  if (pending) return;
  pending = true;
  $("shoot").disabled = true;
  $("shoot").textContent = "Recording…";
  const target = s,
    r = params(m, +$("size").value),
    start = performance.now();
  try {
    while (busy) await new Promise((done) => setTimeout(done, 25));
    busy = true;
    const frame = await run(r);
    frame.elapsed = performance.now() - start;
    const updated = await save(target, frame);
    Object.assign(target, updated);
    gallery();
    toast(names[m] + " recorded · " + iso(frame.h) + " UTC");
  } catch (e) {
    toast(e.message);
  } finally {
    busy = false;
    pending = false;
    $("shoot").disabled = false;
    $("shoot").textContent = "◎　Capture observation";
    if (dirty) preview();
  }
}
$("shoot").onclick = () => capture();
const coords = (r) =>
  Math.abs(r.target[0]).toFixed(2) +
  "° " +
  (r.target[0] < 0 ? "S" : "N") +
  "  " +
  Math.abs(r.target[1]).toFixed(2) +
  "° " +
  (r.target[1] < 0 ? "W" : "E");
function clock() {
  $("track").textContent =
    $("view").selectedIndex === 3
      ? "Orbital track · " +
        s.inc.toFixed(1) +
        "° inclination · " +
        s.alt.toFixed(2) +
        " R altitude"
      : "Fixed repeat pass · Choose Free orbit to follow satellite";
  if (document.activeElement !== $("date"))
    $("date").value = iso(h).replace(" ", "T");
  $("pause").textContent = paused ? "▷" : "Ⅱ";
  const e = event(s.world, h);
  $("stage").textContent = e.id + "  /  " + e.stage;
  Array.from($("stages").children).forEach((b, i) =>
    b.classList.toggle(
      "on",
      i === (h < 0 ? 0 : h < 22 ? 1 : h < 36 ? 2 : h < 72 ? 3 : 4),
    ),
  );
}
function setTime(t, reset = false) {
  if (!Number.isFinite(t) || t < -10632 || t > 33191.9999)
    return toast("Choose a time within 2041–2045.");
  if (t < h || reset) due = t + 6;
  h = t;
  last = performance.now();
  clock();
  if ($("auto").checked && h >= due && !pending) {
    due = h + 6;
    capture(s.modes[autoIndex++ % 2]);
  }
  preview();
}
$("pause").onclick = () => {
  paused = !paused;
  last = performance.now();
  clock();
};
$("reset").onclick = () => {
  paused = true;
  setTime(0, true);
};
$("auto").onchange = () => {
  due = h + 6;
  autoIndex = 0;
};
$("date").onchange = () => {
  const t = ($("date").valueAsNumber - epoch) / 36e5;
  $("date").blur();
  setTime(t);
};
document
  .querySelectorAll(".steps button")
  .forEach((b, i) => (b.onclick = () => setTime(h + [1, 6, 24, 72][i])));
let refreshed = 0;
setInterval(() => {
  if (paused) return;
  const now = performance.now(),
    dt = ((now - last) * parseInt($("speed").value)) / 36e5;
  last = now;
  h += dt;
  if (h >= 33191.9999) {
    paused = true;
    h = 33191.9999;
  }
  clock();
  if (h >= due && $("auto").checked && !pending) {
    due = h + 6;
    capture(s.modes[autoIndex++ % 2]);
  }
  if (!busy && !pending && now - refreshed > 2000) {
    refreshed = now;
    preview();
  }
}, 500);
function instrument(m) {
  mode = m;
  $("modes").replaceChildren(
    ...s.modes.map((j) => {
      const b = button(names[j], () => instrument(j));
      b.classList.toggle("on", j === mode);
      b.setAttribute("aria-pressed", j === mode);
      return b;
    }),
  );
  $("legend").textContent = legend(s.world, m);
  preview();
}
function select(x) {
  s = x;
  $("fleet").replaceChildren(...fleet.map((y) => new Option(y.name, y.id)));
  $("fleet").value = s.id;
  $("fleet").style.borderColor = s.color;
  $("world").textContent = worlds[s.world];
  $("auto").checked = false;
  $("stages").replaceChildren(
    ...["Before", "Onset", "Peak", "Decay", "After"].map((t, i) =>
      button(s.world === 2 ? "Day " + i : t, () => {
        paused = true;
        setTime(s.world === 2 ? 16 * i : [-24, 3, 24, 48, 72][i]);
      }),
    ),
  );
  clock();
  instrument(s.modes[0]);
  gallery();
  observe();
}
$("fleet").onchange = () =>
  select(fleet.find((x) => x.id === $("fleet").value));
$("view").onchange = () => {
  clock();
  preview();
};
let picked = [];
function payload() {
  $("payload").replaceChildren(
    ...names.map((n, i) => {
      const b = button(n, () => {
        if (picked.includes(i)) picked = picked.filter((m) => m !== i);
        else if (picked.length < 2) picked.push(i);
        else return toast("Deselect an instrument first.");
        payload();
      });
      b.classList.toggle("on", picked.includes(i));
      b.setAttribute("aria-pressed", picked.includes(i));
      return b;
    }),
  );
  $("launch").disabled = picked.length !== 2;
  $("hint").textContent = picked.length + " of 2 selected";
}
$("create").onclick = () => {
  picked = [];
  $("name").value = "Echo–" + String(fleet.length + 1).padStart(2, "0");
  payload();
  $("new").showModal();
};
$("setup").onsubmit = async (e) => {
  e.preventDefault();
  const name = $("name").value.trim();
  if (!name || fleet.some((x) => x.name.toLowerCase() === name.toLowerCase()))
    return ($("hint").textContent = "Choose a unique name.");
  if (new Set(picked).size !== 2) return;
  try {
    const x = await save(
      satellite(name, $("planet").selectedIndex, $("beacon").value, [
        ...picked,
      ]),
    );
    fleet.push(x);
    $("new").close();
    select(x);
  } catch (e) {
    $("hint").textContent = e.message;
  }
};
document
  .querySelectorAll(".close")
  .forEach((b) => (b.onclick = () => b.closest("dialog").close()));
const urls = new Map();
function url(r) {
  if (!urls.has(r)) urls.set(r, URL.createObjectURL(r.blob));
  return urls.get(r);
}
function prune() {
  for (const [r, u] of urls)
    if (
      ![...fleet.flatMap((x) => x.frames), ...pins, ...pool, current].includes(
        r,
      )
    ) {
      URL.revokeObjectURL(u);
      urls.delete(r);
    }
}
function image(r) {
  const img = node("img", "");
  img.src = url(r);
  img.alt = label(r);
  return img;
}
const label = (r) =>
  worlds[r.world] + " · " + names[r.mode] + " · " + iso(r.h) + " UTC";
function download(r) {
  const a = node("a", "Download WebP ↓");
  a.href = url(r);
  a.download = label(r).replaceAll(/[^a-zA-Z0-9]+/g, "-") + ".webp";
  return a;
}
function gallery() {
  $("count").textContent = s.count + " LIFETIME OBSERVATIONS";
  $("used").textContent = s.frames.length + " / 4";
  $("cards").replaceChildren();
  for (const m of s.modes) {
    const frames = s.frames.filter((r) => r.mode === m);
    for (let i = 0; i < 2; i++) {
      const r = frames[i];
      if (!r) {
        const box = node("div", names[m]);
        box.className = "empty";
        box.append(node("small", "Awaiting observation"));
        $("cards").append(box);
        continue;
      }
      const b = button("", () => detail(r, true)),
        t = node("span", names[m] + " · " + r.e.stage);
      t.append(node("small", iso(r.h) + " UTC"));
      b.append(image(r), t);
      b.className = "card";
      $("cards").append(b);
    }
  }
  if (!$("workspace").hidden) compare();
  prune();
}
function description(r) {
  const d = node("div", "");
  d.append(
    node("strong", label(r)),
    node("p", r.e.id + " · " + r.e.stage + " · " + coords(r)),
    node(
      "p",
      ["Horizon", "Overhead", "Oblique", "Free orbit"][r.view] +
        " · pitch " +
        r.pitch +
        "° · roll " +
        r.roll.toFixed(1) +
        "° · FOV " +
        r.fov +
        "°",
    ),
    download(r),
  );
  return d;
}
function detail(r, recorded) {
  if (!r) return;
  $("title").textContent = recorded ? "Observation" : "Preview · 512 px";
  $("photo").replaceChildren(image(r));
  const d = description(r);
  if (recorded)
    d.append(
      button(pins.includes(r) ? "Unpin" : "Pin for comparison", () => {
        if (pins.includes(r)) pins = pins.filter((x) => x !== r);
        else if (pins.length < 4) pins.push(r);
        else {
          alert("Four pins in use. Clear pins in Compare.");
          return;
        }
        $("detail").close();
        toast(pins.length + " of 4 temporary pins");
      }),
    );
  $("meta").replaceChildren(
    d,
    node("p", legend(r.world, r.mode)),
    node(
      "p",
      "C++ → WebAssembly SIMD · " +
        r.version +
        " · seed " +
        r.seed +
        " · " +
        r.n +
        "² · WebP q" +
        r.q +
        " · " +
        (r.blob.size / 1024).toFixed(1) +
        " KiB",
    ),
    node(
      "p",
      "Render " +
        r.render.toFixed(1) +
        " ms · WebP pipeline " +
        r.encode.toFixed(1) +
        " ms · total " +
        r.total.toFixed(1) +
        " ms (wall time). WASM memory " +
        (r.heap / 1048576).toFixed(1) +
        " MiB. CPU time and peak memory unavailable.",
    ),
    node(
      "p",
      "Camera " +
        r.lat.toFixed(2) +
        "° N, " +
        r.lon.toFixed(2) +
        "° E · altitude " +
        r.alt.toFixed(3) +
        " R · sun " +
        r.sun.toFixed(1) +
        "° E · satellite " +
        r.sat,
    ),
  );
  $("detail").showModal();
}
$("expand").onclick = () => detail(current, false);
function observe() {
  clearInterval(blink);
  $("workspace").hidden = true;
  $("desk").hidden = false;
  $("observe").className = "on";
  $("compare").className = "";
  pool = [];
}
function compare() {
  $("workspace").hidden = false;
  $("desk").hidden = true;
  $("observe").className = "";
  $("compare").className = "on";
  pool = [...new Set([...pins, ...fleet.flatMap((x) => x.frames)])];
  for (const id of ["left", "right"]) {
    const x = $(id),
      old = x.value;
    x.replaceChildren(
      ...pool.map(
        (r, i) =>
          new Option(
            (pins.includes(r) ? "★ " : "") + (i + 1) + " · " + label(r),
            r.id,
          ),
      ),
    );
    if (
      pool.some((r) => r.id === old) &&
      !(id === "right" && old === $("left").value)
    )
      x.value = old;
    else x.selectedIndex = id === "left" ? 0 : Math.min(1, pool.length - 1);
  }
  show();
}
function show() {
  clearInterval(blink);
  $("slide").hidden = true;
  $("frames").replaceChildren();
  $("info").replaceChildren();
  if (pool.length < 2)
    return ($("geometry").textContent =
      "Capture at least two observations, then return here.");
  const a = pool[$("left").selectedIndex],
    b = pool[$("right").selectedIndex],
    layout = $("layout").selectedIndex;
  const same =
    a.world === b.world &&
    a.args.slice(4, 10).every((x, i) => x === b.args[4 + i]);
  $("geometry").textContent = same
    ? "Raw frames · matching camera geometry"
    : "Raw frames · different geometry or worlds, no reprojection";
  $("frames").className = layout ? "stack" : "";
  const top = image(a);
  $("frames").append(...(layout ? [image(b), top] : [top, image(b)]));
  $("info").append(description(a), description(b));
  if (layout === 1) {
    $("slide").hidden = false;
    $("slide").oninput = () =>
      (top.style.clipPath = "inset(0 " + (100 - $("slide").value) + "% 0 0)");
    $("slide").oninput();
  } else if (layout === 2)
    blink = setInterval(() => (top.hidden = !top.hidden), 800);
}
$("clear").onclick = () => {
  pins = [];
  compare();
  prune();
};
for (const id of ["layout", "left", "right"]) $(id).onchange = show;
$("observe").onclick = observe;
$("compare").onclick = $("review").onclick = compare;
select(fleet.at(-1));
