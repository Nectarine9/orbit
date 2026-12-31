export const epoch = Date.parse("2042-03-20T00:00Z"),
  worlds = ["Neris", "Vesta", "Aurelia"],
  names = ["Optical", "Thermal IR", "Radar", "Multispectral"],
  seeds = [7, 20, 33],
  version = "Field 0.3",
  iso = (h) =>
    new Date(epoch + h * 3600000).toISOString().slice(0, 19).replace("T", " "),
  wrap = (x) => ((((x + 180) % 360) + 360) % 360) - 180,
  deg = Math.PI / 180;
export function event(w, h) {
  const t = Math.max(0, Math.min(72, h)),
    k = Math.max(0, Math.min(1, t / 22, (72 - t) / 36)),
    s = k * k * (3 - 2 * k);
  return {
    id: ["N-01 · Sable", "V-01 · Cinder", "A-01 · Belt survey"][w],
    stage:
      w === 2
        ? "Steady"
        : h < 0
          ? "Quiet"
          : h < 6
            ? "Formation"
            : h < 22
              ? "Developing"
              : h < 36
                ? "Mature"
                : h < 72
                  ? w
                    ? "Cooling"
                    : "Weakening"
                  : "Dissipated",
    strength: w === 2 ? 0 : s,
    x: -0.105 + t * 0.005,
    y: 0.062 + 0.0015 * t,
  };
}
export function scene(s, h, mode, view, n) {
  const w = s.world,
    e = event(w, h);
  // Fixed repeat tracks are virtual comparison stations. Free orbit is inclined and rotating.
  let [lon, lat, alt, pitch, roll, fov] = [
    [0, -15, 0.5, 28, -10, 53],
    [0, 6, 0.65, 0, 0, 61],
    [18, -12, 0.54, 25, 20, 56],
    [0, 6, 0.58, 0, 0, 55],
  ][view];
  if (w === 2) {
    lat = 19;
    alt = 1.85;
    pitch = -5;
    fov = 62;
  }
  let spin = (h * 360) / [24, 30, 16][w];
  if (view === 3) {
    alt = s.alt;
    const a = (s.phase + (h * 360) / (2 * Math.pow(1 + alt, 1.5))) * deg,
      inc = s.inc * deg;
    lon = wrap(
      Math.atan2(Math.sin(a) * Math.cos(inc), Math.cos(a)) / deg - spin,
    );
    lat = Math.asin(Math.sin(a) * Math.sin(inc)) / deg;
    roll = 15 * Math.cos(a);
    pitch = 0;
    fov = w === 2 ? 60 : 55;
  }
  const sun = wrap(-26 - spin);
  const off =
    Math.asin(Math.min(1, (1 + alt) * Math.sin(pitch * deg))) / deg - pitch;
  return {
    id: crypto.randomUUID(),
    sat: s.id,
    world: w,
    h,
    mode,
    view,
    n,
    e,
    lon,
    lat,
    alt,
    pitch,
    roll,
    fov,
    sun,
    target: [lat + off, lon],
    version,
    seed: seeds[w],
    q: 86,
    args: [
      w,
      mode,
      n,
      h,
      lon,
      lat,
      alt,
      pitch,
      roll,
      fov,
      e.strength,
      e.x,
      e.y,
      sun,
    ],
  };
}
