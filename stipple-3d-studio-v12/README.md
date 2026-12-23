# STIPPLE — Dot & Particle 3D Studio

**v1.3 · AI Depth + Rounded Volume Shell** (on top of v1.2.3 Rounded ObsidianCloud Vortex Eye, v1.2.2 Smooth Continuous Gaussian + Domain-Warped Gravity Wells, v1.2.1 Organic Clumping, v1.2 Flow Motion + AI 3D Bridge) — A browser-only studio that turns a 3D model or a single image into a 360° shard / dust / dot / voxel sculpture you can restyle live and export as GLB, PLY or high-res PNG. Upload an image and v1.3 adds **lazy in-browser AI depth (Depth Anything V2)**, **SDF silhouette inflation**, a **rounded back-shell volume** and **smart auto-UX** — an estimated 3D volume, honestly labelled as such.

Opens on **A · Micro Dust** — an obsidian vortex cloud of ~84,000 ultra-fine dust grains that now forms **non-uniform pockets and airy voids** and drifts under **soft domain-warped Gaussian gravity wells** (4 slow wells that breathe in, curl the dust into organic curved ribbons, dissolve to zero and re-spawn elsewhere) inside the form-preserving **Flow Motion** field, with a glowing focal orb and a soft studio backdrop. Every other mode (**SHARD**, SPHERE, CUBE, DISK, POINT) and both other directions (**B · Laboratory Alabaster**, **C · Twilight Signal**) are one click away.

**Live previews:** v1.3 preview → https://tlarbqor548-hue.github.io/verper-demo/stipple-3d-studio-v12/ · v1.1 live demo → https://tlarbqor548-hue.github.io/verper-demo/stipple-3d-studio/

100% local by default. No install, no account, no build step, **zero network requests on load** — open `index.html` and it runs (double-click the file, or serve the folder from any static server). The only times STIPPLE touches the network are ones you start: typing your own Tripo / Meshy API key and pressing **Generate 360° 3D Model**, or uploading an image with **AI depth** enabled (it lazy-loads Depth Anything V2 from jsDelivr / Hugging Face; toggle it off or stay offline and the local fallback is used).

---

## Quick start

1. Unzip `stipple-3d-studio/`.
2. Open `index.html` in Chrome, Edge, Safari or Firefox (WebGL required; a desktop GPU is recommended for the heaviest clouds).
3. The studio opens on **A · Micro Dust** with **Flow Motion ON**. Pick another preset, one of the five built-in procedural samples, or drop in your own file:
   - **3D files** — `.glb`, `.gltf`, `.obj` → sampled on the surface or voxelised into a solid dot grid.
   - **Images** — `.png`, `.jpg`, `.webp` → **two honest modes** in `01 SOURCE`:
     - **Local Relief · AI** (default) — instant offline baseline (luminance + SDF silhouette dome + rounded back shell), then **lazy in-browser AI depth (Depth Anything V2)** refines the relief on the same upload. The result is an **estimated 3D volume** (front depth + rounded back shell), **not** reconstructed unseen details — the UI says so.
     - **AI 3D · 360° (API)** — real Tripo 3D / Meshy reconstruction using your own API key (provider credits apply). See the AI section below.
4. Choose one of the three art directions (A / B / C) or one of the 4 one-click looks in each.
5. Tune **06 · Flow Motion** (speed, amplitude, turbulence, breathing, **gravity wells**, **organic clumping**, cursor field).
6. Export **GLB** (merged particle mesh for Blender / C4D), **PLY** (binary RGB point cloud) or **PNG** (1× / 2× / 3×, optional transparent alpha).

No file you open ever leaves your device unless you personally press *Generate* in the AI 3D tab with your own key — the studio has no server and makes zero background requests.

---

## What's new in v1.3

### 1) Image → 3D: lazy AI depth + SDF silhouette inflation + rounded back shell
- **Depth Anything V2 Small, in-browser** (`depth.js`): ONNX `onnx-community/depth-anything-v2-small`, quantized **q8** (`onnx/model_quantized.onnx`, 27,259,300 bytes) on CPU **WASM (SIMD)** via Transformers.js **3.8.1**. **Zero network on page open** — the library + weights are fetched *only* when an image is uploaded with **AI depth** enabled (default ON). The status box shows `Loading Depth Anything V2 weights · n%` (27 MB download, browser-cached) → `Running AI depth in-browser (WASM · CPU)…` → `AI depth ready · Depth Anything V2 · <ms> · depth <min>–<max>`. If the CDN / WASM / network fails, `FALLBACK` is shown and the offline luminance + dome + back shell stays on screen — `file://` is never blocked.
- **Depth normalization**: predicted depth (larger = closer) is bilinearly resampled to the dot grid, **p2–p98 normalized inside the foreground mask**, then mask-aware Gaussian smoothed (σ 1.15 cells × 2 passes) so there are no stair-step spikes.
- **2D Euclidean distance transform** (Felzenszwalb & Huttenlocher, O(N)) inside the foreground mask → edge distance `de = max(0, d − 0.5)`, `dn = de / max(de)` (0 at the contour → 1 deep inside). **SDF dome** `dome = sqrt(1 − (1 − dn)²)` — vertical tangent at the rim → a rounded, carved edge instead of a flat cliff. Rim falloff `rim = smoothstep(dn / 0.16)`.
- **Height blend** (`engine.js → sampleImage`): `zF = K·depth·(0.68·src·rim + 0.32·dome)`, `K = 0.90`, `depth` = the Relief depth slider (0.10–1.40). `src` = normalized AI depth, or luminance when AI depth is off/offline.
- **Volume Shell (default ON for uploads)**: a rounded back shell `zB = −K·depth·0.58·dome^1.15` on the same xy grid, inset 1 cell from the contour, meeting the front at the rim (front+back = one closed volume). z is shifted by `−K·depth·(1 − 0.58)/2` so the volume is centred on z = 0. Back dots are darker & cooler (×0.34 / 0.38 / 0.46, weight ×0.30).
- **Normal-based lambert tone**: front normals from ±2-cell height differences; key light `(-0.30, 0.42, 0.86)` (upper-left-front) → `tone = 0.26 + 1.80·max(0, N·L)^1.45`. Image clouds skip the obsidian silver lift, the 2D studio gradient and the halo grains so the depth shading survives.
- **Foreground mask**: border-connected colour key (flood fill from the image border — interior dark shadows stay in the subject) + alpha. Cutout thresholds unchanged (black luma < 0.10 · white luma > 0.88 & saturation < 0.16).
- **Honest UI note**: `AI depth + rounded back shell (estimated 3D volume, not reconstructed unseen details).`

### 2) Smart auto-UX on image upload
- **Border tone → cutout**: outer 2 % ring mean luma/saturation → dark `< 0.22` ⇒ **Black BG**, light `> 0.78` & saturation `< 0.14` ⇒ **White BG**, transparent border ⇒ **Off** (label `AUTO · BLACK / WHITE / OFF`).
- **Focal orb OFF** (glowing orbs never cover the subject).
- **POINT** form, Density **100**, Particle size **1.5×**, Drift 0, Scatter 0, Colour **Original**, Relief depth 0.80, **Volume Shell ON**, **AI depth ON**, Flow ON with a calmer amplitude 0.14 / gravity wells 0.38 so the form stays readable.
- **Finer image grid**: 56 → 300 cols on the long side at density 100 (225 × 300 for the 3:4 marble bust = 29,295 front + 29,295 back = **58,590 dots**).
- ObsidianCloud (**84,515** dots on default A/Micro Dust), v1.2.2 gravity wells, v1.2.3 vortex eye and every sample/preset are untouched.

### 3) UI
- Image tab **`Local Relief · AI`**; new `DEPTH & VOLUME` block: `AI depth · Depth Anything V2` toggle + status/progress box, `Volume shell · rounded back` toggle, honest note.
- Readout: `RELIEF · AI DEPTH + VOL` (or `RELIEF · LUMA + VOL`).
- Version → **V1.3** (title, badge, headers, PLY header).

---

## What's new in v1.2.3

