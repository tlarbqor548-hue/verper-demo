# AXON — Isometric Architecture & Hyper-Metric Spatial Archive

A single-page, real-time **orthographic isometric architecture showcase** built with Three.js r128 and a live 3D→2D hyper-metric SVG drafting overlay. Six sculpted architectural monoliths sit on a gridded concrete podium; dimensions, leader lines, section cuts, layer badges and a calibrated scale bar are projected from the 3D model every frame, so they track the geometry as you orbit, zoom or explode it.

No build step. No external requests. Open `index.html` and it runs.

---

## Quick start

```bash
# any static server works
python3 -m http.server 8080
# then open http://localhost:8080/
```

Or host the folder on GitHub Pages / Netlify / any static host. All fonts and Three.js are bundled locally (`assets/fonts/`, `vendor/three.min.js`).

- `?fallback=1` — forces the static vector projection (no WebGL). Also turns on automatically if WebGL is unavailable.
- `prefers-reduced-motion` is respected (animations, parallax, beacon pulse and smooth scrolling are disabled).

---

## Viewports (scroll flow)

| # | Section | What it does |
|---|---------|--------------|
| 01 | **STAGE** | Full-bleed isometric diorama on a giant `AXON` wordmark (the WebGL canvas is transparent and draws over the glyphs). Live SVG overlay: tower height + hall cantilever span + site-edge dimensions, leader callouts, section marker `A—A′`, calibrated 0–40 m scale bar, 1px crosshair ruler with datum-plane cursor coordinates (`X / Y / Z` in metres), rotating compass. |
| 02 | **VERTICAL STRATA** | Scroll-scrubbed exploded section. The 3D assembly separates into five strata — `01 PLINTH`, `02 CORE`, `03 CANTILEVER`, `04 PAVILION`, `05 DATUM` — while numbered badges track each layer in the projection. The left panel opens each layer's section diagram, material, load path, datum and description. Click a layer row to scrub to it. |
| 03 | **SPATIAL ARCHIVE INDEX** | Catalogue of the six monoliths (`01 CANTILEVER HALL`, `02 DATUM TOWER`, `03 SUNKEN PLAZA`, `04 VOID BRIDGE`, `05 HELIOSTAT ROOF`, `06 ARCHIVE VAULT`). Hover a row to trace its cobalt survey box in 3D; click to fly the camera to the monolith, frame it with projected corner brackets, and open its drawing sheet (plan + elevation SVG, structural spec, load, datum, note). The projected callout leader clamps itself clear of the index panel and the drawing sheet (≥ 24 px); at ≤ 1180 px the index column fades out in focus mode so the drawing and callout own the corridor. |
| 04 | **TITLE BLOCK** | A blueprint-style drawing title block: drawing no. `AXN-2026-S01`, projection/scale/units, revision table, live Seoul & Zürich clocks, notes, and a **Project Inquiry** drawer with in-line validation and a confirmation toast (local only — nothing is sent anywhere). |

---

## View modes

| Key | Mode | Rendering |
|-----|------|-----------|
| `1` | **SOLID** | Matte concrete / graphite / cobalt on cool grey `#EAECEF`, key-lit for architectural model shading. |
| `2` | **WIRE** | Ink `#0C0E12` background, precision CAD wireframe in cobalt-blue hairlines with alabaster accent edges. |
| `3` | **X-RAY** | Cyanotype: cobalt `#0038FF` sheet, translucent alabaster shells, solid bright structural cores revealed inside every monolith. |
| `4` | **EXPLODE** | Vertical strata separation (5 layers × 2.2 units = 8.8 m visual gap) with dashed cobalt projection guides joining the podium corners. |

Mode keys work anywhere except while typing in a form field. All modes also apply inside the STRATA exploded scroll (select the material mode before scrolling).

### Controls

- **Drag** (mouse) — orbit azimuth ±14° / elevation −8°…+12°
- **Pointer move** — subtle parallax (≤ 1.6°)
- **Alt / Ctrl / ⌘ + Wheel** — zoom (0.72× – 1.50×); or use the `+ − RESET` buttons
- **Scroll** — descend through the four viewports (scroll drives the STRATA explosion)
- **1–4** — view modes · **Esc** — close drawer / deselect monolith

---

## The model (scene units: 1 unit = 4.0 m)

Everything is declared in a single data spec (`SPEC`) inside `axon-engine.js` (≈ 215 meshes, ≈ 5,600 vertices) and instanced into five stratum groups:

