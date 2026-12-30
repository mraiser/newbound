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
  rose-dark: "#d96ba0"
  rose-light: "#a13168"
  violet-dark: "#a78bda"
  violet-light: "#7550ac"
  newbound-green: "#4b8c2a"
  newbound-lime: "#83bc00"
  raspberry-dark: "#e4567a"
  raspberry-light: "#c51d4a"
  mint-dark: "#38ef7d"
  mint-light: "#147f43"
  neutral-dark: "#d8dee6"
  neutral-light: "#394652"
  accent: "#f0a63c"
rounded:
  tile-path: "15.5"
---

# Newbound Icon Design System

**v1.5 · 2026-12-20 · decided by Alex.** Scope: icon assets only.

- **v1.5**: a `bell` action icon for the header's alerts bell (DESIGN.md §X.2). It's drawn in the repo's UI set, not yet in the kit (see "Actions and facets").
- **v1.4**: the Original is the Newbound mark, used for the favicon and on Login (Alex picked it on 2026-12-18). Connected N stays an icon.
- **v1.3** takes in kit 1.5.1: every tile is see-through in the kit itself, and Calls joins the catalog (42 entries, 41 designs).

- **v1.2** takes in the icon kit's 1.4.0 release: new color families, the two Newbound greens on the core apps, a raspberry pair for Raspberry Pi, 41 catalog entries and two Newbound marks. Alex settled the greens on 2026-12-18; Marc may still change them.
- **v1.1** (2026-12-17): app tiles are **see-through**. The plate has no fill, only its 1 px outline, so the tile takes the color of the surface it sits on. Since kit 1.5.0 the kit ships them that way.
- The authoring kit (`build.py`, `templates/`, `tokens.json`, `validate.py`, `verify.py`, the PNGs and the galleries) lives outside the repo, in `design/newbound-icon-design-system/` of the working copy.

## Overview

This document preserves the Newbound icon style approved by the owner. Its visual authority is the kit's current release, **1.5.1**: one catalog of 42 app entries (41 designs), 37 actions and 6 editor facets, each in a dark and a light version. Earlier releases are archived outside the kit.

The character is calm, clear, technical, and approachable. Colored rounded line drawings sit inside a thin rounded outline, on whatever graphite or paper surface holds them. An app's purpose is carried by a recognizable shape: a lens for Camera, a fork for Workflow, a raspberry for Raspberry Pi. Color makes the family easy to scan while the silhouettes remain distinct. Small details support the main metaphor rather than competing with it.

This is a specification for extending an existing family. Preserve approved geometry and colors unless the owner explicitly commissions a redesign. Prefer an existing identity when it already means the same thing.

**Authority order:** explicit new user instructions; approved reference SVG geometry and manifests; this specification and `tokens.json`; new interpretation. If these disagree, report the specific mismatch and preserve the approved reference pending a decision. Preview sheets help judge appearance; SVGs and generator source hold the exact geometry.

The guide distinguishes two kinds of rules:

- **Fixed:** values and construction already present in the approved files.
- **Authoring guidance:** recommendations for drawing new members so they fit. These do not justify changing approved exceptions.

This guide does not specify the whole Newbound interface or the fonts. It does hold the two Newbound marks as icons (below); the Original is the favicon and the logo (DESIGN.md §X.7). The icons must work alongside the interface without redefining it.

## Colors

### Theme surfaces and borders — fixed

| Role | Dark theme | Light theme |
| --- | --- | --- |
| App tile plate | none (see-through, v1.1) | none (see-through, v1.1) |
| App tile outline | `#3b4550` | `#d9d2c4` |
| Neutral glyph/action ink | `#d8dee6` | `#394652` |

“Dark” means an asset intended for a dark host surface: its glyph is the brighter member of the pair. “Light” means the darker ink intended for a light host surface. The glyph geometry is identical across themes. An app tile has a see-through plate: its outline, no fill. A glyph export has a transparent background.

### App identity pairs — fixed