### 1) `ObsidianCloud` — smooth ellipsoidal vortex eye (no more angular dark cutout)
- **Cause of the v1.2.2 polygonal hollow** (`samples.js → buildCloud`): the old form was a displaced `TorusGeometry(0.70, 0.31, 44, 150)` (through-hole inner limb radius R − tube = **0.39**) whose fbm skin noise (`displace(ring, 1.05, 0.18)`) and lobed radial scaling jagged the inner limb (hole radius swung ≈ 0.25–0.55), then **four intersecting lobe spheres** were merged in — the big upper-left lobe (`r 0.40` at `(-0.40, 0.34)`) reached to ≈ **0.08** from the axis and its four diagonal intersections notched the hole into an angular polygon. Surface sampling also stopped dead at the rim → hard cliff.
- **Fix — one continuous manifold ring tube**: the inner limb now sits exactly on a smooth low-frequency ellipse `a(u)` (`AX 0.47 · AY 0.41`, + 2–3 % smooth low-frequency wobble), the tube centre radius is `cr = a + tube` so any thickness bulge only grows **outward**, and the fbm skin displacement is multiplied by `smoothstep(0.32, 1.25, |v − π|)` — **0 at the inner limb** (clean round edge) and full on the outer skin (same ragged obsidian look).
- **Old lobes folded into the tube**: the four lobe spheres are replaced by smooth angular gaussian thickness bulges (`bulge(u)`: upper-left 0.34 · lower-right 0.26 · upper-right 0.11 · lower-left 0.20) plus one small detached satellite sphere far outside the eye — nothing can intersect the hollow any more.
- **Soft feathered vortex veil**: three tapered spiral ribbons (`ARMS 3`, turn 1.02, `w0` 0.150/0.125/0.115, width `∝ (1−t)^1.35`, radius → 0.04, `z` receding to −0.34) curl in from the inner limb and fade to a hairline toward the centre — the hollow thins out gradually under Drift instead of ending in a cliff.
- Particle count is unchanged (**84,515** on default A/Micro Dust), silhouette scale stays ≈ v1.2.2 (outer radius ≈ 0.96–1.16), and **v1.2.2's smooth continuous Gaussian + domain-warped gravity wells are untouched** (engine.js shader identical). Version badge / title / PLY header → **V1.2.3**.

---

## What's new in v1.2.2

### 1) Domain-warped coordinate — wells are organic ribbons, never circles
- `stippleWarp(p, t)` (new in `STIPPLE_FLOW_GLSL`) warps the sample coordinate with a slow, low-frequency 3D trig swirl **before** the wells and curl drift are evaluated. A circular Gaussian field in warped space lands on a **curved, asymmetric, organic ribbon** in the real cloud, and the warp itself relaxes at 0.12–0.22 rad/s so the ribbons bend slowly over time.

### 2) Pure continuous Gaussian influence — zero hard edges
- **Removed** the radius cutoff (`if (dist > R * 1.30) continue;`), the inner donut ring (`r0 = R * 0.22`), and the hard tether clamp (`if (dl > dmax) disp *= dmax / dl;`).
- Each well is now a **smooth Gaussian** `g = exp(-r² / 2σ²)` (σ = 0.54–0.82 world units, generous and asymptotic to infinity) driving two C∞ terms:
  - **Soft dipole pull / push:** `d · g` — displacement is 0 at the centre (no singularity), peaks gently at `r = σ` (≈ 0.35 world units at default wellAmt 0.78), and decays asymptotically — no zero-crossing ring, no boundary kink.
  - **Gentle tangential vortex:** `cross(axis, d)/√(r²+0.02) · g·σ` — smoothly vanishes at the centre and at infinity, so dust curls around a well without any ring crease.
- **Smooth `tanh` saturation:** `disp *= dmax · tanh(|disp|/dmax) / |disp|` with `dmax = 0.46 + 0.36·uWellAmt` — a soft asymptotic ceiling instead of an invisible spherical wall; no pile-up shell or fold crease.

### 3) Slow, graceful birth and decay
- Periods lengthened to **9.3 · 11.7 · 14.1 · 16.9 s** (non-commensurate, hashed per cycle). Envelope is a **raised cosine `sin²(π·ph/active)`** over 58–64 % of each cycle (zero slope at both ends) followed by a dormant gap — wells breathe in, peak, dissolve to exactly 0, and re-spawn on a fresh grain anchor without ever popping or snapping.
- Well centres drift along a **curved elliptical orbit** (per-cycle phase/speeds) instead of straight sine offsets.
- Polarity flip: wells 3 and 4 occasionally become soft outward-push wells (~40 % / ~30 % of cycles) that part the dust into a smooth breathing pocket.

### 4) Subtle wake shimmer
- `stippleWake(q)` returns the signed Gaussian wake (`Σ g·fade·polarity·strength`); DUST / POINT grains get a faint size (±12 %) and alpha (±26 %) shimmer tracking it — particles drifting through a pull ribbon catch slightly more light, push wells dim slightly. Motion OFF or Gravity wells 0 → wake exactly 0 → rest shape unchanged.
- Version badge / title → **V1.2.2**. Particle count (84,515 on default A), clumping, sliders, presets, AI 3D bridge and exports are unchanged.

---

## What's new in v1.2.1 (clumping kept; ring/pinch wells superseded by v1.2.2)

### 1) Non-uniform organic clumping — no more TV-static density
- `sampleSurface()` now rejection-samples every surface dot against a **multi-scale 3D noise field** (`organicField()`: large pockets + a mid-scale ridge for filaments + a fine grain octave). Pockets keep every grain; neighbouring areas thin out to `(1 − clump)` → **airy voids next to dense clusters** while the silhouette stays recognisable (blurred-mask IoU 0.90 vs uniform at the default 0.66).
- Works on every surface form (DUST · POINT · SHARD · SPHERE · CUBE · DISK) and every built-in/uploaded model. Voxel grids and image relief stay uniformly faithful by design.
- **Per-grain size / softness variance:** pocket grains are small sharp glints, sparse void grains lean larger and softer, and ~4 % delicate **halo grains** (size ×1.45–2.0) wander further. Points get a per-grain size factor (`aGrain` attribute) and softer alpha; instanced shards/spheres/cubes/disks get a per-instance scale jitter.
- **3D grid density dispersion** (cell 0.12): var/mean **36.9 → 51.1** at clump 0.66 (+38 %; 62.9 at 0.80, 89.5 at 1.00).

### 2) Ephemeral gravity wells — appear, pinch, swirl, dissolve, re-spawn
- `stippleWells()` in `STIPPLE_FLOW_GLSL` drives **4 asynchronous wells** (`uWellA[4]` = centre xyz + radius, `uWellB[4]` = strength, swirl, fade 0–1, polarity ±1). They are updated every frame from JS with **staggered cycle periods of 5.7 s · 7.9 s · 10.3 s · 13.1 s** and hashed per cycle, so the field never repeats visibly.
- Each well's envelope is **fade in → hold/peak → dissolve completely to 0 → dormant gap → re-spawn** on a fresh grain anchor of the current cloud (so a well always lives inside the form) with a slow drift.
- **Attracting wells** pinch the surrounding band toward a small inner ring (`r0 = 0.22 R`, never a single collapsing dot) and add a **tangential swirl** around a per-well axis, so dust curls into dense pockets and filaments. **Soft void wells** (well 3 ~46 % and well 4 ~34 % of cycles) part particles outward to open a breathing pocket of negative space.
- All displacement is a function of each particle's **home** anchor and hard-clamped (`0.46 + 0.36 × wellAmt` world units) — the 3D form never explodes or loses identity (silhouette IoU 0.82–0.97 across a full 4 s well cycle).
- Applies to both `THREE.Points` (DUST / POINT) and `InstancedMesh` (SHARD / SPHERE / CUBE / DISK) through the same injected vertex field.

### 3) Higher per-particle motion randomness
- Heavy-tailed amplitude curve: `ampVar = (mix(0.26, 1.04, h1) + h2⁴ × 1.55) × live(radius)` — calm core grains, livelier mid-field filaments, and a small percentage of delicate drifting halo grains that wander further.
- New per-grain wobble term with per-particle speed and phase (`sin(t·(0.85+h·1.2) + h·41)`, ×3 axes), so grains never move in lock-step.

