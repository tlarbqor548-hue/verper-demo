# MECHANISM® — Isometric Exploded View Kit · v1.0

Five precision drafting plates that disassemble in the browser. Each plate is a true 30°
isometric (orthographic) exploded view of a piece of hardware — mechanical watch, prime
lens, keyboard switch, direct-drive turntable, AI server blade — built from real dimensions
in millimetres and rendered live as SVG with zero external requests.

- **5 standalone plate sheets** (`plates/*.html`) — open in any modern browser, online or off
- **1 live engine** (`assets/mechanism-engine.js`) — projection, painter ordering, callouts, dimensions, themes, SVG export
- **3 drafting skins** — Drafting Vellum · Blueprint · Obsidian CAD
- **3 self-hosted typefaces** — Chakra Petch · Onest · Chivo Mono (SIL OFL 1.1)
- **Prompt pack** — system prompt + one build prompt per plate (`PROMPTS.md`, `prompts/`)

---

## Quick start

1. Unzip the folder anywhere.
2. Double-click `index.html` — the showcase hub opens with Plate 01 running live.
3. Open any plate from the gallery, or go straight to `plates/01-mechanical-watch.html`.

No server, no build step, no network connection is required. To publish, upload the folder
to any static host (GitHub Pages, Netlify, S3, your own site).

```
mechanism-kit/
├─ index.html                     showcase hub + live Plate 01
├─ plates/
│  ├─ 01-mechanical-watch.html    Automatic Movement · Calibre MW-07A · 11 parts
│  ├─ 02-camera-lens.html         Prime Lens Assembly · 50 mm f/1.4 · 8 parts
│  ├─ 03-mechanical-switch.html   Mechanical Switch Assembly · MX 1U · 8 parts
│  ├─ 04-audio-turntable.html     Direct-Drive Turntable · DD-300 · 10 parts
│  └─ 05-server-blade.html        AI Server Blade Stack · OCP 3.0 · 11 parts
├─ assets/
│  ├─ mechanism-engine.js         v1.0 engine (~60 KB, unminified, commented)
│  ├─ mechanism.css               plate sheet layout + 3 theme token sets
│  ├─ hub.css                     showcase hub styles
│  ├─ fonts.css                   @font-face declarations (local .woff2)
│  ├─ fonts-inline.js             base64 copies used only when exporting SVG
│  ├─ favicon.svg
│  ├─ fonts/                      chakra-petch-{500,600,700}.woff2 · onest-var.woff2 · chivo-mono-var.woff2
│  └─ data/                       01…05 — part tables & geometry (mm)
├─ prompts/
│  ├─ 00-isometric-svg-system.md  system prompt
│  └─ 01…05-*.md                  per-plate reproduction & variation prompts
├─ PROMPTS.md                     the whole prompt pack in one file
├─ README.md                      this file
└─ LICENSE.md                     single commercial license
```

---

## The five plates

| Plate | File | Subject | Parts | Default skin | DWG |
|---|---|---|---|---|---|
| 01 | `plates/01-mechanical-watch.html` | Automatic Movement · Calibre MW-07A — caseback, oscillating weight, main plate, 4-wheel gear train, bridges + ruby jewels, dial, 3 hands, sapphire crystal, crown | 11 | Vellum | MW-07A |
| 02 | `plates/02-camera-lens.html` | Prime Lens Assembly · 50 mm f/1.4 — mount, rear group, helicoid barrel, 9-blade iris, focus ring, optical core, filter ring, front element | 8 | Blueprint | LN-50A |
| 03 | `plates/03-mechanical-switch.html` | Mechanical Switch Assembly · MX 1U — hot-swap PCB, socket, bottom housing, contact leaf, coil spring, top housing, stem, SA keycap | 8 | Obsidian | SW-MX84 |
| 04 | `plates/04-audio-turntable.html` | Direct-Drive Turntable · DD-300 — chassis, speed trim, stator, rotor, platter, felt mat, gimbal base, tone-arm, counterweight, headshell | 10 | Vellum | DD-300 |
| 05 | `plates/05-server-blade.html` | AI Server Blade Stack · OCP 3.0 — PCB, I/O cages, VRM, retention frame, substrate, interposer, GPU die, HBM3E ×6, vapour chamber, fin stack, cold plate | 11 | Blueprint | SK-GB200 |

