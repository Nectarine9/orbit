const $ = (s) => document.querySelector(s);
const worlds = [
  [
    "Aurelia",
    "Gas giant",
    "A sea of golden clouds wrapped in rings of ice and dust.",
    "#f3c991",
  ],
  [
    "Neris",
    "Ocean world",
    "An endless blue ocean where islands of ice drift with the tides.",
    "#87e7ff",
  ],
  [
    "Vesta",
    "Volcanic world",
    "Rivers of molten rock trace bright veins across the night side.",
    "#ff9974",
  ],
];
const colors = ["#ffd078", "#88fbe0", "#83baff", "#c297ff", "#ff879c"];
const names = ["Amber", "Mint", "Sky", "Violet", "Rose"];
const icon = (path) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65" aria-hidden="true"><path d="' +
  path +
  '"/></svg>';
$("#launch").insertAdjacentHTML(
  "afterbegin",
  icon(
    "M8 14C9 8 15 3 21 3c0 6-5 12-11 13z M12 7H7l-4 5h5m9 0v5l-5 4v-5M7 17l-4 4M15 9l.3-.3",
  ),
);
$("#prev").innerHTML = icon("M14 5l-7 7 7 7");
$("#next").innerHTML = icon("M10 5l7 7-7 7");
$("#close").innerHTML = icon("M6 6l12 12M6 18L18 6");
$("#full").innerHTML = icon("M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5");
if (!document.fullscreenEnabled) $("#full").hidden = true;
$("#full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
document.onfullscreenchange = () =>
  ($("#full").ariaLabel = document.fullscreenElement
    ? "Exit fullscreen"
    : "Enter fullscreen");
const dialog = $("dialog"),
  planet = $("#planet"),
  stars = $("#stars"),
  tracks = $("#tracks");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let w,
  h,
  cx,
  cy,
  R,
  ctx,
  records = [],
  items = [],
  paused = reduced.matches,
  world = 0,
  focus = "",
  selected = 0,
  last = 0,
  time = Date.now() / 1000,
  flight = null;
const saved = (i) => {
  try {
    return localStorage.getItem("orbit-" + i) || "";
  } catch {
    return "";
  }
};
const rand = (seed) => () =>
  (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
function sky() {
  const c = stars.getContext("2d"),
    random = rand(329);
  const glow = (x, y, r, color) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  };
  glow(
    cx - R * 0.57,
    cy - R * 0.4,
    2.65 * R,
    ["#68442e72", "#14577588", "#84262c77"][world],
  );
  glow(w * 0.13, h * 0.84, w * 0.7, "#18294b55");
  for (let i = 0; i < 260; i++) {
    const x = random() * w,
      y = h * (0.96 - (0.88 * x) / w + (random() + random() - 1) * 0.45);
    glow(x, y, (0.01 + 0.14 * random()) * w, i % 2 ? "#727aa00c" : "#9578620b");
  }
  for (let i = 0; i < (w * h) / 475; i++) {
    let x = random() * w,
      y = random() * h,
      t = random() ** 5;
    c.fillStyle = "rgba(229,237,255," + (0.17 + 0.75 * t) + ")";
    c.beginPath();
    c.arc(x, y, 0.26 + 0.82 * t, 0, 7);
    c.fill();
    if (t > 0.96) glow(x, y, 7, "#cde4ff57");
  }
}
function resize() {
  w = innerWidth;
  h = innerHeight;
  const mobile =
    matchMedia("(max-width:760px),(max-aspect-ratio:1/1)").matches &&
    !(h <= 620 && w > h);
  cx = w * (mobile ? 0.5 : 0.698);
  cy = h * (mobile ? 0.304 : 0.486);
  R = mobile
    ? Math.min(w * (world ? 0.3 : 0.284), h * 0.158)
    : Math.min(w * (world ? 0.18 : 0.177), h * 0.311);
  for (const el of [stars, tracks]) {
    const scale = Math.min(devicePixelRatio, 2);
    el.width = w * scale;
    el.height = h * scale;
    el.getContext("2d").scale(scale, scale);
  }
  ctx = tracks.getContext("2d");
  Object.assign(planet.style, {
    left: cx + "px",
    top: cy + "px",
    width: (R * 2200) / 443 + "px",
  });
  sky();
  draw();
}
function title(id) {
  if (id.startsWith("probe"))
    return ["Voyager", "Horizon", "Pioneer"][+id.at(-1)] + " 0" + (world + 1);
  const n = parseInt(id.slice(0, 6), 16);
  return (
    [
      "Echo",
      "Lyra",
      "Luna",
      "Vega",
      "Nova",
      "Sol",
      "Halo",
      "Juno",
      "Cosmo",
      "Atlas",
    ][n % 10] +
    "–" +
    id.slice(6, 10).toUpperCase()
  );
}
function populate() {
  const local = [0, 1, 2].map((i) => ({
    id: "probe" + i,
    color: [1, 0, 2][i],
  }));
  $("#signals").replaceChildren();
  items = [...local, ...records].map((s, i) => {
    const b = document.createElement("button");
    b.className = "signal" + (s.id === saved(world) ? " mine" : "");
    b.style.setProperty("--tint", colors[s.color]);
    b.ariaLabel = b.title = title(s.id);
    b.onclick = () => details(s);
    $("#signals").append(b);
    const rng = rand(i < 3 ? i * 321 : parseInt(s.id.slice(0, 8), 16));
    return {
      ...s,
      b,
      r: [1.39, 1.56, 1.24][i] || 1.14 + 0.46 * rng(),
      angle: [-0.59, 0.31, 0.85][i] ?? rng() * 2 - 1,
      phase: rng() * 6.28,
    };
  });
  $("#count").textContent = items.length + " in orbit";
  $("#launch").lastChild.textContent = items.some((s) => s.id === saved(world))
    ? "Find my satellite"
    : "Launch a satellite";
  draw();
}
function coords(s, t) {
  const a = s.angle,
    x = R * s.r * Math.cos(t),
    y = R * 1.08 * Math.sin(t);
  return [
    cx + x * Math.cos(a) - y * Math.sin(a),
    cy + x * Math.sin(a) + y * Math.cos(a),
  ];
}
function draw() {
  if (!ctx) return;
  ctx.clearRect(0, 0, w, h);
  for (const [i, s] of items.entries()) {
    const t = (time * 0.115) / Math.pow(s.r, 1.5) + s.phase;
    let [x, y] = coords(s, t);
    const hot = s.id === focus || s.b.matches(":hover,:focus-visible");
    if (i < 3 || hot || s.id === saved(world)) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, R * s.r, R * 1.08, s.angle, 0, Math.PI * 2);
      ctx.strokeStyle = hot ? colors[s.color] + "aa" : "#d9e0ff24";
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }
    ctx.beginPath();
    for (let j = 0; j < 18; j++) ctx.lineTo(...coords(s, t - j * 0.009));
    ctx.strokeStyle = colors[s.color] + "88";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    if (flight?.id === s.id) {
      const p = Math.min(1, (performance.now() - flight.start) / 1650),
        q = 1 - (1 - p) ** 3;

      x = flight.x + (x - flight.x) * q;
      y = flight.y + (y - flight.y) * q - 4 * q * (1 - q) * R;
      ctx.beginPath();
      ctx.moveTo(flight.x, flight.y);
      ctx.quadraticCurveTo(
        (x + flight.x) / 2,
        (y + flight.y) / 2 - 2 * R * q * q,
        x,
        y,
      );
      ctx.strokeStyle = colors[s.color];
      ctx.globalAlpha = 1 - p;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (p >= 1) flight = null;
    }
    if (hot) {
      ctx.beginPath();
      ctx.arc(x, y, 14 + 2 * Math.sin(time * 3), 0, 7);
      ctx.strokeStyle = colors[s.color];
      ctx.stroke();
    }
    s.b.style.transform = "translate(" + x + "px," + y + "px)";
  }
}
function frame(t) {
  if (t - last > 32) {
    if (!paused && !dialog.open) time += Math.min(0.1, (t - last) / 1000);
    if ((!paused && !dialog.open) || flight) draw();
    last = t;
  }
  requestAnimationFrame(frame);
}
function sync() {
  $("#pause").innerHTML = icon(paused ? "M7 4l12 8-12 8z" : "M9 5v14M15 5v14");
  $("#pause").ariaLabel = paused ? "Resume motion" : "Pause motion";
}
$("#pause").onclick = () => {
  paused = !paused;
  sync();
};
reduced.onchange = () => {
  paused = reduced.matches;
  sync();
};
function url(id = "") {
  return location.origin + "/?world=" + world + (id ? "&sat=" + id : "");
}
async function refresh() {
  const i = world;
  try {
    const response = await fetch(
      "/api/orbit?world=" + i + "&ids=" + [saved(i), focus].join(","),
    );
    if (!response.ok) throw Error();
    const next = await response.json();
    if (i !== world) return;
    if (JSON.stringify(next) !== JSON.stringify(records)) {
      records = next;
      populate();
    } else $("#count").textContent = items.length + " in orbit";
  } catch {
    if (i === world) $("#count").textContent = "Offline · View orbit";
  }
}
async function visit(i, id = "") {
  world = (i + 3) % 3;
  focus = id;
  flight = null;
  history.replaceState({}, "", url(id));
  const [name, type, story, tint] = worlds[world];
  document.documentElement.style.setProperty("--accent", tint);
  $("#index").textContent = "0" + (world + 1);
  $("#type").textContent = type;
  $("h1").textContent = name;
  $("#story").textContent = story;
  planet.src = "/" + world + ".webp";
  document
    .querySelectorAll(".pick")
    .forEach((b, j) => (b.ariaPressed = String(j === world)));
  records = [];
  populate();
  resize();
  if (!reduced.matches) {
    planet.animate(
      [
        { opacity: 0, scale: ".94" },
        { opacity: 1, scale: "1" },
      ],
      { duration: 700, easing: "ease-out" },
    );
    $("main").animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500 });
  }
  await refresh();
  if (id && id === focus) {
    const s = items.find((s) => s.id === id);
    if (s) details(s);
    else notify("Satellite unavailable");
  }
}
worlds.forEach(([name], i) => {
  const b = document.createElement("button");
  b.className = "pick";
  b.ariaLabel = b.title = name;
  b.style.setProperty("--thumb", "url(/" + i + ".webp)");
  b.onclick = () => visit(i);
  $("#choices").append(b);
});
$("#prev").onclick = () => visit(world - 1);
$("#next").onclick = () => visit(world + 1);
onkeydown = (e) => {
  if (!dialog.open && ["ArrowRight", "ArrowLeft"].includes(e.key))
    visit(world + (e.key === "ArrowRight" ? 1 : -1));
};
let start;
document.ontouchstart = (e) => (start = e.touches[0]);
document.ontouchend = (e) => {
  if (dialog.open || !start) return;
  const p = e.changedTouches[0],
    dx = p.clientX - start.clientX;
  if (
    Math.abs(dx) > 65 &&
    Math.abs(dx) > 2 * Math.abs(p.clientY - start.clientY)
  )
    visit(world + (dx < 0 ? 1 : -1));
};
function modal(k, title, body) {
  $("#content").innerHTML =
    '<div class="kicker">' +
    k +
    '</div><h2 id="title">' +
    title +
    "</h2>" +
    body;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
$("#close").onclick = () => dialog.close();
dialog.onclick = (e) => {
  if (e.target === dialog && !dialog.matches(":hover")) dialog.close();
};
function notify(msg) {
  $("#notice").textContent = msg;
  setTimeout(() => ($("#notice").textContent = ""), 3600);
}
$("#about").onclick = () =>
  modal(
    "curtis.network",
    "About Orbit",
    "<p>Three imagined worlds share this little patch of sky. Choose a planet, pick a colour and send a light into orbit. Anyone visiting can see it.</p><p>Each world starts with three probes. The newest 48 visitor satellites appear alongside them. Save your link to bring yours back into view at any time.</p><p>Tap a light to identify it. Swipe or use the arrow keys to change worlds.</p>",
  );
$("#fleet").onclick = () => {
  modal(
    worlds[world][0],
    "In orbit",
    items
      .map(
        (s) =>
          '<button class="row"><b ></b>' +
          title(s.id) +
          (s.id === saved(world) ? " · Yours" : "") +
          "</button>",
      )
      .join(""),
  );
  document.querySelectorAll(".row").forEach((b, i) => {
    const s = items[i];
    b.querySelector("b").style.background = colors[s.color];
    b.onclick = () => details(s);
  });
};
function details(s) {
  focus = s.id;
  draw();
  history.replaceState({}, "", url(s.id));
  modal(
    worlds[world][0],
    title(s.id),
    "<p>" +
      names[s.color] +
      " beacon · " +
      (s.launched
        ? "Launched " +
          new Date(s.launched).toLocaleDateString("en-GB", {
            dateStyle: "medium",
          })
        : "Original research probe") +
      '</p><button class="primary" id="share">Copy satellite link</button>',
  );
  $("#share").onclick = async () => {
    try {
      await navigator.clipboard.writeText(url(s.id));
      $("#share").textContent = "Link copied";
    } catch {
      prompt("Copy satellite link", url(s.id));
    }
  };
}
$("#launch").onclick = () => {
  const s = items.find((s) => s.id === saved(world));
  if (s) {
    details(s);
    return;
  }
  modal(
    "Destination · " + worlds[world][0],
    "Your satellite",
    '<p>Choose a beacon colour. Your satellite will be visible to everyone, with a name and link of its own.</p><div class="swatches"></div><button class="primary" id="go">Launch into orbit</button><p role="alert"></p>',
  );
  colors.forEach((color, i) => {
    const b = document.createElement("button");
    b.style.background = color;
    b.ariaLabel = names[i];
    b.ariaPressed = String(selected === i);
    b.onclick = () => {
      selected = i;
      document
        .querySelectorAll(".swatches button")
        .forEach((el, j) => (el.ariaPressed = String(j === selected)));
    };
    $(".swatches").append(b);
  });
  $("#go").onclick = async (e) => {
    const b = e.currentTarget;
    b.disabled = true;
    b.textContent = "Launching…";
    const i = world;
    try {
      const r = await fetch("/api/orbit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ world: i, color: selected }),
      });
      if (!r.ok)
        throw Error(
          r.status === 429
            ? "Busy launch pad. Try again in five seconds."
            : "Launch unavailable. Please try again.",
        );
      const item = await r.json();
      try {
        localStorage.setItem("orbit-" + i, item.id);
      } catch {}
      if (world !== i) return;
      dialog.close();
      focus = item.id;
      history.replaceState({}, "", url(focus));
      records = [item, ...records.filter((s) => s.id !== item.id)];
      const box = $("#launch").getBoundingClientRect();
      if (!paused)
        flight = {
          id: focus,
          x: box.x + box.width / 2,
          y: box.y,
          start: performance.now(),
        };
      populate();
      notify(title(item.id) + " in orbit");
      setTimeout(
        () => {
          if (focus === item.id && !dialog.open) details(item);
        },
        paused ? 300 : 2200,
      );
    } catch (err) {
      b.disabled = false;
      b.textContent = "Launch into orbit";
      if ($("[role=alert]")) $("[role=alert]").textContent = err.message;
    }
  };
};
onresize = resize;
function clock() {
  $("#clock").textContent = new Date().toISOString().slice(11, 19) + " UTC";
}
clock();
setInterval(clock, 1000);
sync();
const params = new URLSearchParams(location.search),
  i = Number(params.get("world")),
  id = params.get("sat") || "";
visit(
  [0, 1, 2].includes(i) ? i : 0,
  /^(probe[0-2]|[0-9a-f]{32})$/.test(id) ? id : "",
);
requestAnimationFrame(frame);
setInterval(() => {
  if (!document.hidden && !dialog.open) refresh();
}, 30000);