### 4) UI
- Version badge / title → **V1.2.1**.
- `06 · FLOW MOTION` gains two compact sliders: **Gravity wells** (0–1.00, default A 0.78 · B 0.64 · C 0.72 — uniform only) and **Organic clumping** (0–1.00, default A 0.66 · B 0.52 · C 0.60 — re-samples the cloud, same dot count; 0 = old uniform density). Clumping re-dots the form; the Gravity wells slider is instant.
- Motion **OFF** still zeroes `uFlowAmp` and freezes both clocks → exact rest shape (0.000 pixel diff).

---

## What's new in v1.2

### 1) Flow Motion — silky, luxury organic living motion (DEFAULT ON)
- **GPU curl-field displacement** inside the vertex shader for *every* form: DUST / POINT (`THREE.Points` via `onBeforeCompile`) and SHARD / SPHERE / CUBE / DISK (`InstancedMesh` via `onBeforeCompile` on the PBR/basic materials). 85k+ particles animate on the GPU — no per-frame CPU matrix loops.
- The field is the **analytical curl of a 3-wave harmonic potential** (divergence-free swirl, two octaves) plus a slow **breathing radial ripple**. Every particle orbits its *own home position* with a bounded amplitude, so the silhouette stays crisp and never drifts off screen.
- **Cursor Field** (mouse): a damped, transient soft vortex (**Swirl**) or fluid push (**Repel**) as the pointer glides across the stage; it springs back to form when the cursor leaves. `Off` disables it.
- New **`06 · FLOW MOTION`** panel: **Motion** toggle (ON by default), **Breathing** toggle, **Flow speed**, **Amplitude / Drift**, **Turbulence / Scale**, **Cursor field** (`Off / Repel / Swirl`). Also a **Flow motion** button in the top bar, a **Flow** button in the mobile stage tools, and the **`M`** key.
- **Each art direction tunes its own signature feel:**
  - **A · Obsidian Dust** — ultra-slow suspended dark-matter shimmer & soft breathing ripples (speed 0.28, amp 0.26, turbulence 0.42).
  - **B · Laboratory Alabaster** — whisper-soft carbon-ink paper wave drifting gently like wind over sand (speed 0.30, amp 0.22, turbulence 0.52).
  - **C · Twilight Signal** — silky slow iridescent plasma currents (speed 0.34, amp 0.30, turbulence 0.46).
- **`Space` still toggles Auto-rotate only; `M` / the Flow button toggles Flow Motion** — the two are clearly separate controls. Changing Flow Motion sliders only updates shader uniforms (no geometry rebuild), so dragging stays instant.
- **Exports stay clean:** PNG captures the live frame at the current Flow Motion time (the transient pointer field is frozen to 0 for the snapshot); PLY / GLB capture the clean rest shape (shader flow is not baked).
- If the OS requests *reduced motion* (`prefers-reduced-motion`), Flow Motion and Auto-rotate start **OFF**.

### 2) AI 3D · 360° bridge — honest, bring-your-own API key (Tripo / Meshy)
Inside `01 SOURCE`, an **Image → 3D** switch separates the two modes instead of pretending they are the same:
- **Local 2.5D Relief** — labelled as offline luminance-depth relief (not a 360° volume).
- **AI 3D · 360° (API)** — real volume reconstruction, using **your own key**:
  - Provider selector **`Tripo 3D (v3/v2)`** | **`Meshy (v2/v1)`**, plus an API-version toggle (current vs legacy).
  - **Password-masked API key** field, **`Save key in this browser`** opt-in (off by default — memory only for this tab), **`Clear`** button, and a "Get a key ↗" link to the provider's key page.
  - **Optional Local proxy URL** field + bundled zero-dependency proxy (`tools/cors-proxy.py`, `tools/cors-proxy.mjs`).
  - **`Generate 360° 3D Model`** button → live staged progress (upload → task → poll → download → build). Press again while running to **cancel**.
  - On success the returned **.glb** is parsed straight into STIPPLE's living dot/shard engine (you can then restyle it, apply Flow Motion, export GLB / PLY / PNG).
  - Failures are explained inline: missing image / missing key / CORS / proxy unreachable / 401 bad key / 402 out of credits / task failed / download blocked.

**Documented REST flows implemented (verified against the Dec-2026 docs):**

| Provider | Version | Create | Poll | Result URL |
|---|---|---|---|---|
| Tripo 3D | **v3** (current) | `POST https://openapi.tripo3d.ai/v3/files` (multipart `file` → `file_token`) → `POST /v3/generation/image-to-model` `{ input, model: "v3.5-20261108", texture:false, pbr:false }` | `GET /v3/tasks/{task_id}` | `output.model_url` |
| Tripo 3D | **v2** (legacy) | `POST https://api.tripo3d.ai/v2/openapi/upload` (multipart → `image_token`) → `POST /v2/openapi/task` `{ type:"image_to_model", file:{ type:"png", file_token } }` | `GET /v2/openapi/task/{task_id}` | `output.pbr_model` / `model` |
| Meshy | **v2** (current) | `POST https://api.meshy.ai/openapi/v2/image-to-3d` `{ image_url: dataURI, should_texture:false, target_formats:["glb"] }` | `GET /openapi/v2/tasks/{id}` | `output.model_urls.glb` |
| Meshy | **v1** (legacy) | `POST https://api.meshy.ai/openapi/v1/image-to-3d` `{ image_url: dataURI, should_texture:false }` | `GET /openapi/v1/image-to-3d/{id}` | `model_urls.glb` |

All requests use `Authorization: Bearer <your key>`. The dropped image is normalised in-browser to a ≤1280 px PNG before upload. STIPPLE samples geometry only (textures are ignored by design), so the requests ask for an **untextured** mesh — cheaper and faster on your provider credits.

**The honest CORS reality (documented by both vendors):**
- **Tripo API does NOT support browser CORS calls** (Tripo help centre: it recommends a backend proxy; result CDN files also omit CORS headers). **Meshy also blocks CORS** (Meshy help centre: JS clients get 403). So a *direct* browser call from `file://` or a static host will normally fail with a network/CORS error — STIPPLE catches this and says exactly that instead of failing silently.
- **Option A — bundled local proxy (works for real):**
  ```
  python3 tools/cors-proxy.py            # http://localhost:8787  (Python 3, stdlib only)
  node tools/cors-proxy.mjs              # or Node 18+ (zero deps)
  ```
  Then paste **`http://localhost:8787`** into **Local proxy URL**. The proxy forwards only `/?url=<https target>` requests (method, `Authorization`, `Content-Type`, body), adds CORS headers, exposes `Retry-After` / `Location`, follows redirects and never logs keys. It binds to `127.0.0.1` only. Only use a proxy you trust — your key passes through it.
- **Option B — no proxy at all:** generate on Tripo / Meshy's own site, download the `.glb`, and **drop it onto STIPPLE** — it loads instantly like any 3D file.

**QA / demo mock path (zero network, no key):** open `index.html?mock=ai3d` (or set `window.__STIPPLE_AI3D_MOCK__ = true` before load). The panel is clearly labelled **`MOCK · NO API CALL`**, plays the staged progress and loads a tiny embedded 80-triangle GLB through the same parser — useful for demos and automated tests. Nothing is simulated without that flag.

---

## What's inside