**48 parts** in total. Every plate is one HTML file plus the shared `assets/` folder.

---

## Interactions (every plate)

| Control | What it does |
|---|---|
| **EXPLODE FACTOR** slider | 0 → 100 %. Drives a live ΔZ readout and the ΔZ dimension line |
| **AUTO DEMO** | 9-second breathing loop: assemble → hold → disassemble → rest (paused by any manual input) |
| **Wheel / drag** | Scroll the wheel over the sheet or drag vertically on the drawing to explode |
| **Hover / click a part** | Isolates that part (others dim to 13 %), highlights its callout and fills the Inspector card — material, tolerance, mass, stack Z |
| **Part Index** | Left panel list of all parts — click to select |
| **LABELS** | Toggle the callout leader layer (the sheet re-fits around it) |
| **DIMS** | Toggle the dimension layer — overall height H, live ΔZ travel, datum diameter |
| **WIREFRAME** | X-ray mode: faces drop to `fill: none`, leaving hairline strokes |
| **VELLUM / BLUEPRINT / OBSIDIAN** | Switch drafting skin instantly; the choice is remembered across plates |
| **DOWNLOAD SVG** | Saves the current state exactly as shown — explode position, skin, labels, dims — as a standalone vector file with fonts embedded |
| **COPY SVG** | Copies the same SVG markup to the clipboard |

**Coordinates:** while moving over the sheet the readout shows the cursor’s position in
millimetres on the ground plane (`X / Y / Z`), inverted from the isometric projection.

**Keyboard:** every control is a real button / range input with focus styles and
`aria-pressed` state. Plates honour `prefers-reduced-motion` (no autoplay animation).

---

## Importing the exported SVG

`DOWNLOAD SVG` writes a self-contained `.svg` (viewBox in millimetres, explicit pixel
width/height, `@font-face` woff2 data URIs, all fills and strokes as presentation
attributes — no external references).

- **Figma** — drag the `.svg` onto the canvas or *File → Place image*. It arrives as editable
  vectors; text stays as text (Figma will use the embedded fonts if Chakra Petch / Chivo Mono
  / Onest are installed locally, otherwise substitute). For guaranteed outlines, right-click →
  *Outline stroke* / *Flatten*.
- **Web** — inline the `<svg>` into HTML, or reference it with `<img src="plate.svg">`.
  Hairlines use `vector-effect="non-scaling-stroke"`, so they stay 1 px at any size.
- **Notion / Docs** — export the SVG, then drop it in like any image block (Notion renders
  SVG at full quality; the embedded fonts load inside the SVG).
- **Print** — viewBox units are millimetres: set the SVG width to the desired physical size
  (100 % = original dimensions) and everything scales proportionally. The 1 px hairlines
  remain crisp at A3.
- **After Effects / Illustrator** — open the SVG; layers stay grouped per part
  (`<g data-part="…">`), so you can animate parts separately along the explode axis.

---

## Customising

Everything a buyer would normally want to change is a single value in a data file.

### 1 · Colours — `assets/mechanism.css` + palette in `assets/mechanism-engine.js`

Theme tokens live in two places that mirror each other:

- `:root[data-theme="vellum|blueprint|obsidian"]` in `assets/mechanism.css` — the page chrome
  (`--bg --ink --muted --rule --faint --accent --bg2`).
- `PALETTES` inside `assets/mechanism-engine.js` — the same tokens plus the **part role
  colours** (`base, light, metal, dark, brass, copper, silicon, pcb, glass, accent, gold, steel`)
  and the shading mix.

To make a fourth skin, copy the `obsidian` block in both files, change the hex values and add
a `<button data-m="theme" data-val="your-theme">` in the top bar.

### 2 · Fonts

Five `.woff2` files in `assets/fonts/`, declared in `assets/fonts.css`:

| Family | Weights | Used for |
|---|---|---|
| Chakra Petch | 500 · 600 · 700 | plate headers, part names, inspector titles |
| Onest | variable 400–700 | interface, body copy, descriptions |
| Chivo Mono | variable 400–500 | readouts, dimensions, codes, buttons |

