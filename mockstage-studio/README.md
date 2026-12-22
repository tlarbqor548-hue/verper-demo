# MOCKSTAGE — Isometric 3D Mockup Studio

> Drop a screenshot, pick a frame and camera, export a 4K transparent PNG. One `index.html`, zero installs, zero network calls.

MOCKSTAGE turns any UI screenshot into a floating, orthographic isometric product mockup. Everything is rendered live on a single 2D Canvas — real slab thickness, shaded bevels, physical drop shadows, glass refraction edges and a toggleable Hyper-Metric drafting overlay (dimensions in export pixels, `30° ISO` angle notation, corner coordinate crosshairs).

No build step. No CDN. No upload. Open `index.html` and it runs — even straight from the file system (`file://`).

---

## Quick start

```bash
# simplest: double-click index.html, or serve the folder with any static server
python3 -m http.server 8080
# → http://localhost:8080/
```

All fonts, scripts and sample screens are local (`assets/fonts/`, `samples.js`, `engine.js`, `app.js`). Total external requests: **0**.

Live demo: https://tlarbqor548-hue.github.io/verper-demo/mockstage-studio/

---

## What's inside

| Area | What you get |
|------|--------------|
| **Source** | Drag-and-drop or browse (`PNG` / `JPG` / `WebP`, up to 30 MB, resized to ≤ 4096 px). Three built-in high-fidelity sample screens — **Dashboard**, **Landing**, **Mobile App** — drawn procedurally on Canvas, so the studio works before you upload anything. |
| **Frame types (4)** | **Browser Window** (minimal chrome: hairline window controls, address pill), **Mobile Device** (slim bezel, dynamic island, 9:19.5), **Floating Glass Slab** (thick optical acrylic edge + floating glaze pane with specular streak), **Layered Stack** (3 staggered floating layers: front screen, tinted mid copy, accent back plate, with dashed layer guides). |
| **Cameras (4)** | **Isometric Left** (yaw +45°, pitch 35.3°), **Isometric Right** (yaw −45°, pitch 35.3°), **Hero 3/4 Tilt** (yaw +25°, pitch 27°), **Top-Down Flat** (yaw −9°, pitch 84°). Drag on the stage to orbit; double-click (or `Esc`) to reset. |
| **Art directions (3)** | **B — Anodized Titanium** (default): cool mist-grey studio sweep, brushed streaks, machined aluminium bevels, restrained shadow. **A — Architectural Blueprint**: deep cobalt drafting sheet, 40 px grid, drawing title block, cyan dimension ink. **C — Warm Ceramic / Editorial Paper**: off-white paper grain, deep ink, vermilion signal accent, strong isometric drop shadow. Switching direction re-skins both the studio UI and the rendered composition. |
| **Canvas ratios** | `16:9` (X / Product Hunt / decks), `4:3`, `1:1` (thumbnails), `9:16` (Reels / Pinterest). |
| **Adjust** | Rotation ±35°, Scale 0.70–1.18×, Shadow strength 0–1, Padding 0.05–0.24. |
| **Hyper-Metric overlay** | Toggle ON/OFF. Draws pixel dimension lines measured in the **export** resolution (`W 3,840 PX · 16:9`, `H 2,160 PX`), the axis angle glyph (`30° ISO`, or live `YAW / PITCH` once you orbit), and corner coordinate crosshairs (`X · Y` in output pixels). |
| **Transparent export** | Toggle ON to drop the backdrop and keep the slab, rim light and cast shadow on full RGBA alpha. |
| **PNG export** | `HD` (1920 long edge), `4K` (3840 long edge — 3840×2160 for 16:9), `6K` (5760 long edge). Exports re-render every vector at the target resolution on an off-screen canvas — nothing is upscaled. File names follow `mockstage_{direction}_{ratio}_{quality}[_transparent].png`. |

---

## Keyboard shortcuts

| Key | Action |
|-----|--------|
| `1` – `4` | Camera: Isometric Left / Right / Hero 3/4 / Top-Down Flat |
| `R` | Cycle ratio 16:9 → 4:3 → 1:1 → 9:16 |
| `H` | Toggle Hyper-Metric overlay |
| `T` | Toggle transparent background |
| `Esc` | Reset orbit + rotation |
| Drag on stage | Orbit (yaw / pitch) |
| Double-click stage | Reset view |

---

## Renderer notes

- **Geometry** — each mockup is a horizontal slab (rounded outline, real thickness) projected with an orthographic camera and custom 3D math: yaw, pitch, per-wall lighting from a fixed key light, rim highlight, and a soft cast shadow. The screenshot is mapped with an exact affine transform and clipped to the projected rounded outline, so text stays razor-sharp at any export size.
- **Glass frame** — translucent walls shaded per face normal, a second thinner "glaze" slab floating 52 units above the screen (diagonal specular streak + inner rim), plus a refraction line along the bottom edge.
- **Vector re-render** — the preview and every export share the same `renderToCanvas(canvas, state, scale)` path (`engine.js`). Samples are re-drawn from code at the export's texture scale (not stretched bitmaps).
- **No WebGL** — pure 2D Canvas, so 4K/6K transparent PNG export is guaranteed in every browser.

---

## File map

```
mockstage-studio/
├── index.html              studio shell (top bar · left/right inspectors · stage · status bar)
├── styles.css              studio UI + the 3 art-direction skins (CSS variables) + responsive rules
├── samples.js              3 built-in sample screens drawn on Canvas (Dashboard / Landing / Mobile)
├── engine.js               projection, slab shading, frame textures, backgrounds, overlay, render
├── app.js                  state, bindings, orbit drag, upload, PNG export, QA hooks (window.MOCKSTAGE)
├── LICENSE.txt             commercial license for the studio
├── README.md               this file
├── assets/
│   ├── fonts.css           @font-face declarations (local woff2)
│   └── fonts/              bricolage-grotesque-var.woff2 · schibsted-grotesk-var.woff2 · spline-sans-mono-var.woff2
│                           + FONT-LICENSES.txt (all SIL OFL 1.1)
└── ...
```

---

## Typefaces (all SIL OFL 1.1, locally bundled)

- **Bricolage Grotesque** — display (wordmark, numerals, sample headlines)
- **Schibsted Grotesk** — interface text
- **Spline Sans Mono** — technical labels, readouts, drafting annotations

See `assets/fonts/FONT-LICENSES.txt`.

---

## Verified

- Headless Chromium (Playwright): 1440×900, 1024×768, 390×844 — console errors 0, page errors 0, external network requests 0, horizontal scroll 0, local fonts loaded.
- PNG exports verified: 4K opaque 3840×2160 (6.5 MB) · 4K transparent 3840×2160 (RGBA, 1.4 MB, alpha 0 corners) · HD 1920×1080 (2.1 MB) · 9:16 4K transparent 2160×3840 (1.1 MB) · 6K 5760×3240 (10.1 MB).
- `index.html` also runs opened directly via `file://`.

---

## License

Personal + commercial use for the buyer's own and client mockups; the PNGs you export are yours to publish, sell, or deliver to clients. Resale or redistribution of the MOCKSTAGE studio or its source files is not permitted. See `LICENSE.txt`.