```
stipple-3d-studio/
├─ index.html               studio markup · classic <script> tags (works from file://)
├─ styles.css               three art directions · 1px hairline UI system · responsive
├─ app.js                   state, presets, UI wiring, file input, export, Flow Motion + image-mode controls
├─ engine.js                sampling (surface · organic clumping · voxel · image relief), instanced shards/dots/dust,
│                           PBR materials, procedural PMREM IBL, drift dispersion, studio backdrop,
│                           focal orb, bloom, export, and the v1.2/v1.2.1/v1.2.2 GPU Flow Motion field + domain-warped Gaussian gravity wells
├─ ai3d.js                  v1.2 AI 3D · 360° bridge — Tripo v3/v2 + Meshy v2/v1 REST flows, BYO key,
│                           opt-in localStorage, proxy routing, error mapping, labelled mock path
├─ depth.js                 v1.3 lazy in-browser AI depth — Depth Anything V2 Small (ONNX q8 / WASM,
│                           Transformers.js from jsDelivr), progress + diagnostics, nothing on page load
├─ samples.js               5 procedural sample models (no external assets)
├─ tools/
│  ├─ cors-proxy.py         tiny local CORS proxy (Python 3, stdlib only)
│  └─ cors-proxy.mjs        same, Node 18+ (zero deps)
├─ assets/
│  ├─ fonts.css             @font-face (self-hosted latin variable woff2)
│  └─ fonts/                Familjen Grotesk · Fraunces · Geist Mono (SIL OFL,
│                           see FONT-LICENSES.txt)
├─ vendor/                  local Three.js r128 bundle (see list below)
├─ examples/
│  └─ sample-emblem.png     original transparent emblem for trying the image relief / AI 3D flow
├─ README.md
└─ LICENSE.txt
```

**Vendored locally (no CDN):** `three.min.js` (r128), `OrbitControls`, `EffectComposer`, `RenderPass`, `ShaderPass`, `MaskPass`, `Pass`, `UnrealBloomPass`, `CopyShader`, `LuminosityHighPassShader`, `GammaCorrectionShader`, `GLTFLoader`, `OBJLoader`, `GLTFExporter`, `PLYExporter`.

STIPPLE's point-cloud PLY output is written by its own compact binary writer inside `engine.js`; Three.js's stock `PLYExporter.js` is bundled for reference / mesh use.

---

## The studio at a glance

| # | Panel | What it does |
|---|-------|--------------|
| 01 | **Source** | 5 built-in samples, or drop/browse `.glb .gltf .obj .png .jpg .webp`. **Image → 3D** tabs: **Local 2.5D Relief** (Relief depth 0.10–1.40, Cutout Off / White BG / Black BG) or **AI 3D · 360° (API)** (Tripo / Meshy, BYO key, optional local proxy, Generate + progress). |
| 02 | **Presets** | 4 curated one-click looks per art direction (12 total). |
| 03 | **Form** | Particle form: **Sphere · Cube · Disk · Point · Shard · Dust**. Sampling: **Surface / Relief ↔ Voxel Grid**. Sliders: **Density** (0–100), **Particle size** (0.10–2.40×), **Drift / Dispersion** (0–1.00), **Scatter** (0–1.00). |
| 04 | **Material** | **Matte · Brushed · Chrome · Glass · Obsidian · Emissive**. Colour mode: **Original · Ramp · Solid** + 9 palettes (Obsidian, Phosphor, Amber, Electric, Carbon, Cyanotype, Twilight, Ember, Botanic). |
| 05 | **Light & Stage** | Light rig presets **Studio · Rim · Soft · Night** + Key / Rim / Ambient multipliers. Background colour picker + **Transparent**. **Studio backdrop** and **Focal orb** toggles. **Bloom** toggle with Strength / Threshold / Radius. |
| 06 | **Flow Motion** | **Motion** (ON by default) · **Breathing** · **Flow speed** · **Amplitude / Drift** · **Turbulence / Scale** · **Gravity wells** (0–1.00) · **Organic clumping** (0–1.00) · **Cursor field** (`Off / Repel / Swirl`). |
| 07 | **Export** | **GLB**, **PLY**, **PNG** (1× / 2× / 3×, follows the Transparent toggle) + inline GLB cap readout. |

View: drag to orbit · scroll / pinch to zoom · double-click to reset.
Keyboard: `R` reset view · `Space` toggle auto-rotate · `M` toggle Flow Motion · `1` `2` `3` switch art direction · `Esc` close export menu.

### Three art directions

- **A · Obsidian Dust (default)** — deep studio black `#070709` with a soft radial cyclorama + floor sheen, silver hairline HUD, **Obsidian Cloud** sample as **DUST** micro powder (84k grains at default density 92, size 0.55×, drift 0.42, **OBSIDIAN** material, focal orb on, restrained bloom). Presets: **Micro Dust** (default) · **Obsidian Shards** · Shatter Monolith · Obsidian Knot.
- **B · Laboratory Alabaster** — warm paper `#F3F1EC`, fine carbon-ink **DUST** stipple, a drafting grid behind the stage, serif display type (Fraunces) over Swiss mono specs. Dieter Rams / Swiss lab mood. Presets: Paper Ribbon (59k) · Drafting Monolith · Carbon Knot · Ink Core.
- **C · Twilight Signal** — midnight indigo `#080D18`, luminous cyan → violet → pink micro-dust cloud with additive glow and controlled bloom. Presets: Signal Core · Ion Ribbon · Violet Monolith · Cyan Knot.

Each direction is a full curated state (background, palette, material, light, bloom, sample, backdrop, focal, Flow Motion tuning) and keeps your uploaded model if you have one. Switching direction restyles the upload rather than replacing it.

---

## Flow Motion — how it works

- **Vertex field** (`STIPPLE_FLOW_GLSL` in `engine.js`): `stippleCurl(q, t)` is the analytical curl of a 3-wave vector potential (`A·sin(k·q + ωt)` per axis, two octaves, counter-drifting), so the displacement is incompressible swirl with zero look-up tables. A radial **breathing** term adds `sin(t·0.82 + k·home + h·0.9)` ripple. Since v1.2.1 the per-particle hash uses a **heavy-tailed** amplitude `(mix(0.26, 1.04, h1) + h2⁴·1.55) × live(radius)` plus a small 3-axis per-grain wobble — calm core, lively mid-field, a few far-wandering halo grains.
- **Gravity wells (v1.2.2):** `stippleWells(q)` loops over 4 uniform wells (`uWellA[4]` = centre xyz + **sigma**, `uWellB[4]` = strength, swirl, fade 0–1, polarity ±1; master `uWellAmt`), evaluated at the **domain-warped** coordinate `q = stippleWarp(home, uFlowTime)`. JS `_updateWells()` computes each well's cycle phase from `_wellTime` (real seconds at the default flow speed, scaled by the speed slider) with periods **9.3 / 11.7 / 14.1 / 16.9 s**, raised-cosine `sin²` envelope over 58–64 % of the cycle then a dormant zero gap. A well picks its centre from a hashed current-cloud grain each cycle and drifts along a slow curved elliptical orbit. Field per well: `d·g·strength·polarity·0.86` (soft dipole, 0 at centre) + `cross(axis, d)/√(r²+0.02) · g·swirl·σ·0.68` (gentle vortex), with `g = exp(-r²/2σ²)` — no cutoff, no inner ring; everything × `fade × uWellAmt × mix(0.55, 1.30, h1)`. The whole field is saturated smoothly with `dmax·tanh(dl/dmax)/dl`.
- **Anchored:** displacement is always evaluated at the particle's *home* (its scattered/drifted rest position) and added on top — nothing integrates over time, so particles ripple around the form and the silhouette stays locked.
- **Points** (DUST / POINT): injected at `#include <begin_vertex>` → `transformed += stippleFlow(position)`; a per-grain `aGrain` attribute also scales `gl_PointSize` and softens alpha of large halo grains.
- **Instanced** (SHARD / SPHERE / CUBE / DISK): `<project_vertex>` replaced by `mvPosition = instanceMatrix * mvPosition; mvPosition.xyz += stippleFlow(instanceMatrix[3].xyz);` — a rigid per-shard displacement that never warps the crystal shape; instance scale carries the per-grain size jitter.
- **Uniforms** (shared refs across every dot material): `uFlowTime`, `uFlowAmp`, `uFlowFreq`, `uFlowBreath`, `uCursor`, `uCursorStr`, `uCursorMode` (0 off / 1 repel / 2 swirl), `uCursorR` (0.62 world units), `uWellAmt`, `uWellA[4]`, `uWellB[4]`.
- **Slider mapping:** `uFlowAmp = flowAmp × 0.34` (max 0.34 world units on the 2-unit sculpture — bounded); `uFlowFreq = 0.35 + flowFreq × 2.0`; clock advances `dt × flowSpeed × 1.45`; Motion **OFF** sets `uFlowAmp = 0` and freezes the clocks → exact rest shape.
- **Cursor field:** the pointer ray is intersected with the camera-facing plane through the origin; position and strength are exponential-damped in `_loop` (≈9/s and ≈7/s), so moving the mouse drags a soft vortex/repulsion and leaving lets the cloud spring back.
- **Performance:** Flow Motion / Gravity wells sliders only change uniforms — `apply()` skips the geometry/colour re-upload unless an upload-relevant key changed (shape, material, palette, size, drift, scatter, **clump**, density, mode, image depth/cutout, direction, bg, transparent). Organic clumping re-samples (≈0.2 s for 84k dots) and the slider is debounced.

