# STIPPLE — Dot & Particle 3D Studio

**v1.1 · Obsidian Micro-Shard & Dust update** — A browser-only studio that turns a 3D model or a single image into a 360° shard / dust / dot / voxel sculpture you can restyle live and export as GLB, PLY or high-res PNG.

Opens on **A · Micro Dust** — an obsidian vortex cloud of ~84,000 ultra-fine dust grains, a glowing focal orb and a soft studio backdrop. Every other mode (**SHARD**, SPHERE, CUBE, DISK, POINT) and both other directions (**B · Laboratory Alabaster**, **C · Twilight Signal**) are one click away.

**Live demo:** https://tlarbqor548-hue.github.io/verper-demo/stipple-3d-studio/

100% local. No install, no account, no build step, no network requests — open `index.html` and it runs (double-click the file, or serve the folder from any static server).

---

## Quick start

1. Unzip `stipple-3d-studio/`.
2. Open `index.html` in Chrome, Edge, Safari or Firefox (WebGL required; a desktop GPU is recommended for the heaviest clouds).
3. The studio opens on **A · Micro Dust**. Pick another preset, one of the five built-in procedural samples, or drop in your own file:
   - **3D files** — `.glb`, `.gltf`, `.obj` → sampled on the surface or voxelised into a solid dot grid.
   - **Images** — `.png`, `.jpg`, `.webp` → luminance becomes depth, producing a 2.5D relief (orbit it to see the relief).
4. Choose one of the three art directions (A / B / C) or one of the 4 one-click looks in each.
5. Export **GLB** (merged particle mesh for Blender / C4D), **PLY** (binary RGB point cloud) or **PNG** (1× / 2× / 3×, optional transparent alpha).

No file you open ever leaves your device — the studio has no server and makes zero external requests.

---

## What's new in v1.1

- **Obsidian Dust** is the default Direction A — deep `#070709` studio cyclorama, silver hairline HUD, a ragged vortex cloud of ultra-fine **Micro Dust** or obsidian micro-shards with a subtle glowing focal orb. It opens directly on **Micro Dust** (~84,000 grains at default density 92, particle size 0.55×, Drift 0.42).
- **Two new particle forms:** **SHARD** (irregular flat-faceted triangular-bipyramid crystal fragments, random 3D rotation + elongated aspect ratio per instance) and **DUST** (crisp micro-grain spark points with sharp core falloff).
- **Particle size down to `0.10×`** (slider range 0.10–2.40×) and **Density up to 120,000** live particles for DUST / POINT (90,000 for SHARD, 60,000 SPHERE, 48,000 CUBE / DISK).
- **Drift / Dispersion** slider (0.00–1.00): deterministic 3D-noise displacement field that lifts the shell outward into wispy floating fragments and keeps the cavity open.
- **Obsidian material & palette:** dielectric black glass with clearcoat specular glints; a new **Obsidian** colour ramp; a **procedural PMREM studio environment** with sharp white softbox strips (generated from a canvas — zero HDR downloads).
- **Studio backdrop** and **Focal orb** toggles in Light & Stage. The backdrop is a procedural radial cyclorama + soft floor sheen rendered in-scene, so opaque PNG exports include it and **Transparent** PNG export drops it (straight alpha, bloom skipped).
- **Obsidian Cloud** sample: organic vortex-form ring merged with an upper-left lobe, a lower-right tail clump and a satellite cluster.
- **Direction B & C refined:** Laboratory Alabaster now renders carbon ink as fine, sharp dust; Twilight Signal is a luminous micro-dust cloud.
- **Honest export caps:** PNG renders full live density; PLY exports up to 120,000 points; GLB auto-caps (18k shards / 16k dust points / 7k spheres / 9k disks / 5k voxels) and the Export dock states the cap for the current form inline.
- **Context-loss resilience:** rendering pauses if the WebGL context is lost and rebuilds the environment + particles when it is restored; instanced buffers are released on every re-upload.

---

## What's inside

```
stipple-3d-studio/
├─ index.html               studio markup · classic <script> tags (works from file://)
├─ styles.css               three art directions · 1px hairline UI system · responsive
├─ app.js                   state, presets, UI wiring, file input, export download flow
├─ engine.js                sampling (surface · voxel · image relief), instanced shards/dots,
│                           crystal DUST points, PBR materials, procedural PMREM IBL,
│                           drift dispersion field, studio backdrop, focal orb, bloom, export
├─ samples.js               5 procedural sample models (no external assets)
├─ assets/
│  ├─ fonts.css             @font-face (self-hosted latin variable woff2)
│  └─ fonts/                Familjen Grotesk · Fraunces · Geist Mono (SIL OFL,
│                           see FONT-LICENSES.txt)
├─ vendor/                  local Three.js r128 bundle (see list below)
├─ examples/
│  └─ sample-emblem.png     original transparent emblem for trying the image relief mode
├─ README.md
└─ LICENSE.txt
```

