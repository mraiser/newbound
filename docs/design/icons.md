---
name: Newbound Icon Design System
description: Portable specification for the approved Newbound app, action, and facet icon family.
colors:
  graphite: "#1f242a"
  paper: "#f6f4ee"
  edge-dark: "#3b4550"
  edge-light: "#d9d2c4"
  blue-dark: "#56a3d9"
  blue-light: "#216596"
  coral-dark: "#e2725b"
  coral-light: "#ab4430"
  green-dark: "#62bd8c"
  green-light: "#27784d"
  pink-dark: "#d96ba0"
  pink-light: "#a13168"
  purple-dark: "#a78bda"
  purple-light: "#7550ac"
  mint-dark: "#38ef7d"
  mint-light: "#147f43"
  neutral-dark: "#d8dee6"
  neutral-light: "#394652"
  accent: "#f0a63c"
rounded:
  tile-path: "15.5"
---

# Newbound Icon Design System

**v1.1 · 2026-12-17.** Changed from v1.0: app tiles are **see-through**. The plate has no fill, only its 1 px outline, so the tile takes the colour of the surface it sits on (Alex's decision). The rest of v1.0 holds. The authoring kit this spec mentions (`templates/`, `tokens.json`, `verify.py`, the reference tiles) is kept outside the repo for now; its templates and `verify.py` still describe the opaque plate and need the same change.

Specification 1.0.0 · Recorded 2026-11-05 · Scope: icon assets only.

## Overview

This document preserves the Newbound icon style approved by the owner. Its visual authority is the supplied, rendered SVG family: **Newbound Icons 1.0.2**, and **Newbound App Icons — Expansion 1.0.0**. Frozen copies of both packages are in `reference/`. The expansion's four adapted identities and 24 stock options are the latest approved examples. The core set establishes the shared framing, action vocabulary, facet colors, and original product identities.

The character is calm, clear, technical, and approachable. Colored rounded line drawings sit on flat graphite or warm-paper tiles. An app's purpose is carried by a recognizable shape: a lens for Camera, a fork for Workflow, paired leaves for Raspberry Pi. Color makes the family easy to scan while the silhouettes remain distinct. Small details support the main metaphor rather than competing with it.

This is a specification for extending an existing family. Preserve approved geometry and colors unless the owner explicitly commissions a redesign. Prefer an existing identity when it already means the same thing. Camera in the expansion deliberately reuses the core Camera geometry.

**Authority order:** explicit new user instructions; approved reference SVG geometry and manifests; this specification and `tokens.json`; new interpretation. If these disagree, report the specific mismatch and preserve the approved reference pending a decision. Preview sheets help judge appearance; SVGs and generator source hold the exact geometry.

The guide distinguishes two kinds of rules:

- **Fixed:** values and construction already present in the approved files.
- **Authoring guidance:** recommendations for drawing new members so they fit. These do not justify changing approved exceptions.

This guide does not specify the whole Newbound interface, corporate logo, or Newbound Mono font. The icons must work alongside those systems without redefining them.

## Colors

### Theme surfaces and borders — fixed

| Role | Dark theme | Light theme |
| --- | --- | --- |
| App tile plate | none (see-through, v1.1) | none (see-through, v1.1) |
| App tile outline | `#3b4550` | `#d9d2c4` |
| Neutral glyph/action ink | `#d8dee6` | `#394652` |

“Dark” means an asset intended for a dark host surface: its glyph is the brighter member of the pair. “Light” means the darker ink intended for a light host surface. The glyph geometry is identical across themes. An app tile has a see-through plate: its outline, no fill. A glyph export has a transparent background.

### App identity pairs — fixed

| Family | Dark asset ink | Light asset ink | Approved expansion examples |
| --- | --- | --- | --- |
| Blue | `#56a3d9` | `#216596` | Camera, Files, Cloud, Analytics, Backup |
| Coral | `#e2725b` | `#ab4430` | App Builder, Calendar, Video, Packages |
| Green | `#62bd8c` | `#27784d` | Raspberry Pi, Messages, Smart Home, Sensors |
| Pink | `#d96ba0` | `#a13168` | Terminal, Automation, Music, Robot |
| Purple | `#a78bda` | `#7550ac` | Database, Gallery, Browser, Games |
| Mint / product green | `#38ef7d` | `#147f43` | Swirl; core OneShotLoRA |
| Neutral | `#d8dee6` | `#394652` | Notes, Library; core Application fallback |

Core manifest hue names map to expansion names as follows: `dev-neutral-blue` → blue; `html` → coral; `3d` → green; `cmd` → pink; `data` → purple; `oneshot` → mint. The aliases are historical metadata; do not rename existing files or rewrite manifests merely for consistency.

One glyph uses one identity ink. Filled details use that same ink. Do not add a second decorative hue, multicolor shading, or alternate color for each small component. Choose an existing pair for a new app and document why. Categories above are examples, not exclusive semantic assignments: purple is used for both data and media; green app identities do not mean “success.” Preserve existing assignments.

Mint is a stronger visual signal. The core OneShotLoRA mark retains its exact product geometry and color. Swirl is a separate, approved curved reference adaptation. Do not substitute either for the other. Do not automatically use mint for every new AI or developer app.

### Interaction accent — fixed

`#f0a63c` is the platform interaction/selection/focus accent. It is available as the **accent action-icon theme**. It is not an eighth decorative app-identity color. Accent actions are designed for graphite `#1f242a` and white-at-10%-opacity round-button surfaces over graphite. Calculate contrast against the composited surface, not the uncomposited white token. Keep application color and selection state separate; use the host control's selected treatment.

### Facet palette — fixed and separate

| Editor facet | Dark ink | Light ink |
| --- | --- | --- |
| HTML | `#e2725b` | `#ab4430` |
| CSS | `#56a3d9` | `#216596` |
| JavaScript | `#ead16c` | `#80620c` |
| Data | `#a78bda` | `#7550ac` |
| 3D | `#62bd8c` | `#27784d` |
| Command | `#d96ba0` | `#a13168` |

Facet colors preserve the editor's semantics. Do not generalize facet yellow into a new app palette color, or change a facet because an app uses a related hue.

### Contrast checks

Use WCAG sRGB relative luminance: linearize channels at 0.04045, weight linear channels 0.2126/0.7152/0.0722, and calculate `(lighter + .05) / (darker + .05)`. Require at least **3:1** for meaningful glyph ink against the surface the tile sits on (in dark: `--ground` #171a1e and `--panel` #1f242a; check both). The approved expansion pairs range from **4.60:1 to 11.54:1**. Exact pair measurements are in its `validation.json`. The subtle tile border is framing; do not require it to behave like the glyph foreground.

## Layout

### Coordinate systems — fixed

| Asset | Root viewBox | Authored grid | Base stroke |
| --- | --- | --- | --- |
| Transparent app glyph | `0 0 32 32` | 32 × 32 | 1.8 units |
| App tile | `0 0 64 64` | Inner glyph authored at 32 × 32 | 2.7 tile units after scale |
| Action / facet | `0 0 24 24` | 24 × 24 | 1.75 units |

The app glyph's optical center is approximately `(16,16)`; the tile center is `(32,32)`. The tile uses **`translate(8 8) scale(1.5)`** around the app glyph. Therefore `tileX = 8 + 1.5 × glyphX`, and the same for Y. The full 32-unit glyph canvas occupies tile coordinates 8–56. A typical source coordinate range of 3–29 becomes 12.5–51.5 before adding stroke extent.

The 8-unit inset belongs to the glyph canvas, not a universal minimum ink margin. Do not add another 8 units of padding inside that canvas. Do not fit each drawing independently to a different full-frame bounding box: that makes icons look inconsistent and can change stroke weight.

### Optical margins — authoring guidance

Most app paths sit near coordinates 3–29; some narrow or round forms use 4–28 or 5–27. Deliberate exceptions extend near 1–31. Stroke extends half the stroke width beyond a centerline, so include it when checking edges. The 32-unit grid is a shared coordinate system, not a requirement to make every visible shape 32 units wide.

Balance by visible ink, silhouette, and negative space. Round icons may need a different extent than rectangular ones. Off-center metaphor components, such as App Builder's lower-right gear, should balance the whole icon rather than individually snapping each part to center. Keep those corrections modest and compare against Camera, Files, Database, and Robot at the same display size.

### Display sizes

The expansion ships app tile PNGs at **32, 64, 128, 256, and 512 px**. Core app PNGs originally ship at 64, 128, 256, and 512 px. Action PNGs ship at **24 and 48 px**. The gallery demonstrates app tiles at 80 and **24 px**; review the latter at native size.

App glyphs are most comfortable at 24–32 px or larger. Small tile use needs native-size inspection; do not assume that a 512 px render proves a 16 px result. If a host needs 16 px, test it explicitly. Do not silently replace an existing glyph with a simplified small-size variant. Propose a separately named size-specific asset if needed.

SVG roots have **no fixed width or height**. The embedding component sets size. A rasterizer may add temporary dimensions to its input without adding them to the published SVG.

## Elevation & Depth

The icon assets are flat. A single subtle outline separates the plate from the host surface. There are **no gradients, shadows, long cast shadows, glossy highlights, bevels, glows, textures, or filters**. The older green reference images included long diagonal shadows and near-white plates; those are intentionally absent from the Newbound adaptations.

Tile corners are transparent outside the rounded plate. Transparent glyph exports contain no plate. Do not bake the preview page background into an asset.

## Shapes

### Stroke language — fixed

App glyph group: `fill="none"`, `stroke-width="1.8"`, `stroke-linecap="round"`, `stroke-linejoin="round"`. Explicit theme ink is assigned to the group. Filled details use `fill="currentColor"` with an explicit `color` on the parent and usually `stroke="none"` on the filled shape.

Action/facet group: base stroke **1.75** on the 24-unit grid, with round caps and joins. Action icons are monochrome. Do not resize a 32-unit app glyph into 24 units and call it an action glyph; redraw the metaphor for the smaller vocabulary. App-level Peers and action-level Peer demonstrate this distinction.

Avoid `vector-effect="non-scaling-stroke"`: the approved family scales its linework with the icon. At a 64 px tile display, the app stroke is 2.7 px; at 32 px it is 1.35 px; at 24 px it is approximately 1.01 px. A transparent app glyph displayed at 24 px also has a 1.35 px base stroke.

### Tile plate — exact template

`<rect x=".5" y=".5" width="63" height="63" rx="15.5" fill="none" …/>` (v1.1: `fill="none"`, see-through)

Its border is 1 unit on the 64-unit grid (SVG's default stroke width when omitted). The .5 centerline inset contains the stroke in the viewBox. The rectangle path radius is **15.5**; including its outer half-stroke gives an approximately **16-unit outer corner radius**. “16-radius tile” is descriptive shorthand; reproduce the actual rectangle above rather than changing the path to `rx="16"`.

### Internal geometry — authoring guidance

Use recognizable primitives: rounded windows, folders, circles, arcs, ellipses, connectors, simple polygons, and clear open paths. Internal rectangles commonly use corner radii 2–4 on the 32-unit grid. This is an observed range, not a fixed radius token for every shape.

Use one primary metaphor plus, at most, one supporting cue. A folder has a tab; a robot has an antenna and face; a builder has a window plus a gear. Small circles, short lines, and limited filled details are allowed when they survive the intended size. Leave enough negative space that neighboring strokes do not close up at 24 px. Inspect the drawing instead of enforcing a fabricated universal gap number.

Filled product marks are approved exceptions to the predominantly outlined family. The existing OneShotLoRA aperture stays exact. The expansion Swirl uses five filled, curved vanes and an open center. Do not turn all stock glyphs into filled logos to match those exceptions.

## Components

### Deliverables for each new app identity

For each stable lowercase, hyphen-separated `<id>`:

```
apps/dark/<id>.svg
apps/light/<id>.svg
glyphs/dark/<id>.svg
glyphs/light/<id>.svg
png/dark/{32,64,128,256,512}/<id>.png
png/light/{32,64,128,256,512}/<id>.png
```

The brace notation describes five separate folders. Core and expansion package layouts are both preserved; use the expansion layout for new stock app work unless instructed otherwise. Theme variants share shape and differ only in ink/plate/border. Use one source body to generate them.

Add the ID, label, primary meaning, palette family, category, and relative theme paths to the manifest. Show the icon in the local gallery alongside existing references. Keep source geometry in the generator, not solely in a graphics editor's opaque file.

`templates/app-tile-dark.svg`, `app-tile-light.svg`, `app-glyph-dark.svg`, and `app-glyph-light.svg` are complete, renderable Camera examples. Duplicate them and replace only the title, inner body, and approved palette pair. Camera's miniature highlight and 2.5-unit indicator stroke are existing local details; they are not replacements for the 1.8-unit base stroke.

### Actions and facets

Core actions use `ui/<id>.svg` as the dark default, plus `ui/dark/`, `ui/light/`, `ui/accent/`, a sprite symbol, CSS helper, and 24/48 px PNGs. The sprite and CSS masks inherit host color. A standalone `<img>` does not inherit its parent's color, so explicit themed SVGs are required. Facets use their dedicated palette and 24-unit geometry. Inspect the frozen core generator before adding either family.

### Host integration and accessibility

Choose the intended theme asset explicitly. Do not invert or recolor a whole image with a CSS filter. App tiles keep their outline but have no fill, so they, like transparent glyphs, rely on the host surface for contrast. Where a visible label names an app, use an empty alt on the decorative image. For icon-only controls, put a meaningful accessible name on the control. A 20–24 px action should sit inside an approximately 40–44 px interaction target where the host permits.

Do not rely on color alone to distinguish apps or communicate a control's state. Distinct shapes and text labels carry meaning. Host hover/focus/selected treatments belong to the interface; do not bake them into a stock app tile.

### Preservation, delivery, and source

Keep approved SVGs byte-for-byte when extending the family. Work from copies; add new filenames. Keep the core and expansion product marks separate. This guide's `reference/` copies are frozen evidence; make new work outside them. The top-level `CHECKSUMS.sha256` records the preservation baseline.

`AUTHORING.md` contains the drawing workflow, detailed checks, build instructions, and release procedure. `FUTURE-AI-PROMPT.md` is the copy/paste handoff. `tokens.json` is the machine-readable numeric/color contract. Package version numbers describe their own artifacts, not the whole Newbound product.

## Do's and Don'ts

**Do:**

- Draw original vectors within the approved grids and stroke vocabulary.
- Match the exact theme pairs, tile framing, and transform.
- Make meaning recognizable in monochrome and at 24 px.
- Compare new work with actual approved icons at equal size.
- Keep product marks exact and preserve all existing assets.
- Ship editable source, XML-valid SVGs, correctly sized PNGs, manifest, validation, and a local preview.

**Don't:**

- Use generic “modern tech icon” prompts as the specification.
- Copy an unrelated library's geometry or replace the family with emoji or font glyphs.
- Add gradients, shadows, filters, text, embedded raster images, network resources, or font dependencies to SVG assets.
- Add decorative multicolor components or white/black defaults that fail on a theme.
- Recolor a product identity for a toolbar action or selected state.
- Auto-crop/rescale each shape independently, change stroke behavior, or silently modify approved files.
- Infer trademark ownership or grant a new license. Reference adaptations and existing marks retain their respective rights; no new asset license is established by this guide.