---

## AI 3D · 360° — how it works

- **Key handling:** typed keys live in memory only (`StippleAI3D.state.keys`) unless **Save key in this browser** is ticked (then `localStorage["stipple.ai3d.keys.v1"]` per provider). **Clear** wipes memory + storage. Keys are never logged, never put in URLs, and only appear in the `Authorization: Bearer …` header sent to the chosen provider (or your own proxy).
- **Image prep:** any dropped PNG/JPG/WebP is redrawn to a ≤1280 px canvas and encoded as PNG — used as the multipart upload (Tripo) or `data:image/png;base64,…` (Meshy).
- **Polling:** Tripo ~1.1 s for the first 3 polls then ~2.3 s; Meshy ~1.1 s then ~2.4 s; both cap at 8 minutes with the task id in the timeout message. Terminal states: Tripo `success / failed / banned / expired / cancelled`; Meshy `SUCCEEDED / FAILED / CANCELED`.
- **Model download:** the result URL is fetched (through the proxy URL if set) → `ArrayBuffer` → `THREE.GLTFLoader.parse` → the studio's own sampling pipeline (same as a dropped `.glb`). If the CDN blocks the download (CORS), the error shows an **Open the .glb URL ↗** link so you can save it manually and drop it in.
- **Proxy protocol (`tools/cors-proxy.py` / `.mjs`):** `<proxy>/?url=<url-encoded https target>`. Forwards method, `Authorization`, `Content-Type`, `Accept`, body; returns the upstream status/body plus `Access-Control-Allow-Origin: *`, exposes `Retry-After` / `Location`; answers `OPTIONS` preflight; follows redirects; HTTPS-only (use `--allow-local` for `http://127.0.0.1` test upstreams); binds `127.0.0.1:8787` by default; logs one line per request without headers.
- **Mock path:** `?mock=ai3d` or `window.__STIPPLE_AI3D_MOCK__ = true` → labelled `MOCK · NO API CALL`, no key, no network; loads a base64-embedded 80-triangle GLB through the real parser.

---

## How sampling works

- **3D → surface:** triangles are sampled uniformly by area, then **v1.2.1 organic clumping** rejection-samples each candidate against `organicField(x,y,z)` (0 = uniform): acceptance `1 − clump·(1 − smoothstep(d))` — pockets keep every grain, voids thin to `1 − clump`. The loop keeps accepting until the exact requested count is reached (`clump = 0.66` ≈ 1.47× attempts). Live count is log-mapped from Density up to the form ceiling (DUST / POINT 120,000 · SHARD 90,000 · SPHERE 60,000 · CUBE / DISK 48,000). Normals, vertex colours (if the file carries them) and a form weight gradient drive the ramp.
- **Per-grain variance (v1.2.1):** each accepted grain stores its local field value `d`, used for size/softness: `grain = 0.62 + 0.16(1 − d) + 0.42·rand²` and ~4 % halo grains at `1.45–2.0`. Points render `gl_PointSize × grain` with alpha `clamp(1.30 − 0.40·grain, 0.30, 1.0)`; instanced forms scale by `0.66 + 0.52·grain` (shards) or `0.78 + 0.30·grain`.
- **Drift / Dispersion:** each particle carries a seeded 3D-noise + outward-radial displacement vector (with a long tail for far-flung fragments). The slider scales it from 0 to 0.44 world units; the layout is deterministic, so it is stable while dragging.
- **SHARD:** every instance is a flat-faceted triangular-bipyramid shard with seeded random 3D rotation and an elongated aspect ratio (0.72–2.17× length, width/depth variance), rendered with one `InstancedMesh` draw call.
- **DUST:** crisp micro-spark point cloud (hard core + rapid falloff + faint 4-point glint) with per-grain brightness variation; additive on dark stages, normal ink blending on paper.
- **3D → voxel grid:** the surface is rasterised into a grid (12 … 42 cells on the longest axis) using uniform coverage (clumping is a surface-cloud effect), then each Z column is parity-filled to a solid; you get axis-aligned voxels exactly like a massing model.
- **Image → relief (Local 2.5D):** the image is averaged into a dot grid (up to 220 cells on the long edge). Luminance becomes Z depth and a luminance gradient becomes the normal; pixel RGB becomes the source colour. **Voxel Grid** snaps the same image into blocky relief columns. **Cutout** drops near-white or near-black backdrops for logos.
- **Scatter** adds seeded Gaussian jitter (deterministic, so the layout is stable while you drag sliders).

Everything is normalised to a 2-unit bounding box, centred at the origin, **Y-up**.

---

## Lighting & environment

- **Procedural PMREM environment:** each direction builds its reflection environment from an in-memory canvas (dark studio gradient + softboxes for A, bright paper studio for B, indigo studio for C) via `PMREMGenerator`. Zero HDR/texture downloads.
- **OBSIDIAN material:** `MeshPhysicalMaterial` dielectric black glass — low roughness, clearcoat 1.0, high env intensity — so flat shard facets catch crisp white strip-light glints against a near-black body.
- **Studio backdrop:** a clip-space shader quad (radial charcoal glow + floor sheen + vignette + fine dither against banding). Shown only when the toggle is on and the output is opaque.
- **Focal orb:** small emissive core + tiny secondary spark + soft additive halo + a low-intensity point light that kisses nearby shards.

---

## Export reference

| Format | Contents | Notes |
|--------|----------|-------|
| **GLB** | One merged, indexed mesh (`STIPPLE_Dots`) with `POSITION`, `NORMAL`, `COLOR_0` and a PBR material named `STIPPLE_<material>` | **Auto-capped** evenly strided from the full cloud: **18,000 shards** (6-tri crystal), **16,000** dust/point spheres, **7,000** sphere dots, **9,000** disks, **5,000** cube voxels. Includes drift offsets, shard aspect ratios and rotations — **rest shape** (shader flow is not baked). Typical size 2–10 MB. |
| **PLY** | Binary little-endian point cloud: `x y z` float32 + `red green blue` uchar per vertex (15 bytes / point) | Up to **120,000** points. Includes scatter + drift offsets — **rest shape**. Colour is sRGB. Opens in CloudCompare, MeshLab, Blender, QGIS. |
| **PNG** | Current camera view at 1× / 2× / 3× the stage size | Renders full live density **at the current Flow Motion time** (the transient cursor field is zeroed for a clean capture). Opaque includes the studio backdrop (when on) or background colour; tick **Transparent** for RGBA alpha (backdrop and bloom are skipped on transparent PNGs). |

Filenames are derived from the source, e.g. `stipple-cloud-14086dots.glb`, `stipple-cloud-84515pts.ply`, `stipple-cloud-1716x1632.png`, `tripo-360-sample-emblem.glb`.

### File tips
- Prefer **`.glb`** (single binary file). If you use `.gltf`, it must be self-contained (embedded buffers as data URIs) — external `.bin` files are blocked by the browser when running from `file://`.
- Only geometry and vertex colours are sampled; textures and materials in the uploaded model are ignored by design.
- Very large models are strided down to a 360k-triangle sampling proxy so the tab stays responsive.
- `.obj` files load as geometry; UVs / MTL files are ignored.

---

## Tested (v1.3, headless Chromium 160 / SwiftShader · deployed preview URL — Dec 2026)