| Family | Dark ink | Light ink | Apps |
| --- | --- | --- | --- |
| Newbound dark green | `#4b8c2a` | `#4b8c2a` | Development, Peers, Security, Terminal |
| Newbound lime | `#83bc00` | `#4b8c2a` | Agent, Browser |
| Blue | `#56a3d9` | `#216596` | Camera, Files, Calls, Peerchat, Messages, Cloud, Mail, Backup |
| Coral | `#e2725b` | `#ab4430` | Automation, App Builder, Workflow, Calendar, Maps, Smart Home, Sensors, Robot, Wallet, Packages |
| Rose | `#d96ba0` | `#a13168` | Music, Video, Gallery, Games |
| Violet | `#a78bda` | `#7550ac` | Nebula, Atlas, Database, Analytics, Swirl |
| Neutral | `#d8dee6` | `#394652` | Application (fallback), Notes, Library |
| Raspberry | `#e4567a` | `#c51d4a` | Raspberry Pi |
| OneShot mint | `#38ef7d` | `#147f43` | OneShotLoRA (and Gudrun, its alias) |

One glyph uses one identity ink. Filled details use that same ink. Do not add a second decorative hue, shading, or alternate color for each small component. Choose an existing family for a new app and say why. Families are groupings, not meanings: a green app icon does not mean "success" (that is `--good` in the interface).

**Exceptions, each on purpose:**

- **Applications** is the four-color hub: top-left square blue, top-right coral, bottom-left violet, the plus rose.
- **The Newbound greens** are the original 2023 brand greens. Lime reads well on graphite but not on paper (2.3:1), so light assets use the dark green instead. Never give a light-theme tile a dark plate to keep the lime.
- **The two Newbound marks** are kept as separate choices. *Connected N*: an upright N, a path from (7,25) through (7,7) and (25,25) to (25,7), with 2.5-radius rings at (7,7) and (25,25), no orbit; dark-green line with lime rings on dark, dark green throughout on light; the line breaks at the rings instead of being hidden by a patch in the surface color, and the rings are unfilled. *Original*: the 2023 favicon redrawn as a vector, the dark-green stroke with the lime wave-arrow on dark, all dark green on light. The original 32 px `favicon.ico` is kept in the kit's `reference/`. **The Original is the Newbound mark** (picked by Alex on 2026-12-18): Newbound's `favicon.ico` (16, 32, 48), `favicon.svg` (the dark variant on dark browser themes, the light one on light) and the home-screen icons are drawn from it, and it sits beside the wordmark on Login.
- **OneShotLoRA** keeps its exact aperture, colors and exports. Gudrun is the same mark under a second file name, not a second design.
- **Raspberry Pi** uses our raspberry pair: `#c51d4a` on paper and the lighter `#e4567a` on graphite.
- The jade pair `#62bd8c` / `#27784d` is no longer an app color. It stays as the 3D facet color.

**Apps in Newbound and their icons:**

| App | Icon id | Note |
| --- | --- | --- |
| Applications | `applications` | |
| Development | `development` | |
| Peers | `peers` | |
| Security | `security` | |
| Agent | `agent` | |
| Nebula | `nebula` | |
| Camera | `camera` | |
| Files | `files` | |
| Atlas | `atlas` | |
| Peerchat | `peerchat` | |
| Automations | `automation` | |
| Calls | `calls` | Blue handset with two arcs (kit 1.5.0). |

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