**Vendored locally (no CDN):** `three.min.js` (r128), `OrbitControls`, `EffectComposer`, `RenderPass`, `ShaderPass`, `MaskPass`, `Pass`, `UnrealBloomPass`, `CopyShader`, `LuminosityHighPassShader`, `GammaCorrectionShader`, `GLTFLoader`, `OBJLoader`, `GLTFExporter`, `PLYExporter`.

STIPPLE's point-cloud PLY output is written by its own compact binary writer inside `engine.js`; Three.js's stock `PLYExporter.js` is bundled for reference / mesh use.

---

## The studio at a glance

| # | Panel | What it does |
|---|-------|--------------|
| 01 | **Source** | 5 built-in samples (Obsidian Cloud · Torus Knot · Monolith · Atom Core · Wave Ribbon) or drop/browse `.glb .gltf .obj .png .jpg .webp`. Image sources reveal **Relief depth** (0.10–1.40) and **Cutout** (Off / White BG / Black BG). |
| 02 | **Presets** | 4 curated one-click looks per art direction (12 total). |
| 03 | **Form** | Particle form: **Sphere · Cube · Disk · Point · Shard · Dust**. Sampling: **Surface / Relief ↔ Voxel Grid**. Sliders: **Density** (0–100), **Particle size** (0.10–2.40×), **Drift / Dispersion** (0–1.00), **Scatter** (0–1.00). |
| 04 | **Material** | **Matte · Brushed · Chrome · Glass · Obsidian · Emissive**. Colour mode: **Original · Ramp · Solid** + 9 palettes (Obsidian, Phosphor, Amber, Electric, Carbon, Cyanotype, Twilight, Ember, Botanic). |
| 05 | **Light & Stage** | Light rig presets **Studio · Rim · Soft · Night** + Key / Rim / Ambient multipliers. Background colour picker + **Transparent**. **Studio backdrop** and **Focal orb** toggles. **Bloom** toggle with Strength / Threshold / Radius. |
| 06 | **Export** | **GLB**, **PLY**, **PNG** (1× / 2× / 3×, follows the Transparent toggle) + inline GLB cap readout. |

View: drag to orbit · scroll / pinch to zoom · double-click to reset.
Keyboard: `R` reset view · `Space` toggle auto-rotate · `1` `2` `3` switch art direction · `Esc` close export menu.

### Three art directions

- **A · Obsidian Dust (default)** — deep studio black `#070709` with a soft radial cyclorama + floor sheen, silver hairline HUD, **Obsidian Cloud** sample as **DUST** micro powder (84k grains at default density 92, size 0.55×, drift 0.42, **OBSIDIAN** material, focal orb on, restrained bloom). Presets: **Micro Dust** (default) · **Obsidian Shards** (SHARD, 55k) · Shatter Monolith · Obsidian Knot.
- **B · Laboratory Alabaster** — warm paper `#F3F1EC`, fine carbon-ink **DUST** stipple, a drafting grid behind the stage, serif display type (Fraunces) over Swiss mono specs. Dieter Rams / Swiss lab mood. Presets: Paper Ribbon (59k) · Drafting Monolith · Carbon Knot · Ink Core.
- **C · Twilight Signal** — midnight indigo `#080D18`, luminous cyan → violet → pink micro-dust cloud with additive glow and controlled bloom. Presets: Signal Core · Ion Ribbon · Violet Monolith · Cyan Knot.

Each direction is a full curated state (background, palette, material, light, bloom, sample, backdrop, focal) and keeps your uploaded model if you have one. Switching direction restyles the upload rather than replacing it.

---

## How sampling works