- **Deployed preview load 1440×900 (`/stipple-3d-studio-v12/`):** HTTP 200 · title `STIPPLE — Dot & Particle 3D Studio · v1.3` · badge `V1.3` · **84,515 dots** · Flow ON · clump 0.66 (124,460 attempts) · wellAmt 0.78 / `uWellAmt` 0.78 · grain + `aGrain` present · `depth.js` loaded with status `idle` (0 bytes of the model requested) · **0 console errors, 0 page errors, 0 failed requests, 0 external network requests** (25 local requests), 0 horizontal overflow. Live `index.html / engine.js / samples.js / app.js / ai3d.js / depth.js / README.md / styles.css` SHA-256 = local kit. v1.1 (`/stipple-3d-studio/`) untouched: HTTP 200, V1.1, 84,515 dots, 0 errors.
- **Depth Anything V2 genuinely ran in headless Chromium (CPU WASM, no GPU):** `onnx-community/depth-anything-v2-small` · dtype **q8** (`onnx/model_quantized.onnx`, **27,259,300 B**) · device `wasm` · Transformers.js **3.8.1** (jsDelivr) + ONNX Runtime WASM (jsDelivr). First upload = 9 external requests; **model load 3,007–3,027 ms** (27.26 MB), **inference 2,704–2,728 ms**, output **360×480** (the 360×480 downsample of the 864×1152 bust), raw depth **min 0.317 / max 5.043**, runs 1, status `ready`, cloud `depthSource: "ai"`, `aiDims: [360, 480]`. The predicted map (v13-img-05) shows the brow, eye sockets, nose bridge, lips, chin and hair curls — larger = closer. Total upload → AI relief: **6.6 s** cold, cached model ≈ 3 s.
- **Smart auto-UX after upload (zero manual tweaks):** border ring luma ≈ 0.0005 → cutout **AUTO · BLACK**; focal orb **OFF**; **POINT**; Density 100; Particle size 1.50×; Drift 0; Scatter 0; Colour Original; Relief depth 0.80; Volume Shell **ON**; AI depth **ON**; Flow ON with amp 0.14 / wells 0.38. Grid **225×300** → **29,295 front + 29,295 back = 58,590 dots**; zRange **−0.569 … +0.558** (1.127 world units deep vs a 1.73-unit-tall bust ≈ 65 %), dMax 65.42 cells.
- **Volume shell / fallbacks:** Volume Shell OFF → 29,295 dots, zRange −0.123 … +0.558 (open front shell). AI depth OFF → 58,590 dots, `depthSource: "luma"`, 0 network (`roMode: RELIEF · LUMA + VOL`). **Strict offline** (all http/https aborted, `file://`): upload → `FALLBACK` in **0.91 s**, 58,590 dots, luma + dome + back shell intact, app fully usable (the only console line is the aborted CDN module, `net::ERR_FAILED`). Transparent PNG emblem → **AUTO · OFF** (52,330 dots); white-BG test disc → **AUTO · WHITE** (35,902 dots).
- **Exports (image cloud, AI + volume):** PLY header `comment STIPPLE v1.3 - Dot & Particle 3D Studio` (58,590 pts, 879,246 B; default cloud 84,515 pts, 1,268,113 B) · PNG 2× 1716×1632 (2.19 MB) · GLB 14,648 dots, 9.84 MB (auto-capped).
- **Motion GIF (26-frame ping-pong, 14 frames × 0.32 s, fixed camera, parked clock, 45° view):** frame-to-frame mean abs diff **3.18** (8.79 % px changed), t0→tlast **5.28** (11.22 %); 520×500, 150 ms/frame, 3.9 s loop, 2.35 MB.
- **Honest comparison vs v1.2.3 on the same marble bust** (`downloads/stipple-3d-previews-v1.2.3/test-img-10-best-side-1440.png` vs `v13-img-03-side80-1440.png`): v1.2.3 at 80° was a thin ~0.5-unit embossed sheet with an empty back; v1.3 is a closed rounded volume ~1.1 units deep at the head/chest, readable from 45°, 80° and 160°. Front: the v1.2.3 hand-tuned best (13,233 dots, phosphor ramp) read as a flat dot portrait; the v1.3 **no-tweak auto** frame (58,590 dots, AI depth, lambert tone) shows real facial structure. Limits: the back is a smooth dome (not reconstructed unseen details — the UI says so), the surface is still a stipple (not photo-crisp), the default auto frame is neutral marble grey rather than vivid, and the luminance fallback is visibly softer.
- **Previews (v1.3):** `downloads/stipple-3d-previews-v1.3/` — `v13-img-01-auto-front-1440.png`, `v13-img-02-angle45-1440.png`, `v13-img-03-side80-1440.png`, `v13-img-04-back160-1440.png`, `v13-img-05-depthmap-debug.png`, `motion-v13-bust.gif`, `v13-img-06-side80-volshell-off-1440.png`, `v13-img-07-front-luma-fallback-1440.png`, `v13-img-08-side80-luma-fallback-1440.png`, `v13-live-obsidiancloud-1440.png`. Package: `downloads/STIPPLE-Dot-Particle-3D-Studio-v1.3.zip`.

---

## Tested (v1.2.3, headless Chromium / SwiftShader — Dec 2026)

- **Deployed preview load 1440×900 (`/stipple-3d-studio-v12/`):** HTTP 200 · title `STIPPLE — Dot & Particle 3D Studio · v1.2.3` · badge `V1.2.3` · **84,515 dots** · Flow ON · clump 0.66 (124,460 sample attempts) · wellAmt 0.78 · grain / `aGrain` present · **0 console errors, 0 page errors, 0 failed requests, 0 external network requests** (24 local requests), 0 horizontal overflow. Live `index.html / engine.js / samples.js / app.js / ai3d.js / README.md / styles.css` SHA-256 = local kit. v1.1 (`/stipple-3d-studio/`) untouched: HTTP 200, V1.1, 84,515 dots, 0 errors.
- **Rounded ObsidianCloud eye (mean-luminance radial profile of the deployed frame, backdrop 42.4):** v1.2.2's hole edge **jumped 51.4 → 56.9 → 62.0 within 20 px** (hard cliff of the angular polygon). v1.2.3 ramps **43.7 (centre) → 44.9 → 46.3 → 47.6 → 49.8 → 51.0 → 52.6 → 53.3 (plateau by r ≈ 100 px)** — a smooth feathered hollow with no step.
- **Motion (26-frame ping-pong GIF, 14 frames × 0.32 s, fixed camera, parked clock):** frame-to-frame mean abs diff **7.78** (17.3 % pixels changed), blurred silhouette IoU 0.97 per step, 0.76–1.0 across the 4.5 s window. **Motion OFF:** 0.000 mean abs diff over 0.8 s → exact rest shape.
- **Wells / clump regression:** `Gravity wells` 0 / 1.00 / 0.78 → `uWellAmt` 0 / 1 / 0.78. `Organic clumping` 0 → 84,515 attempts · 0.66 → 124,460 attempts. PLY export header `comment STIPPLE v1.2.3 - Dot & Particle 3D Studio` (84,515 pts, 1,268,115 bytes). Every shape loads with 0 errors (shard 64,862 · sphere 44,667 · cube 36,377 · disk 36,377 · point/dust 84,515 · voxel 7,835 cells).
- **Image → 2.5D relief honesty test** (clean studio marble bust on black, 864×1160 → engine downsamples to 360×480): as loaded (depth 0.80, cutout OFF, original colours) = 31,930 dots (z −0.32…+0.30) — a dim front-facing relief slab; cutout BLACK BG = 13,233 dots; slider max depth 1.40 → z −0.448…+0.524 while the image plane is 1.5 × 2.0 world units wide. Front view is at best a soft dot portrait; at 45° a tilted card; at 80° a thin ~0.5-unit strip — clearly a thin embossed sheet, **not** a 360° volume. (True 360° needs the AI 3D · 360° Tripo/Meshy route with your own key.)
- **Previews (v1.2.3):** `downloads/stipple-3d-previews-v1.2.3/` — `preview-01-obsidian-rounded-1440.png`, `preview-02-obsidian-rounded-contrast-1440.png`, `motion-01-obsidian-rounded.gif`, plus the image-relief test set (`test-img-01-source.png`, `test-img-02…07*`, `test-img-08…11*` best-case config, `motion-02-img-relief.gif`, `motion-02b-img-relief-best.gif`). Package: `downloads/STIPPLE-Dot-Particle-3D-Studio-v1.2.3.zip`.

