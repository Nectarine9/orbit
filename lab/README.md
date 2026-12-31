# Orbit Imaging Lab

Isolated experiment at [lab.orbit.curtis.network](https://lab.orbit.curtis.network/). All changes live under lab/ on prototype/imaging-lab. The root build still belongs to the production project. **Do not run the root deployment workflow for this lab.** No production service bindings, server database, queue, cron or bucket.

## Observe a storm

Lyra–07 starts over Neris at the peak of Sable. Keep the Horizon perspective and Optical instrument. Select Before, capture, open the frame and pin it. Repeat at Peak and After. Compare → Slider reveals the same shelf across all three epochs by changing the A/B selectors. Pins are in memory, capped at four, and disappear on reload. Try Thermal IR at Peak. Launch a second Neris satellite with Radar and Multispectral to compare cloud tops with the surface at the same time. Select Free orbit for a changing camera. Matching geometry means the same camera parameters on the same world. There is no image registration or geographic reprojection.

| 19 March 2042 UTC · Before | 21 March · Mature | 23 March · Dissipated |
|---|---|---|
| ![Before](examples/before.webp) | ![Mature](examples/mature.webp) | ![After](examples/after.webp) |

| Thermal IR | Radar proxy | Multispectral |
|---|---|---|
| ![Thermal](examples/thermal.webp) | ![Radar](examples/radar.webp) | ![False colour](examples/spectral.webp) |

[Vesta eruption](examples/vesta.webp) · [Aurelia ring plane](examples/aurelia.webp). Examples are native renders at 768², WebP quality 86. The app generates frames on demand without requesting these examples.

## Architecture and limitations

- scene.cpp adapts the hash, rotated fractal noise, light and ring ideas in Orbit's worlds.cpp. The same C++ source builds as native code or freestanding WebAssembly with SIMD enabled. No GPU. The compiler may vectorize operations. No speedup from SIMD alone is claimed. The browser worker uses Math.sin/cos imports and an OffscreenCanvas WebP encoder. Native uses libwebp. Floating point and encoders can differ across builds.
- The camera casts perspective rays into the sphere in the rotating body frame. Three comparison stations intentionally hold geometry fixed. The generated trajectory uses a random initial phase, inclination and altitude saved at launch, circular motion with period proportional to radius to the 3/2 power, and a world-specific spin. Aurelia's free orbit is outside its ring annulus. The centre coordinates refer to the sphere, even if rings occlude it. The clock is shared in this tab, resets on reload to the 24-hour demonstration and never contacts production. Reset selects 20 March 2042 00:00 UTC. The start time is paused.
- Surface data is a reusable mathematical field sampled for each ray. World indices choose the fixed coordinate offsets and noise seed family (7, 20, 33). No persistent mesh or tile cache. Oblique projections of 3D points into 2D noise are seam-free but can repeat on remote hemispheres. Time drives sunlight, circulation and event envelopes. Sable moves across the ocean tangent coordinates over 72 h, including a ramp to hour 22 and decline after hour 36. Cinder uses the same envelope on fixed fissures with ash and declining heat. Its plume is stylized. The selected stage describes the global event even if the camera misses it.
- These are qualitative synthetic images. Temperature uses a lagged illumination term, materials, lava and cloud response. Radar uses a local slope, incidence and shadow proxy with speckle, without coherent synthesis or full terrain occlusion. Aurelia substitutes band texture and ring density. Multispectral colour uses material-specific approximations, not calibrated band radiances. No scientific measurements should be inferred.
- app.js stores up to ten satellites in this browser's IndexedDB. Each successful frame is encoded before a serialized read-modify-write transaction rotates the relevant two slots and increments the count. Publication order determines retention, including when rewinding time. A failed transaction leaves the previous record intact. No uploads, cross-device sync or recovery from browser storage eviction. Download anything worth keeping. Logout clears the network session, not local data or already open views. Use a trusted profile.
- One background renderer per tab, one pending capture and coalesced preview refresh. A six-hour simulation trigger alternates payloads on the active satellite. Time jumps coalesce missed exposures, and browser throttling can delay them. No background work after closing the tab. Multiple tabs have independent clocks. This is a visualization prototype.
- gateway.mjs gates every asset before serving it, checks the exact custom host and same-origin POSTs, and signs an eight-hour Secure, HttpOnly, SameSite=Strict host cookie with HMAC-SHA256. A Cloudflare rate limit binding allows six login attempts per minute per connecting IP per location. No endpoint for reading stored images. The password is a high-entropy Worker secret. Rotate LAB_PASSWORD to invalidate existing cookies. Do not commit credentials. Logout expires the local cookie. There is no central session revocation list.

## Build and check

From this directory use Node 24, Chromium, Playwright, Linux g++, libwebp.so.7, and Zig's bundled Clang/wasm-ld. The development machine used @oven/zig-linux-x64 0.12.0-dev.1286 and Playwright 1.66.1. Use a separate local dependency installation or the project Playwright installation. Set CHROME to an alternate Chromium binary if needed.

    npm install --prefix /tmp/orbit-tools @oven/zig-linux-x64@0.12.0-dev.1286 playwright@1.66.1
    ln -s /tmp/orbit-tools/node_modules node_modules
    ZIG=/tmp/orbit-tools/node_modules/@oven/zig-linux-x64/zig sh build.sh
    node test.mjs
    node bench.mjs

The test intercepts requests in Chromium and runs the built Worker module locally with a disposable test secret and simulated rate limit binding. No production access. Benchmarks overwrite bench.csv and write example WebPs under ignored dist/. Native arguments follow the fourteen render parameters in scene.cpp plus an output filename. pack.mjs embeds the gated lab assets into dist/worker.mjs. The deployed module is a standalone Worker with compatibility date 2026-05-01. Deploy only to curtis-orbit-lab with the existing secret preserved, LIMIT of type ratelimit (namespace 8571042, limit 6, period 60), workers.dev and previews disabled, and the exact lab custom domain. There is no automatic deployment on this branch.

## Measured performance

[Raw samples](bench.csv) · Three runs per size, same mature Neris optical horizon, quality 86, AMD EPYC 9V74, Chromium 156, Linux cloud workspace. Medians per column. Native CPU milliseconds from clock(), browser elapsed milliseconds from performance.now(). WebP time in the browser includes pixel transfer to canvas. Worker initialization, message delivery, gallery transaction and disk I/O excluded. The two clocks measure different things. Treat this small run as a sizing test, not a portable speed ranking.

| Size | Native render / encode ms | Browser Wasm render / encode ms | Native / browser bytes |
|---|---:|---:|---:|
| 512² | 321 / 61 | 431 / 87 | 50,168 / 50,620 |
| 1024² | 999 / 266 | 830 / 135 | 136,582 / 136,636 |
| 1536² | 2,876 / 490 | 2,840 / 634 | 240,516 / 240,586 |

Linux child-process peak RSS readings were 19,936–20,696 KiB and may reflect the spawning process's initial footprint. Wasm linear memory was 9,568,256 bytes. Browser process peak and thread CPU were unavailable. A repeated native 768² peak frame matched byte-for-byte. 512² suits fast framing, 1024² preserves cloud filaments near the 150 KB planning target, and 1536² costs substantially more for finer grain. Radar noise can compress quite differently. The initial 500 ms target for a 1024² render was missed.

**Production direction.** Benchmark per instrument on actual hosting hardware. Cache unlit material tiles, profile the noise stack and measure compiler vectorization. Use server-authoritative UTC, a scheduled due index, leased jobs, private immutable R2 objects and transactional four-slot publication in D1 for visitor-independent photography. The measured CPU times rule out assuming a Free Worker can render these frames in a single invocation. Keep hosted compute a separate budget decision.