- **3D → surface:** triangles are sampled uniformly by area. Live count is log-mapped from Density up to the form ceiling (DUST / POINT 120,000 · SHARD 90,000 · SPHERE 60,000 · CUBE / DISK 48,000). Normals, vertex colours (if the file carries them) and a form weight gradient drive the ramp.
- **Drift / Dispersion:** each particle carries a seeded 3D-noise + outward-radial displacement vector (with a long tail for far-flung fragments). The slider scales it from 0 to 0.44 world units; the layout is deterministic, so it is stable while dragging.
- **SHARD:** every instance is a flat-faceted triangular-bipyramid shard with seeded random 3D rotation and an elongated aspect ratio (0.72–2.17× length, width/depth variance), rendered with one `InstancedMesh` draw call.
- **DUST:** crisp micro-spark point cloud (hard core + rapid falloff + faint 4-point glint) with per-grain brightness variation; additive on dark stages, normal ink blending on paper.
- **3D → voxel grid:** the surface is rasterised into a grid (12 … 42 cells on the longest axis), then each Z column is parity-filled to a solid; you get axis-aligned voxels exactly like a massing model.
- **Image → relief:** the image is averaged into a dot grid (up to 220 cells on the long edge). Luminance becomes Z depth and a luminance gradient becomes the normal; pixel RGB becomes the source colour. **Voxel Grid** snaps the same image into blocky relief columns. **Cutout** drops near-white or near-black backdrops for logos.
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
| **GLB** | One merged, indexed mesh (`STIPPLE_Dots`) with `POSITION`, `NORMAL`, `COLOR_0` and a PBR material named `STIPPLE_<material>` | **Auto-capped** evenly strided from the full cloud: **18,000 shards** (6-tri crystal), **16,000** dust/point spheres, **7,000** sphere dots, **9,000** disks, **5,000** cube voxels. Includes drift offsets, shard aspect ratios and rotations. Typical size 2–10 MB. The Export dock shows the active cap inline. |
| **PLY** | Binary little-endian point cloud: `x y z` float32 + `red green blue` uchar per vertex (15 bytes / point) | Up to **120,000** points. Includes scatter + drift offsets. Colour is sRGB. Opens in CloudCompare, MeshLab, Blender, QGIS. |
| **PNG** | Current camera view at 1× / 2× / 3× the stage size | Renders full live density. Opaque includes the studio backdrop (when on) or background colour; tick **Transparent** for RGBA alpha (backdrop and bloom are skipped on transparent PNGs). |

Filenames are derived from the source, e.g. `stipple-cloud-13766shards.glb`, `stipple-cloud-55064pts.ply`, `stipple-cloud-1716x1632.png`.

### File tips
- Prefer **`.glb`** (single binary file). If you use `.gltf`, it must be self-contained (embedded buffers as data URIs) — external `.bin` files are blocked by the browser when running from `file://`.
- Only geometry and vertex colours are sampled; textures and materials in the uploaded model are ignored by design.
- Very large models are strided down to a 360k-triangle sampling proxy so the tab stays responsive.
- `.obj` files load as geometry; UVs / MTL files are ignored.

---

## Tested (v1.1, headless Chromium / SwiftShader)

- Headless Chromium QA at **1440×900** and **390×844**: 0 console errors, 0 page errors, 0 failed requests, 0 external network requests, 0 horizontal overflow.
- Runs from **`file://`** as well as a local static server.
- Previews: A · Micro Dust default (84,515 grains), A · Obsidian Shards (55,064), B · Alabaster fine dust (59,523), C · Twilight dust (70,927), 1440 close-up, 390 mobile.
- Verified exports: PNG 2× opaque (1716×1632 RGBA, alpha 255) and 1× transparent (858×816, alpha 0–255); PLY 55,064 pts (exact N×15 body); GLB 13,766 of 55,064 shards (auto-capped, valid glTF 2.0, 82,596 tris, `STIPPLE_obsidian`, re-imported through the studio's own GLB upload).
- All 12 presets, 5 samples, 6 particle forms, sliders (density 100 → 90,000 shards; size min 0.10×; drift 0–0.8), toggles, keyboard 1–3, image relief, OBJ and GLB round-trip uploads exercised by script.

### Honest limitations
- Headless QA runs on **SwiftShader (software VULKAN)** — live FPS readouts in the screenshots (12–31 fps) are CPU-rasterised; real GPUs run the same 55k–90k shard clouds far faster.
- GLB is intentionally capped for file size (see table); use PLY or PNG for full density.
- SwiftShader can drop the WebGL context after very heavy repeated 2×–3× exports; v1.1 pauses rendering on context loss and rebuilds automatically when the context is restored (on a real GPU this is rare).

---

## Fonts

Self-hosted latin-subset variable `.woff2` files, all under the **SIL Open Font License 1.1**:

- **Familjen Grotesk** — Christian Thiel / Familjen Stockholm (UI + display, directions A & C)
- **Fraunces** — Undercase Type (display serif, direction B)
- **Geist Mono** — Vercel & Basement Studio (labels, numerics, HUD)

See `assets/fonts/FONT-LICENSES.txt`. The three families are bundled so the studio works offline; they may not be sold on their own.

---

## Browser support

Any current WebGL-capable browser. Desktop Chrome/Edge/Safari/Firefox recommended; the layout adapts down to 390 px phones (OrbitControls touch gestures work, view Reset / Auto buttons appear inside the stage). If a GPU reset occurs while the tab is in the background, rendering pauses and resumes automatically when the context is restored.

---

## License

See `LICENSE.txt` — personal and commercial projects are allowed (including client work and selling the images, models and point clouds you export); reselling or redistributing the studio source itself is not.

STIPPLE v1.1 · 2026 · built for designers, 3D artists and creative coders.