---

## Tested (v1.2.2, headless Chromium / SwiftShader — Dec 2026)

- **Default load 1440×900 (deployed preview URL):** 0 console errors, 0 page errors, **0 external network requests** (24 local requests), 0 horizontal overflow. Default state: **84,515 dots** · Flow ON (speed 0.28 · amp 0.26 → `uFlowAmp` 0.0884 · turbulence 0.42 → `uFlowFreq` 1.19 · breathing ON · cursor `swirl`) · **clump 0.66** (124,134 sample attempts) · **wellAmt 0.78** · badge `V1.2.2`.
- **Field math (CPU re-implementation of the GLSL wells, single well σ 0.68 at default wellAmt 0.78):** v1.2.1 radial mapping folded at the inner ring (min d(r+u_r)/dr = **−0.185**, fold span r 0→0.27) and jumped **0.43 world units** across the centre (dir flip inside r0); **v1.2.2 has no fold (min derivative +0.342), max |df/dr| 1.29, radial displacement 0 at centre, asymptotic decay** — no ring, no centre singularity. `stippleWarp` bends the Gaussian footprint into curved ribbons; max |disp| ≈ 0.41 world units at default, smooth `tanh` saturation.
- **Gravity-well timeline (well clock 0–16 s, fixed flow clock, 17 frames):** fade envelopes 0 → 1 → 0 with dormant zeros (e.g. t=16 s all wells 0.00 → 0.02); wells 3 & 4 flip polarity to soft push in ~40 % / ~30 % of cycles. Wells ON vs OFF pixel diff **8.4–8.9** mean abs / **18.8–19.0 %** pixels changed at t=0–12 s (2.2 / 5.4 % at t=16 s when all wells are dormant).
- **4.48 s motion capture (17 frames × 0.28 s, fixed camera, parked clock):** frame-to-frame mean abs diff **8.3** (18.6 % pixels changed); blurred silhouette IoU **0.95–0.98 per 0.28 s step**, vs t=0 min 0.69 / mean 0.83 over the full 4.5 s; 50 of 56 grid cells change per step. GIF: **32-frame ping-pong, 520×500, 140 ms/frame, 4.48 s loop, 5.16 MB**.
- **Motion OFF:** 0.000 mean abs diff between frames 0.8 s apart → exact rest shape (`uFlowAmp = 0`, `uWellAmt = 0`, clocks frozen).
- **Every form animates on the GPU** (fresh page per form, 0 errors, 0 ctx loss): shard 6.7 · sphere 8.8 · cube 16.9 · disk 9.4 · point 10.7 · dust 8.3 (mean abs diff over 0.9 s); all `userData.stippleFlow = true`; points report `stippleGrain = true` + `aGrain` attribute; shader program cache keys bumped to `…-v122`.
- **Controls:** speed 1.20 → state/label/meta/HUD all 1.20 and the flow clock advances under load (0.348 in a 1 s SwiftShader probe, same as v1.2.1) · amp 1.00 → 0.34 / 0.00 → 0 · turbulence 1.00 → 2.35 · breathing toggle 1/0 · cursor off/repel/swirl → 0/1/2 · top-bar **Flow motion** button sets `uFlowAmp` and `uWellAmt` to 0 · **M** restores · **Space** toggles auto-rotate only. All 4 looks of direction A run (dots 55,064–84,515, 0 ctx loss) and all 3 directions load (A 0.66/0.78 · B 0.52/0.64 · C 0.60/0.72). `Gravity wells` slider 0 / 1.00 / 0.78 → `uWellAmt` 0 / 1 / 0.78 (uniform only, no resample). `Organic clumping` 0 → 84,515 attempts/sd 0; 0.66 → 124,134 attempts / density mean 0.619 sd 0.279.
- **Exports (Flow ON):** see retained v1.2.1 export checks — PNG 2× 1716×1632 RGBA, PLY 84,515 pts (header `comment STIPPLE v1.2.2 - Dot & Particle 3D Studio`), GLB 14,086 dots. Export code is untouched by v1.2.2.
- **Visual check (frames inspected):** no circular donut pinch rings, no hard cutoff seams, no left-side wall-clamp wrinkles — the wells read as soft curved bright ribbons that swell and dissolve across the form.
- **Previews (v1.2.2):** `downloads/stipple-3d-previews-v1.2.2/` — `preview-01-v122-dust-1440.png`, `preview-02-v122-contrast-1440.png`, `motion-preview-v122.gif`. Package: `downloads/STIPPLE-Dot-Particle-3D-Studio-v1.2.2.zip`.

### v1.2.1 regression (retained)

- **Default load 1440×900, 390×844 mobile and `file://`:** 0 console errors, 0 page errors, **0 external network requests**, 0 horizontal overflow (also on the open AI 3D tab). Default state: 84,515 dots · Flow ON (speed 0.28 · amp 0.26 → `uFlowAmp` 0.0884 · turbulence 0.42 → `uFlowFreq` 1.19 · breathing ON · cursor `swirl`) · **clump 0.66** (124,134 sample attempts) · **wellAmt 0.78**.
- **Density dispersion (3D grid, cell 0.12, var/mean):** uniform 36.95 → clump 0.40 = 40.65 → **0.66 = 51.12 (+38 %)** → 0.80 = 62.95 → 1.00 = 89.50. Blurred-mask silhouette IoU vs uniform: 0.90 at 0.66, 0.86 at 0.80. `Organic clumping` slider: 0 → 84,515 dots / 84,515 attempts / density sd 0.000; 0.66 → 84,515 dots / 124,134 attempts / density mean 0.619 sd 0.279 (clears active preset).
- **Gravity wells (same flow clock, wells 0 vs 0.78, well clock t = 0…10 s):** mean abs pixel diff 3.6–7.1, 8.8–15.8 % pixels changed → wells visibly re-shape the dust. Timeline check: staggered 5.7 / 7.9 / 10.3 / 13.1 s cycles fade 0 → 1 → 0 with dormant gaps; 2 attract wells always on, 2 mix wells flip to a soft void in ~46 % / ~34 % of their cycles (a void well was active throughout the default capture).
- **4 s motion capture (16 steps × 0.25 s, fixed camera):** frame-to-frame mean abs diff 7.5 (17 % pixels changed); blurred silhouette IoU 0.97 per 0.25 s step and **0.82–1.00 across the whole 4 s cycle**; 53 of 56 grid cells change per step (motion is spread, not a single blip). GIF: 30-frame ping-pong, 520×500, 130 ms/frame, 3.99 s loop, 5.27 MB.
- **Motion OFF:** 0.000 mean abs diff between frames 0.9 s apart → exact rest shape (`uFlowAmp = 0`, `uWellAmt = 0`, clocks frozen).
- **Every form animates on the GPU** (fresh page per form, 0 errors): shard 6.6 · sphere 9.0 · cube 17.0 · disk 9.3 · point 11.0 · dust 8.6 (mean abs diff over 0.9 s); all `userData.stippleFlow = true`; points report `stippleGrain = true` + `aGrain` attribute.
- **Controls:** speed 1.20 · amp 1.00 → 0.34 / 0.00 → 0 · turbulence 1.00 → 2.35 · breathing toggle 1/0 · cursor off/repel/swirl → 0/1/2 · top-bar **Flow motion** button sets `uFlowAmp` and `uWellAmt` to 0 · **M** restores · **Space** toggles auto-rotate only. All 12 presets and 3 directions run (A clump 0.66 / well 0.78 · B 0.52 / 0.64 · C 0.60 / 0.72). `Gravity wells` slider 0 / 1.00 / 0.78 → `uWellAmt` 0 / 1 / 0.78 (uniform only, no resample).
- **Exports (Flow ON):** PNG 2× 1716×1632 RGBA 2.46 MB (also clean with cursor field active) · PLY 84,515 pts 1.27 MB (header `comment STIPPLE v1.2.1 - Dot & Particle 3D Studio`, exact N×15 body) · GLB 14,086 dots 9.47 MB (`glTF` magic, capped from 84,515).
- **AI 3D bridge / mock path:** `?mock=ai3d` → `MOCK · NO API CALL`, staged progress, `mock-360-sample-emblem.glb` (80 tris) loaded → 84,515 dots, 0 external requests, 0 errors. (v1.2 AI bridge regression details retained below.)
- **Previews (v1.2.1):** `downloads/stipple-3d-previews-v1.2.1/` — `preview-01-a-gravity-wells-1440.png`, `preview-02-panel-1440.png`, `preview-03-b-alabaster-1440.png`, `preview-04-mobile-390.png`, `motion-preview-gravity-wells.gif` (30-frame ping-pong, 520×500, 130 ms/frame, 3.99 s loop, 5.27 MB). Package: `downloads/STIPPLE-Dot-Particle-3D-Studio-v1.2.1.zip`.