- **Plinth** — 27 × 23 unit podium with a real cut-out for the sunken court, amphitheatre treads, stepped terraces, mirror pool, obelisk, promenade pavers and site stair.
- **01 CANTILEVER HALL** — 14.4 m cantilever plate on four piloti, floating second plate, louver-finned concrete body, cobalt glazing slot + ribbon, rooftop lantern.
- **02 DATUM TOWER** — 12 stacked ledge bands, cobalt glass slot, graphite service stripe, shifted crown cantilever, roof frame, beacon mast (holds the `H 62.2 M` dimension).
- **03 SUNKEN PLAZA** — 7.4 m excavation with stair, three-tier terrace, pool, six-pier colonnade and canopy (layer 3).
- **04 VOID BRIDGE** — two 21.6 m piers carrying a post-tensioned deck pierced by a true framed void (built from four boxes around the opening) with cobalt lining, deck ribs and 13-post railing.
- **05 HELIOSTAT ROOF** — cobalt glasshouse with mullions, roof deck, tilted skylight and six tilted heliostats on stalks.
- **06 ARCHIVE VAULT** — board-formed deposit box with eleven shelf fins + three ledges, cobalt glass slots, rotunda drum (cylinder), overhanging roof plate, skylight, archive stack.
- **Shared site** — skybridge tube linking tower ↔ hall, vault entry canopy.
- **Datum layer** — 4 m survey grid (14 × 12 nodes), plot border, four corner survey poles.

Interior cobalt **structural cores** are generated for the X-RAY / WIRE modes.

### Projection

`AXON.makeProjector(cfg)` is a small pure-math orthographic projector (azimuth, elevation, view size, target → screen-space pan fractions `fx, fy`). The Three.js `OrthographicCamera` and the SVG overlay use the exact same basis (`R`, `U`, centre `C`), so the overlay math is independent of the GPU pipeline and the same function also drives the static `?fallback=1` vector renderer.

True isometric defaults: **elevation 35.264°** (`atan(1/√2)`), **azimuth 45°**.

---

## Files

```
index.html            markup for the 4 viewports, drawer, toast, fallback layer
styles.css            Swiss blueprint system, responsive 1440 / 1024 / 390, reduced-motion
axon-engine.js        SPEC data, Three.js r128 engine, projector, static SVG fallback renderer
app.js                phases, camera choreography, hyper-metric SVG overlay, archive sheets,
                      inquiry drawer validation, clocks, QA hook (window.__AXON__)
assets/fonts/         unbounded-var.woff2 · golos-text-var.woff2 · martian-mono-var.woff2
vendor/three.min.js   Three.js r128 (MIT)
README.md · LICENSE.md
```

### Typography (self-hosted, SIL OFL 1.1)

- **Unbounded** — display (wordmark, view mode names, titles, sheet headings)
- **Golos Text** — body copy
- **Martian Mono** — hyper-metric labels, coordinates, specs, title block data

### Palette

| Token | Value | Use |
|-------|-------|-----|
| Drafting Cool Gray | `#EAECEF` | paper / SOLID background |
| Alabaster | `#F6F7F9` | sheets, title block, tops of slabs |
| Graphic Ink | `#0C0E12` | text, edges, WIRE background |
| Cobalt Blueprint | `#0038FF` | single accent — glass, dimensions, halos, X-RAY background |
| Structural Graphite | `#525866` | fins, railings, structure |
| Precision Grid | `rgba(12,14,18,.12)` | background grid, engineering lines |

No gradients, no decorative box shadows, no inner dots, no rounded cards.

---

## Customising

1. **Buildings** — edit the `buildSpec()` calls in `axon-engine.js`: `B(x0,x1,y0,y1,z0,z1, mat, layer, owner)` for axis-aligned boxes, `BR(cx,cy,cz,w,h,d,[rx,ry,rz],mat,layer,owner)` for rotated solids, and push `{ cyl:true, cx,cy,cz, r,h, mat, layer, owner }` for drums.
   - `mat`: `paper · conc · concMid · graph · ink · cobalt · glass · mirror`
   - `layer`: 1 PLINTH · 2 CORE · 3 CANTILEVER · 4 PAVILION · 5 DATUM
   - `owner`: 0–5 monolith index (for halos / archive) or `-1` shared site.
2. **Monolith records** — `SPEC.monoliths[]` drives archive rows, sheet specs, hero callout tags and overlays. Update `bbox`, `anchor`, `tag`, `h`, `foot`, `load`, `el`, `coords`, `struct`, `mats`, `note`.
3. **Drawings** — `SHEETS[]` in `app.js` holds one plan + elevation SVG generator per monolith; the site-plan index is `sitePlanMini()`.
4. **Strata copy & diagrams** — HTML in `#strata-list` (five `<li data-layer>` items with inline section SVG + `<dl class="spec-grid">` + description); `SPEC.strata` feeds the projected layer badges.
5. **Copy / title block** — `index.html` title block cells (drawing no., revision table, notes) and `MODES` descriptions in `app.js`.
6. **Inquiry drawer** — localStorage-free demo: validation rules in `validators` (`app.js`); replace the submit success branch with your endpoint/form service.

### URL / debug hooks

- `?fallback=1` — static vector projection.
- `window.__AXON__` — `{ ready, frames, state, info, overlay, setMode(mode), select(index), clear() }` for automated QA.

---

## Browser support

Modern evergreen browsers with WebGL 1 (Chrome, Edge, Firefox, Safari 14+). Without WebGL, or with `?fallback=1`, the page renders a 2D vector isometric projection of the same campus (same SPEC, painter-sorted, with the same overlay) and disables 3D-only mode buttons.

## Credits

- Three.js r128 — MIT License, © Three.js Authors.
- **Unbounded**, **Golos Text**, **Martian Mono** — SIL Open Font License 1.1 (see `LICENSE.md`).