To swap a family: replace the `.woff2` in `assets/fonts/`, update its `@font-face` in
`assets/fonts.css`, then update the three family names in `assets/mechanism-engine.js`
(search `Chakra Petch`, `Chivo Mono`). Regenerate `fonts-inline.js` from the new
`.woff2` files so SVG exports keep the new face (base64 encode each file into the
`window.MECH_FONTS_INLINE` object). All three shipped families are SIL OFL 1.1 — free to
embed in products you sell.

### 3 · Explode distance

In `assets/data/<plate>.js`, every part has `explode: [dx, dy, dz]` in millimetres at 100 %.
Increase `dz` to open the stack wider; use `dx / dy` to slide a side part (the watch crown
uses `[10, 0, 0]`). Also update the plate’s `travel` (used by the ΔZ readout and dimension)
and `dims.totalH` (overall exploded height label).

### 4 · Geometry

Parts are plain arrays of 3D polygons. The helpers on `Mech.G` cover almost everything:

```js
Mech.G.box(x0, y0, z0, x1, y1, z1)                // rectangular solid
Mech.G.extrude(Mech.G.circle(20, 48), 0, 3.2)      // any CCW 2D profile
Mech.G.annulus(0, 0, 20, 15.2, 0, 3.2, 48)         // tube / ring
Mech.G.gear(0, 0, 6, 5.3, 40, 13.2, 15.6)          // toothed wheel
Mech.G.lens(0, 0, 26, 36, 45, 0.72, 44)            // biconvex element
Mech.G.rod([0,0,70], [-62,42,70], 4.2, 16)         // cylinder between two points
Mech.G.loft(polyA, zA, polyB, zB)                  // tapered solid
Mech.tag(faces, 'accent')                          // per-face colour role
```

Every polygon is **CCW seen from +z** so extruded side walls face outward. Add a new part by
appending an object to the plate’s `parts` array (`id, code, name, lname, sub, material,
tolerance, mass, note, role, explode, anchor, side, faces`) — the index, callouts, inspector
and export pick it up automatically.

### 5 · Sheet text

`title`, `subtitle`, `desc`, `sheet`, `rev`, `scaleLabel` sit at the top of each data file and
flow into the top bar, plate file panel and SVG title block.

---

## Technical notes

- **Projection:** `sx = (x − y)·cos30°`, `sy = (x + y)·0.5 − z` (orthographic, 30° isometric).
  Units are millimetres; the `viewBox` is computed so the sheet always fills its stage.
- **Painter order:** parts render in array order (bottom → top of the assembly); faces inside
  a part are sorted by centroid depth `x + y + z`. This keeps a tall stack stable while letting
  gears and markers sit above their plate.
- **Shading:** each face is shaded by its Newell normal — `lit = 0.62·nz + 0.26·nx − 0.40·ny` —
  mixed toward white / black by the active palette (`mix` 0.42–0.55). No gradients anywhere.
- **Glass:** faces with role `glass` default to 42 % opacity and a softened stroke.
- **Responsive:** the sheet re-lays out on resize — full three-column drafting sheet ≥ 941 px,
  stacked sheet below. On narrow screens labels collapse to a single line and the viewBox
  re-centres.
- **Export:** clones the live SVG, prepends `<style>` with base64 `@font-face` rules loaded
  lazily from `assets/fonts-inline.js`, and sets `width` up to 1800 px (portrait capped at
  2400 px tall).
- **Browser support:** evergreen Chrome, Edge, Safari, Firefox (uses `ResizeObserver`,
  `pointer events`, `navigator.clipboard` with a `execCommand` fallback).

---

## License

Single commercial license — see `LICENSE.md`. In short: use the plates, engine, geometry data
and prompt pack in unlimited personal and client/commercial projects, including products you
sell. Do not resell or redistribute the kit itself (or a lightly modified copy) as a template,
kit or asset pack. Fonts remain under SIL OFL 1.1.

## Credits

- Geometry, engine, sheet design and prompts: **MECHANISM kit v1.0**
- Typefaces: **Chakra Petch** (Cadson Demak), **Onest** (Nicolas Silva / Onest Studio), **Chivo Mono** (Omnibus-Type) — all SIL Open Font License 1.1
- Projection convention: orthographic 30° isometric, after classical technical-drawing exploded views

_No tracking, no analytics, no external requests — open it offline._