Use WCAG sRGB relative luminance: linearize channels at 0.04045, weight linear channels 0.2126/0.7152/0.0722, and calculate `(lighter + .05) / (darker + .05)`. Require at least **3:1** for meaningful glyph ink against the surface the tile sits on (in dark: `--ground` #171a1e and `--panel` #1f242a; check both, and black #000000 where an icon sits on the Peers canvas). In light, check against `--paper` #f6f4ee. Current pairs: on dark, **3.78:1** (Newbound dark green on `--panel`) to **12.89:1** (neutral on `--ground`); on paper, **3.76:1** (dark green) to **8.79:1** (neutral). The dark green is the faintest ink in both themes, so new core-app icons need a clear, open silhouette. The kit's `validation.json` holds every measurement. The subtle tile border is framing; do not require it to behave like the glyph foreground.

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

The kit ships app tile PNGs at **32, 64, 128, 256, and 512 px**. Action PNGs ship at **24 and 48 px**. The gallery demonstrates app tiles at 80 and **24 px**; review the latter at native size.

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

Filled product marks are approved exceptions to the predominantly outlined family. The OneShotLoRA aperture and the Original Newbound mark stay exact. Swirl uses five filled, curved vanes and an open center. Do not turn all stock glyphs into filled logos to match those exceptions.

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

The brace notation describes five separate folders. There is one catalog layout. Theme variants share shape and differ only in ink/plate/border. Use one source body to generate them.

Add the ID, label, primary meaning, color family, resolved theme colors, and relative theme paths to the manifest. Aliases are explicit (`gudrun.aliasOf = oneshotlora`) and not counted as extra designs. Show the icon in the local gallery alongside existing references. Keep source geometry in the generator, not solely in a graphics editor's opaque file.

`templates/app-tile-dark.svg`, `app-tile-light.svg`, `app-glyph-dark.svg`, and `app-glyph-light.svg` are complete, renderable Camera examples. Duplicate them and replace only the title, inner body, and approved palette pair. Camera's miniature highlight and 2.5-unit indicator stroke are existing local details; they are not replacements for the 1.8-unit base stroke.

### Actions and facets

Core actions use `ui/<id>.svg` as the dark default, plus `ui/dark/`, `ui/light/`, `ui/accent/`, a sprite symbol, CSS helper, and 24/48 px PNGs. The sprite and CSS masks inherit host color. A standalone `<img>` does not inherit its parent's color, so explicit themed SVGs are required. Facets use their dedicated palette and 24-unit geometry. Inspect the kit's `build.py` before adding either family.

**`bell`** (v1.5, 2026-12-20) is the alerts bell in the header (DESIGN.md §X.2), shown at 18 px like search. It was drawn for the repo's set in `data/app/_ASSETS/icons/ui/` (`dark/`, `light/`, `accent/` and a sprite symbol), to the same rules: 24 grid, 1.75 stroke, round caps and joins, `#d8dee6` dark, `#394652` light, `#f0a63c` accent. A bell with a short stem on top, straight sides that curve out to a flat lip, and a separate bar for the clapper; its ink spans about 2–22, like settings. Geometry: `M12 2.75V4M5.5 10.5a6.5 6.5 0 0 1 13 0v3c0 2.5 2 4.5 2 4.5h-17s2-2 2-4.5Z` and `M10 21h4`. It isn't in kit 1.5.1: copy it into the kit's next release so the kit stays the source.

**`file`** (2026-12-29) is a file in a list where rows are different kinds (Files' folders and files, §X.22), beside `folder`. It is the drawing Files used for its own rows, moved into the kit's set in `data/app/_ASSETS/icons/ui/` (`dark/`, `light/`, `accent/` and a sprite symbol), to the same rules: 24 grid, 1.75 stroke, round caps and joins, `#d8dee6` dark, `#394652` light, `#f0a63c` accent. A page with a folded top-right corner; its ink spans about 6–18 across and 3–21 down, narrower than `folder` (3–21 by 4–20), as a page is. Geometry: `M6 3h8l4 4v14H6Z` and `M14 3v4h4`. It isn't in kit 1.5.1: copy it into the kit's next release so the kit stays the source.

### Host integration and accessibility

Choose the intended theme asset explicitly. Do not invert or recolor a whole image with a CSS filter. App tiles keep their outline but have no fill, so they, like transparent glyphs, rely on the host surface for contrast. Where a visible label names an app, use an empty alt on the decorative image. For icon-only controls, put a meaningful accessible name on the control. A 20–24 px action should sit inside an approximately 40–44 px interaction target where the host permits.

Do not rely on color alone to distinguish apps or communicate a control's state. Distinct shapes and text labels carry meaning. Host hover/focus/selected treatments belong to the interface; do not bake them into a stock app tile.

### Preservation, delivery, and source

Keep approved SVGs byte-for-byte when extending the family. Work from copies; add new filenames. `shape-baseline.json` checks the approved geometry and `oneshot-baseline.json` the exact OneShot exports. The top-level `CHECKSUMS.sha256` records the delivered files; a deliberate change means a new release with new checksums.

`AUTHORING.md` contains the drawing workflow, detailed checks, build instructions, and release procedure. `FUTURE-AI-PROMPT.md` is the copy/paste handoff. `COLOR-GUIDELINES.md`, `color-policy.json` and `tokens.json` are the machine-readable color contract. Package version numbers describe their own artifacts, not the whole Newbound product.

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