### v1.2 regression (retained)

- **Flow Motion pixel proof (fixed camera, 0.8 s apart):** dust mean abs diff **9.43** / 20.2% pixels changed; blurred-mask silhouette IoU **0.85–0.87** per 0.8 s step (form preserved). Motion OFF: 0.003 diff (0.0% pixels changed) → exact rest shape. Amplitude 0.8 → 0.272 uniform → 10.3 diff.
- **Every form animates on the GPU** (fresh page per form, 0 errors): dust 9.4 · point 11.3 · shard 5.8 · sphere 9.1 · cube 17.4 · disk 9.2 (mean abs diff over 0.8 s); all report `userData.stippleFlow = true` (points + instanced paths).
- **Cursor field:** pointer at centre → `uCursorStr` 1.0, `uCursor` [0,0,0]; pointer leaves → strength decays to ~3e-7 within 1.5 s. `Off/Repel/Swirl` → uniform mode 0/1/2.
- **Controls:** speed 1.20 → clock +1.77/s; amp 1.00 → 0.34, 0.00 → 0; turbulence 1.00 → 2.35; breathing toggle 1/0; top-bar **Flow motion** button, **M** key and mobile **Flow** button toggle Motion; **Space** toggles Auto-rotate only without touching Flow Motion. All 12 presets and 3 directions run with their own Flow tuning (A 0.28/0.26/0.42 · B 0.30/0.22/0.52 · C 0.34/0.30/0.46).
- **Exports (Flow ON):** PNG 2× 1716×1632 RGBA (1.21 MB, also captured cleanly with the cursor field active) · PLY 84,515 pts (header says `STIPPLE v1.2`, exact N×15 body) · GLB 14,086 dots 9.47 MB (`glTF` magic, capped from 84,515).
- **AI 3D bridge (Playwright network mocks, zero real API calls):**
  - **Tripo v3** — `POST /v3/files` (439,842-byte multipart PNG, filename `stipple-input.png`) → `POST /v3/generation/image-to-model` body `{"input":"file_test_123","model":"v3.5-20261108","texture":false,"pbr":false}` → 3 polls (`queued` → `running 45` → `success`) → `model_url` downloaded → 80-tri model loaded as `tripo-360-sample-emblem.glb`, Readout `3D FILE`, 84,515 dots, progress 100%.
  - **Meshy v2** — body keys `image_url` (data URI PNG) + `should_texture:false` + `target_formats:["glb"]` → 3 polls on `/openapi/v2/tasks/{id}` → `output.model_urls.glb` → loaded as `meshy-360-…glb`.
  - **Tripo v2** — `/v2/openapi/upload` → `/v2/openapi/task` body `{type:"image_to_model", file:{type:"png", file_token}}` → `/v2/openapi/task/{id}` → `output.pbr_model` → loaded.
  - **Meshy v1** — `{result}` create id → `/openapi/v1/image-to-3d/{id}` → `model_urls.glb` → loaded.
  - **Proxy route** — with `http://localhost:8787` set, all 6/6 requests (upload, create, 3 polls, .glb download) went through `?url=<encoded>`; `tools/cors-proxy.py` verified end-to-end against a local upstream (OPTIONS 204, GET/POST JSON, 5,160-byte multipart with Authorization intact, binary GLB + redirect, 401 passthrough, 403 non-https, 400 missing url, 404 bad path, **no key in logs**).
  - **Honest errors** — simulated network fail without proxy → "Blocked by CORS … run python3 tools/cors-proxy.py …"; with proxy set → "Could not reach the proxy at …"; mock 401 → "API key rejected (HTTP 401)…". No-image and no-key clicks are blocked locally without any request.
  - **Persistence** — Save in browser checked → `{"tripo":"tsk_persist_key_123"}` in localStorage, restored (value + checkbox + hint) after reload; Clear wipes memory + storage; default is unchecked and nothing is stored.
  - **Mock path** — `?mock=ai3d` → `MOCK · NO API CALL`, staged progress 5→100%, `mock-360-sample-emblem.glb` loaded via the real GLTF parser, **0 external requests**.
- **Previews:** `downloads/stipple-3d-previews-v1.2/` — `preview-01-a-micro-dust-1440.png`, `preview-02-ai3d-api-panel-1440.png`, `preview-03/04/05-motion-t0/t1/t2.png`, `motion-preview-micro-dust.gif` (22-frame ping-pong, 440×440, 150 ms/frame, 2.81 MB), `preview-06-b-alabaster-1440.png`, `preview-07-mobile-390.png`.

### Honest limitations
- **AI providers block browser CORS** — direct calls from a static page will fail; the bundled local proxy (or downloading the `.glb` manually) is the supported real-world path. STIPPLE states this in the UI before you click Generate.
- **Tripo v3 requires an explicit model id** — pinned to the Docs-recommended flagship `v3.5-20261108` (Dec 2026). If Tripo retires it, update `TRIPO_V3_MODEL` at the top of `ai3d.js`. Tripo v2 is kept as a legacy toggle; Meshy v1 is deprecated by Meshy (sunset Mar 2027) and kept as legacy.
- **Textures are ignored** — STIPPLE samples geometry + vertex colour only, so AI requests ask for untextured meshes; the sculpt is always restyled by STIPPLE's palette/material system.
- Headless QA runs on **SwiftShader (software Vulkan)** — live FPS readouts in the screenshots (10–42 fps) are CPU-rasterised; real GPUs run the same 60k–120k particle clouds far faster. Under sustained heavy switching SwiftShader can drop the WebGL context; the studio pauses, shows "Graphics context was reset — restoring…" and rebuilds environment + dots on restore (verified with `WEBGL_lose_context`).
- GLB is intentionally capped for file size (see table); use PLY or PNG for full density.
- The Node proxy (`tools/cors-proxy.mjs`) mirrors the Python proxy line-for-line but requires Node 18+; the Python one was exercised end-to-end in QA.

---

## Fonts

Self-hosted latin-subset variable `.woff2` files, all under the **SIL Open Font License 1.1**:

- **Familjen Grotesk** — Christian Thiel / Familjen Stockholm (UI + display, directions A & C)
- **Fraunces** — Undercase Type (display serif, direction B)
- **Geist Mono** — Vercel & Basement Studio (labels, numerics, HUD)

See `assets/fonts/FONT-LICENSES.txt`. The three families are bundled so the studio works offline; they may not be sold on their own.

---

## Browser support

Any current WebGL-capable browser. Desktop Chrome/Edge/Safari/Firefox recommended; the layout adapts down to 390 px phones (OrbitControls touch gestures work, view Reset / Auto / Flow buttons appear inside the stage). If a GPU reset occurs while the tab is in the background, rendering pauses and resumes automatically when the context is restored.

---

## License

See `LICENSE.txt` — personal and commercial projects are allowed (including client work and selling the images, models and point clouds you export); reselling or redistributing the studio source itself is not.

STIPPLE v1.3 · 2026 · built for designers, 3D artists and creative coders.
