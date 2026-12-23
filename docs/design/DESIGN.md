# Newbound platform design spec

**v1.12 · 2026-12-24 · decided by Alex (UI owner)**

This is Newbound's design standard: what we build and what we ship. Anyone running Newbound can restyle their own install however they like; this is the default.

It extends [`bench.md`](bench.md), the *Shelf & Bench — Frontend Design Specification* v1.5 (2026-07-24), the first-iteration spec for the Dev app, written with Claude. That stays the base. Icons follow [`icons.md`](icons.md).

## TL;DR

- The bench spec covers Development only. This adds **Part X: every app**, so all 12 apps share one header, one stylesheet and one set of components.
- Everything in Part X is decided: the doc *Newbound UI and brand spec: decisions* (2026-12-16/17) and three rounds of mockups. Nothing is left marked Proposed.
- Nine places change the bench spec on purpose. They're listed first.
- **Marc's concerns are left alone:** the Dev app's UI isn't changed, the 3D apps stay 3D, and the spheres aren't touched. The Newbound greens are set for the icons only (§X.7).
- The code follows in small PRs, one phase each (§X.15).

## What changes in the bench spec

| § | The bench spec says | Now | Why |
|---|---|---|---|
| 3.2 | `⬡ newbound` wordmark at the left of the bar, click → Shelf | Every app: ⌂ + app title. The wordmark is plain lowercase `newbound`, on the Login screen only. No ⬡ anywhere. | You always know which app you're in. Neither of us remembered choosing the ⬡; it shipped as "⬡home" for three days in August. |
| 3.2 | Bar order: wordmark, breadcrumb, jump search, drawer toggles, `?` | The order in §X.2, used by every app, Dev included | One header everywhere |
| 3.2 | `?` reopens the intro overlay; drawer toggles `▤ session` and `✦ agent` in the bar | `?` opens the app's docs (the intro is reachable from there). Dev keeps its two drawer toggles, in the header's toggle slot (§X.2). | `?` means the same thing in every app |
| 3.2 | "No left sidebar" | Stays for Dev's Bench. Other apps may have a side list below the header (§X.4). | Files, Calls, Peerchat and Agent are list-and-detail apps |
| 5.3 | System stacks only, no webfont; display face is the Futura stack, weight 500 | Fonts may ship from the store (Newbound Mono already does). Display face: **Newbound Sans**, a font we make. Until it ships: system sans 16/500. Mono labels 11 px instead of 10. | The Futura stack looks different on every OS, and plain sans on a Pi. 10 px labels are hard to read. |
| 5.4 | No native `<select>` | Native `<select>` is allowed | Already themed dark by `color-scheme`, and accessible on every OS for free |
| 5.4 / 5.7 | 2 px amber focus ring on everything | The ring is for the **keyboard only** (`:focus-visible`): Tab shows a 2 px amber ring on everything you can click, and the main button also fills amber. A mouse click shows no ring. Text fields keep the ring on click too. | A click leaving a ring looked noisy. The first fix, the hover look (2026-12-17), is 1.11:1 and fails WCAG; keyboard-only keeps clicks clean and passes (7.6:1). Alex, 2026-12-18. |
| 5.5 vs 5.3 | Lowercase mono labels (§5.5) vs uppercase mono labels (§5.3) | Sentence case for titles, buttons, tabs and dialogs. UPPERCASE only for small mono section labels. Lowercase for platform object names. | The two sections contradicted each other. Sentence case is what Google and Microsoft use. |
| 5.2 | `--danger` for destructive actions | Add `--danger-text: #E08585` for red text. `--text-faint` only for disabled states and decoration, never readable text. | `--danger` is 3.6:1 as text and `--text-faint` is 3.0:1; both fail AA |

Everything else in Parts II and V holds for every app: the principles P1–P5, paper vs graphite, the tokens, amber = interaction, mono names, the shadow rule, motion, §5.6 destructive actions and the rest of §5.7.

---

## Part X — Every app

### X.1 Page skeleton

Every app page is built from these parts, top to bottom:

1. **Header** (§X.2), 52 px, full width. Always there.
2. **Side list** (§X.4), only for list-and-detail apps, below the header.
3. **Content** (§X.5), with a width set by the kind of page.

Full-screen 3D apps (Peers, Atlas) follow §X.6 instead.

### X.2 Header

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│ ⌂  Automations ▸ All  Runs  Vault     [+ New automation] [Search /] ◐ Show details ⚙ ? ┊ 🔔 │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
  left: home · title · path or tabs     right, from the edge in: 🔔 · line · ? · ⚙ · Show details · search · page action
```

- **Size:** 52 px tall, full window width, `--panel` background, 1 px `--line` underneath.
- **⌂ home:** a 32 × 32 px button, 16 px from the left edge, centred top to bottom. Label "All apps". It opens the Applications home.
- **Title:** 12 px after ⌂, 16/500 in the display face (§X.8).
- **Path:** after the title comes ▸, then the tabs (§X.3). The **last item in the line is white**; everything before it is `--text-dim`. With tabs, the active tab is last. With no tabs, the title itself is last, so it's white.
- **Opened item:** opening one thing (an automation, a user, a recording) replaces the tabs with its name: `⌂ Automations ▸ Daily backup`. Each grey step is a link back. After the title, at most two steps. In Dev the title is "Development" and the steps are the bench breadcrumb in mono, `gudrun ▸ job_card` (a command stays a suffix of its control, per P1). Clicking the title opens the Shelf.
- **Right side, from the edge in:**
  1. **The bell** (🔔): alerts from every app on this device, in one list (§X.12). It's Newbound's, not the app's. Admin sessions only, since only they get alerts; anyone else gets no bell and no line.
  2. **A line**, 1 × 20 px in `--line`, centred top to bottom. It keeps the app's own controls apart from the Newbound-wide one.
  3. `?` — opens this app's docs. In every app.
  4. ⚙ — this app's settings (§X.12). In every app that has any.
  5. **Show details** switch (§X.13). In every app, in this spot. It shows the ⓘ buttons; on a page with nothing to explain it stays, dimmed.
  6. **App toggles**, only in Dev: its `▤ session` and `✦ agent` drawer toggles.
  7. **Search**, only if the app has one. It opens with `/`; Dev's jump keeps `⌘K` as well.
  8. **Page action**, only if the app has one: at most one button. It's the main button style (§X.10).
- **The bell's badge:** a coral count on the bell's top right, for alerts newer than this browser last saw (§X.7). Opening the bell clears it. At 0 it's hidden.
- **Nothing in the centre.** Gaps: 12 px on the left side, 8 px on the right, the line included.
- **No ⋮ in the header.** Settings and rare actions go behind ⚙. The one frequent action is the page action. Controls that change the current view sit on the view itself (Atlas's Side view and Show as a list go next to its Lens bar). A ⋯ on a *card or row* is still fine (bench §5.6, the app tiles).
- **Code:** one shared control, `app:header`, used the same way as `app:home` today. Each app passes its title, tabs, page action, search and docs link. No app draws its own header. The bell is the one thing an app doesn't pass: the header shows it by itself whenever this session gets alerts.
- **Narrower windows:** under 1024 px the search box becomes a search icon. Under 760 px (phones, §X.15: the one breakpoint) the tabs move into their own row under the header, the page action keeps only its icon, and Show details keeps only its switch. ⌂, `?`, ⚙, the bell and the 16 px edges never move; a long title shortens with "…" first.

### X.3 Tabs

- They sit in the header, after the title and ▸.
- Sentence case, 14/500. The active tab is `--text` with a 2 px amber line on the header's bottom edge; the others are `--text-dim`, turning `--text` on hover.
- Up to about 5 short tabs. If an app needs more, they move to their own 40 px row directly under the header, in the same style.
- Tabs are always at the top, never at the bottom.
- A tab that shares the app's name is renamed (Automations' "Automations" tab becomes "All").

### X.4 Side list

For list-and-detail apps: Files, Calls, Peerchat and Agent. Atlas's layers list is the same component, see-through (§X.6) and 220 px wide.

- It sits **below** the full-width header, so ⌂, the title, ⚙ and `?` stay where they are in every app.
- 280 px wide, `--panel`, 1 px `--line` on its right.
- A search field on top if the list can grow long.
- Rows are 40 px. The selected row gets `--panel-2` and a 2 px amber bar on its left edge.
- **Chat lists** (Peerchat) use 56 px rows on two lines: a 36 px avatar, the name over the last message, and the time over the unread count at the right. The last message is what people scan a chat list for.
- Section labels are small UPPERCASE mono (§X.9).
- Row layout (already shared by Files, Calls and Peerchat): status dot (§X.14), name, meta in `--text-dim`, time in mono at the right.
- **Phones (under 760 px):** the list becomes the app's first page. Tapping an item opens it full screen, and the path is the way back: `⌂ Peerchat ▸ Marc`.

### X.5 Content width and alignment

| Kind of page | Width | Placement |
|---|---|---|
| Forms, settings, reading | 860 px | centred |
| Galleries (Applications home, Dev's Library) | 1056 px | centred |
| Tables, maps, video, canvases | full width | 24 px from each edge |

- With a side list, the content area starts after the list and these widths apply inside it.
- Body text wraps at about 62 characters (bench §5.3).
- Buttons that finish a form sit at its bottom right, inside the column.
- **Page heading:** one per page, on its first view only (never in drawers or popovers): 20/500, then 4 px, then one line in 13 px `--text-dim` saying what the page is for, then 20 px before the content. It sits 24 px below the header, on the content's left edge.
- Tables, lists and headings share one left edge: a table's first column has no left padding.

### X.6 Full-screen 3D apps

- **Atlas:** the standard header and side list, **see-through** over the map: `--glass` with a 14 px blur, and a `--glass-edge` border instead of `--line`. The map fills the whole window behind them. It gets the bell like any header.
- **Peers:** fully 3D, no bar. ⌂ + title float top-left, and Show details, ⚙, `?`, the line and the bell float top-right, in exactly the spots they have in a normal header. The bell ends the right plate, and its panel opens under the plate, right edges lined up. Each group sits on a small see-through plate, the same material as Atlas's bars. After the title comes a pill with the online count, "● 3 of 6 online" (§X.14 pill): it's about the whole app, so it sits with the app's name, not with the controls on the right.
- Browsers without `backdrop-filter` get solid `--panel` plates (`@supports not (backdrop-filter: blur(1px))`).
- **Peers canvas:** pure black (`--canvas-3d`, `#000000`) with the floor grid in Newbound dark green (`--grid-3d`, `#4B8C2A`). It's the one place black is allowed (§X.7): on graphite the scene looked washed out. Atlas's map keeps its own look.
- **Moons (Peers):** small spheres round a peer's orb, one for each add-on that has something to show.
  - Each moon takes **its app's icon colour** (`icons.md`, app identity pairs, dark ink), never amber: Chats blue `#56A3D9`, Camera blue `#56A3D9`, Files blue `#56A3D9`, Fillmore mint `#38EF7D` (until Fillmore has its own icon). Moons from the same colour family share a colour; their icons tell them apart.
  - **The Alerts moon is gold**, `--moon-alerts-gold: #F4C430`, with a bell: Alerts has no app, so it has no app colour. Gold is for this one moon. It isn't amber (`--accent`, "you can act here") or the relay orb's khaki.
  - The **app's icon** sits on the moon, facing you, in dark ink (`--ground`), about half the moon's width: the simple 24-unit outline, not the detailed tile glyph, which breaks up at moon size. 6.3:1 on blue, 11.5:1 on mint, 10.6:1 on gold.
  - A **count badge** at the moon's upper right carries the number, and never covers the icon: the number on a dark shade of the moon's colour (the colour × 0.2), with a thin ring and the number in the moon's colour, 6.0–9.5:1. The Alerts moon's count is the red count (§X.14). Low disk: the number in `--danger-text`. A recording camera shows a red dot (`--danger`) in its badge instead of a number.
  - Colour is never the only signal: the icon says what the moon is, the badge says how many. "Not shared" (lock) and "+N" (more) moons are grey stone.
  - Orbs, their labels and the Nebula lines are Marc's and don't change.
- **This device (Peers):** a card bottom-left on the glass plate, 380 px wide in both states so it never jumps.
  - **By default, values only:** the device name (20/500 in `--this-device`, lime, 7.9:1 on the plate), the device ID right under it (13 px mono, `--text-dim`, with a copy button), then each address on its own line, the ports as "4243 · 5773", and three icon buttons: My code, Add device, Update all. Hovering a value names it.
  - **With Show details:** the same card gains its titles: "This device" above the name, "ID" before the ID, "Home network", "Nebula" and "Ports" before the values, and the words on the three buttons.
  - "Home network" is the LAN address; "Nebula" shows only when the device is on a Nebula network. Docker and link-local addresses aren't shown.
  - The online count is not on the card (see the title pill above).

### X.7 Colour

- Colours come only from `app.tokens`: bench §5.2, plus the ones it already has (`--line-soft`, `--accent-dim`, the facet hues, `--good`, `--danger`).
- **Add** these, so no app needs a raw value: `--on-accent: #1A1408` (text on amber), `--accent-tint: rgba(240,166,60,.10)` and `--danger-tint: rgba(193,90,90,.12)` (hovers), `--glass: rgba(31,36,42,.62)` and `--glass-edge: rgba(255,255,255,.07)` (§X.6).
- **Add** `--danger-text: #E08585` (5.85:1 on `--panel`) for error messages and danger button labels. `--danger` stays for outlines and fills.
- **No warning colour.** A warning is words with ⚠ in front, in `--text` (not `--text-dim`, so it isn't missed). Only errors are red (`--danger-text`). Amber stays "you can act here" and is never a warning. No app adds a yellow or orange of its own (the gold Alerts moon in Peers, §X.6, is Newbound's own, not an app's).
- **Add** `--scrim: rgba(23,26,30,.7)` (`--ground` at 70%): the backdrop behind a phone sheet (§X.12). Nothing uses raw black for it.
- `--text-faint` is for disabled states, dividers and decoration only. Readable text uses `--text-dim` or brighter. Placeholders use `--text-dim`.
- **Wallpapers** that ship with an app (Peerchat's Dusk, Lake and Pine) are pictures, like a photo, and keep their own colours. Everything drawn on top of them uses tokens and the glass plate.
- **Paper** (`--paper`, `--ink`) is only for the user's own content: Dev's control cards, file previews, flow nodes. Everything else is graphite.
- No pure black, except the Peers canvas (§X.6): other canvases and video backgrounds use `--ground`.
- **Add** `--canvas-3d: #000000` and `--grid-3d: #4B8C2A` for the Peers scene, `--this-device: #83BC00` for your own device's name in Peers, and the moon colours as `--moon-alerts`, `--moon-alerts-gold`, `--moon-chats`, `--moon-camera`, `--moon-fillmore`, `--moon-files` (§X.6). `--moon-alerts: #E2725B` stays coral: it is the bell's colour (below), not a moon's.
- **The alert badge** on the bell (§X.2) is `--moon-alerts` with `--ground` text, 5.6:1. 16 px tall, 4 px sides, 11/500, with a 2 px ring in the colour behind it so it stands off the bell. It's 2 px smaller than a count (§X.14) because it sits on the corner of a 32 px button. Above 9 it says "9+"; at 0 it's hidden. **Coral means alerts**: the bell's badge and the unread dots in its list. The one exception is the Alerts moon in Peers, which is gold (§X.6). Amber still means "you can act here" (§X.10).
- **Avatar colours:** eight muted pairs, a circle colour and a name colour, kept away from amber (selection) and red (danger). A person's colour is a hash of their peer id, mod 8. Only avatars and the sender's name in a group chat use them. Initials on the circle (`--text`) are 5.4–7.6:1; names on `--panel`/`--panel-2` are 5.0–9.3:1.

  | Token | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
  |---|---|---|---|---|---|---|---|---|
  | `--avatar-N` (circle) | `#3C4C5D` | `#3C3E5D` | `#4A3C5D` | `#5D3C5B` | `#5D3C44` | `#5D423C` | `#3C5D3C` | `#3C5D55` |
  | `--avatar-N-text` (name) | `#90B2D5` | `#9096D5` | `#AD90D5` | `#D590CF` | `#D590A1` | `#D59E90` | `#90D590` | `#90D5C4` |

- **The Newbound greens** are dark green `#4B8C2A` and lime `#83BC00`, the 2023 brand colours. They belong to the icons: Development, Peers, Security and Terminal are dark green; Agent and Browser are lime on graphite and dark green on paper; the two Newbound marks use both ([`icons.md`](icons.md) v1.4). Decided by Alex on 2026-12-18; Marc may still change it. In the interface they are not tokens, except two places in Peers: the floor grid (`--grid-3d`) and your own device's name (`--this-device`, lime, meaning "this one is you"). A green state (online, success) still uses `--good`.
- **The Newbound mark is the Original** (Alex picked it on 2026-12-18): the 2023 favicon redrawn as a vector, dark green with the lime wave-arrow on graphite, all dark green on paper ([`icons.md`](icons.md)). It is the favicon (`favicon.ico` at 16, 32 and 48 px, and `favicon.svg`, which follows the browser's light or dark theme), the home-screen icons (180, 192 and 512 px on a graphite plate) and the mark beside the wordmark on Login. Connected N stays in the kit as an icon.
- **The spheres** are Marc's; nothing here changes them.

### X.8 Type

| Role | Face | Size / weight | Use |
|---|---|---|---|
| Display | **Newbound Sans** | 16 / 500 | App titles |
| Wordmark | same face | 26 / 500, letterspaced .06em, lowercase | Login screen only, with the Newbound mark beside it (§X.7) |
| Body | Newbound Sans (`--sans`) | 14 / 400, line height 1.5 | Text and descriptions (buttons: §X.10) |
| Mono | Newbound Mono (`--mono`) | as needed | Platform object names, IDs, code, data, small labels |

- `body` sets the font in both `app.tokens` and `app.ui`, so nothing falls back to Times New Roman. Buttons and form fields inherit it, so nothing renders in Arial.
- **Size scale:** 11, 13, 14, 16, 20, 26 px, and no others (today there are 15). 11 for mono labels; 13 for buttons, fields, labels, list rows and help text (colour tells labels and help apart); 14 for body and tabs; 16 for app and drawer titles; 20 for a page heading; 26 for the wordmark.
- **Weights:** 400 and 500, and no others. The one exception is bold that people write themselves (`<strong>` in chat messages, docs and notes), which uses 700. Names, titles and counts use 500, never 600 or 700.
- **Avatar initials** are off the size scale: they're part of the picture, sized to the circle at 40% of its height (the circle is a size container, the initials `font-size: 40cqh`), Newbound Sans 500.
- **Big emoji:** a message that is only emoji (up to three) shows them at 48 px. Like avatar initials they're a picture, not text, and the only other size off the scale.
- The bench rule holds: things that *name* a platform object are mono; things that *explain* are sans.
- **Newbound Sans:** made with ChatGPT, the way Newbound Mono was made, and shipped from the store so it looks the same on Linux, macOS, Windows and a Pi. Three files: Regular (400) and Medium (500) for the UI, Bold (700) for people's own bold text. Since Newbound Sans 0.4.0 and Newbound Mono 0.7.0, both cover Western and Central European Latin (Latin-1, Latin Extended-A, and Romanian ș ț), so names like Łódź, Dvořák or Ștefan draw in our fonts. Other scripts (Greek, Cyrillic, Vietnamese and the rest) fall back to the system font. The licence of Newbound Sans is decided together with Newbound Mono's, which is still TBD.

### X.9 Words

- **Sentence case** for titles, buttons, tabs, menu items and dialog titles: "Camera settings", "Create user".
- **UPPERCASE** only for small mono section labels: 11 px, letterspaced .14em, `--text-dim`.
- **Lowercase** for platform object names, in mono: `job_card`, `peer`.
- Labels say what happens: "Create user", not "OK"; "Delete automation", not "Confirm".
- Prose follows the Newbound docs voice guide. Bench §5.5 rules on naming the real mechanism still apply.
- **Renamed concepts** (agreed by Alex and Marc): Shelf → **library** (`libs` in code), Bench → **controls** (`ctls` in code), Root → **project**. Marc is working out the details with Claude; until that rename lands, `bench.md` and this guide still use the old words.

### X.10 Buttons

| Kind | Normal | Hover | Keyboard focus | Disabled |
|---|---|---|---|---|
| **Main** | amber outline, amber text | faint amber tint | amber fill, dark text, 2 px amber ring | faded outline (45%) |
| **Secondary** | `--panel-2` fill, `--line` border | `--panel-3` | 2 px amber ring | 45% |
| **Quiet** | text in `--text-dim`, no border | `--text`, `--panel-2` fill | 2 px amber ring | 45% |
| **Danger** | `--danger` outline, `--danger-text` label | faint red tint | 2 px amber ring | 45% |

- All buttons: 32 px tall, 14 px side padding, 8 px corners, 13/500 in the body font. The 14 px is on purpose: it's the one padding off the spacing scale (§X.14).
- At most one main button per screen or dialog, on the right.
- Danger follows bench §5.6, with its label in the body font, sentence case, like every button: never next to the main button, and an inline type-the-name confirm, not a pop-up.
- **Icon buttons** (⌂, ⚙, `?`, ✕) are buttons too, with the same focus ring.
- **Focus is for the keyboard.** Buttons, icon buttons, tabs, switches, checkboxes and list rows get a 2 px amber ring on `:focus-visible` only, 2 px outside buttons, switches and checkboxes, inside tabs and list rows (they fill their bar); a mouse click shows none. The ring says where the keyboard is; the main button's amber fill says what Enter does. 7.6:1 on `--panel`. A white ring was the other candidate (15.6:1); amber keeps one colour for "you can act here".

### X.11 Forms

- Fields: 32 px tall, `--ground` fill, 1 px `--line`, 8 px corners, 13 px text.
- The label sits above the field in 13 px `--text-dim`. The line under the field, also 13 px `--text-dim`, holds only a rule the value must follow or what a change does ("Saving restarts recording."). Explanations go in the field's ⓘ (§X.13).
- Native `<select>` is allowed. Native date and colour pickers stay banned (bench §5.4).
- Fields keep the 2 px amber focus ring, on click too.
- **Rules a value must follow** ("lowercase letters, digits and _ only") are a help line under the field, always shown and linked with `aria-describedby`. Never only in the placeholder (it vanishes as you type) and never inside an ⓘ. An error message points at the same line.
- **Checkbox or switch:** a checkbox waits for a button; a switch acts at once.
  - A **checkbox** is a choice that happens when you press Save, Run or Delete: "Don't ask again", "Delete the recordings too", ticking rows for one action.
  - A **switch** changes something the moment you flip it, with no Save: Show details, an automation's Active, each kind in Alert settings.
  - The test: if a button has to make it happen, it's a checkbox; if flipping it makes it happen, it's a switch.
  - Picking one of several is neither: a native `<select>`, or tabs for views.
  - **Show details:** when one needs explaining, its ⓘ comes 6 px after its words (§X.13), so words with an ⓘ stay on one line. In a table, the ⓘ goes on the column heading, not on every row. What a change does stays on screen, never inside the ⓘ.

**Checkbox**

- **Anatomy:** a 16 × 16 px box with 4 px corners, 8 px, then its label in 13 px `--text`. The whole thing is one `<label>` round a native `<input type="checkbox">`, so a click on the words ticks it too. The row is 32 px tall, the height of a button or field, so it lines up with them.
- **Off:** `--ground` fill, 1 px `--text-dim` edge (5.1:1 on `--panel`). **On:** `--accent` fill and edge (7.6:1), a check mark in `--on-accent` (8.9:1). **Mixed** (a "select all" with only some rows ticked): the same as on, with a dash for the check.
- **Hover:** the edge turns `--text`. **Keyboard focus:** the 2 px amber ring, 2 px outside the box only (§X.10). **Disabled:** box and label at 45%, with the reason on screen (§X.13).
- **Lines:** the box is centred on the label's first line. A label that wraps runs on under its own first word, not under the box. A help line, 13 px `--text-dim` and linked with `aria-describedby`, starts at the label's edge, 24 px in.
- **Error** (a box you must tick to go on): a `--danger` edge (3.6:1), the message in `--danger-text` on the help line, `aria-invalid`. Deleting is never a must-tick box: it stays the type-the-name confirm (§X.12).
- **Groups:** several checkboxes about one thing sit in a `<fieldset>` whose `<legend>` looks like a field label. The rows stack with no gap between them.
- **Keyboard:** Tab reaches it, Space ticks it, Enter submits the form as usual. Screen readers get the native checkbox: its label, then checked, not checked or mixed.
- **Phones (under 760 px):** no change. The 32 px row is already a big enough target.
- **Code:** `app.ui`'s `.plaincheckbox` takes this look; its 3 px corners and `--text-color-light` edge go.

**Switch**

- **One look for every switch**, Show details included: a fully round 28 × 16 px track with a 10 px knob, inside a button 32 px tall with 6 px sides. The button is the target, not the track: 40 × 32 px even with no words.
- **Off:** `--panel-3` track, 1 px `--text-dim` edge (5.1:1), `--text-dim` knob on the left. **On:** `--accent-dim` track and edge (4.0:1), `--on-accent` knob on the right (4.6:1), the same dark mark as a ticked checkbox. The filled track says "on"; the knob's side says it again.
- **Hover:** `--panel-2` behind the button, label `--text`. **Keyboard focus:** the 2 px amber ring, 2 px outside the button. **Disabled:** `aria-disabled`, label `--text-faint`, the track at 50%, and the reason on screen (§X.13). Hover changes nothing on a disabled switch.
- **Its label says what it turns on and never changes:** "Show details", "Active", "Motion alerts". No On/Off words that flip; the knob shows the state.
- **On its own** (the header, a toolbar, a form) the switch comes first, then 8 px, then its label in 13 px `--text-dim`, like Show details.
- **In a list of settings** (Alert settings, a list of automations) the label starts the 40 px row in 13 px `--text`, and the switch ends it: the track's right edge sits on the row's right edge, not the button's padding.
- **In a table** it has its own column and no words of its own: its name is the row's name (`aria-label="Daily backup"`).
- **It applies at once:** no Save, no "Saved" toast. If saving fails, it flips back and says why on one line under it in `--danger-text`. What the change does stays on screen next to it ("Runs every day at 02:00.").
- **Keyboard:** Tab reaches it; Space and Enter flip it. Screen readers: `<button role="switch" aria-checked>`, named by its label, so it reads "Active, switch, on".
- **Phones (under 760 px):** a switch keeps its words. Only Show details in the header drops them (§X.2).
- **Code:** `app.ui`'s old `.switch` (36 × 14 px, a 20 px knob, raw colours) takes this look. Pages move to the shared one as each app comes onto the standard (§X.15).

### X.12 Dialogs and settings

Which kind to use depends on the size of the content:

| Content | Opens as |
|---|---|
| Up to ~4 fields, or one choice | A popover **where you clicked**, anchored to the button (Marc's idea) |
| Longer forms, or editing a whole record | A **right-hand drawer**, 420 px, full height below the header, non-modal (bench §5.7) |
| Deleting | An **inline type-the-name confirm** (bench §5.6). No pop-up. |
| Alerts (the bell, §X.2) | One **popover with two pages**, Alerts and Alert settings, ← between them. The one exception to the rows above |

- **The bell's panel** holds a long form, Alert settings, in a popover on purpose: everything about alerts stays in one place, and swapping between a list and a drawer looked sloppy (Alex, 2026-12-20). It's anchored under the bell, 380 px wide and `min(560px, 100% − 64px)` high, and keeps that size on both pages, so nothing jumps. The list and the settings scroll without a scrollbar (wheel, touch and keys still work). On phones it's a full-width sheet from the bottom, 80 % high.
- Only one is open at a time. Clicking its button again closes it.
- Every one has a sentence-case title ("Camera settings"), ✕ at the top right, and closes with Escape.
- Footer: Cancel and Save at the right. Settings that apply instantly have no footer.
- Popovers and drawers float, so they get a shadow (§X.14).
- **Phones (under 760 px):** every popover, drawer and dialog opens as a full-width sheet from the bottom, title and ✕ on top, like the side list becoming the first page (§X.4), with `--scrim` behind it. Nothing runs off the screen.
- **Banners** ("Get alerts on this device?") sit in the page, right under the header, and push the content down. They never float over controls, so Tab never lands on something hidden.
- **The alerts banner is fixed once,** in `app.alerts`, so every app gets the same one: at least 48 px tall, `--panel-2`, a 1 px `--line` under it, 16 px sides, one 13 px line of words, then **Not now** (quiet) and **Turn on** (secondary) at the right. It shows only while this browser hasn't been asked. No app draws its own.

### X.13 Show details and help

- **Show details** is P5's mechanism: one switch in the header (§X.2, the switch look in §X.11) that shows an **ⓘ** next to anything a newcomer might stop at. Nothing else on the page moves. "Show help" and "Show config keys" become this switch.
  - **Off by default.** One setting for all of Newbound, saved per browser (`nb-showdetails`). Popovers and drawers follow it; they have no switch of their own.
  - **In every app,** in the same spot. On a page with nothing to explain it stays, dimmed, with "Nothing to explain on this page".
- **Always on screen,** switch on or off: labels, values and button words; rules a value must follow (§X.11), errors, ⚠ warnings and fix-it steps; what a change does to your data or to Security ("Saving restarts recording.", "Applies at once"); status, a disabled option's reason, empty states, and a page heading's one line.
- **The ⓘ** is a 24 × 24 px button with the `info` icon (16 px, `--text-dim`), 6 px after the label, switch, heading or name it explains, centred on its text. Its name says what it's about ("About Format"). There's no ⓘ where nothing needs explaining.
- **Its popover** opens under the ⓘ (above it when there's no room), 344 px wide, the §X.12 popover look, and closes with Escape or a click outside. On phones it's full width. Top to bottom:
  1. The thing's name, as a small mono label.
  2. **1 to 3 plain lines:** what it is, and what changing it does.
  3. **"How it works"**, when the docs page says more. Anything longer than 3 lines goes there.
  4. **Technical details**, each with its title above it and a Copy button: the setting key, IDs and fingerprints, addresses and ports, paths on disk, versions. 12 px mono.
- **Where a technical detail goes:** in the ⓘ of the thing it belongs to (a member's peer ID in that member's ⓘ), with a line saying what it's for ("Open it as a drive with the drive address").
- **The test, for each piece of text:** a rule, a warning or a consequence → on screen. Help or a technical detail → in an ⓘ. Longer than 3 lines → the docs page.
- **Exception:** the Peers "This device" card keeps its own rule (§X.6): values by default, its titles and button words with Show details, and no ⓘ. Alex, 2026-12-22.
- **`?`** opens the app's docs page, which the app **ships in the store** with its code, so it opens locally and works offline. Never a link to GitHub or the web. The product docs project writes one page per app. Until a page exists, `?` opens the app's description.

### X.14 Shape and depth

- **Corners:** 8 px for controls (buttons, fields, tags), 10 px for cards, panels and dialogs. App tiles keep 25% (the icon system). Status dots and pills are fully round. `app.ui`'s 3/6/12 px radii change to match.
- **App tiles are see-through:** no plate fill, just the 1 px outline, so a tile takes the colour of whatever it sits on ([`icons.md`](icons.md)). The outline is `#3B4550` on graphite and `#D9D2C4` on paper. Those two live in the icon files, not in `app.tokens`, because an icon shown with `<img>` can't read tokens.
- **Depth:** graphite panels get a 1 px `--line`, no shadow. Popovers and menus get the line plus `0 12px 32px rgba(0,0,0,.6)`. Drawers get the heaviest, `-18px 0 40px rgba(0,0,0,.55)`. Paper cards get the bench spec's `0 6px 22px rgba(0,0,0,.45)`. This follows bench §5.4; the old `app.ui` "no shadows" note is corrected.
- **Badges and pills** are fully round (`999px`) with a fixed height and padding on the sides only, so the text is centred by the height, not by padding: **count** 18 px tall, 4 px sides, 11/500 (the bell's alert badge is 16 px, §X.7); **pill** 24 px, 8 px sides, 13; **banner** 32 px, 12 px sides, 13. A red count is `--danger-text` on `--danger-tint` with a 1 px `--danger` outline (5.2:1), not white on red.
- **Status dots** are 8 px circles, always beside their word (in a pill, a side-list row or a table cell), never alone. The colour says how it's going (green fine, red failed, grey nothing happened) and the fill says whether it's finished: a filled dot is finished or steady, a 2 px ring isn't done yet. Five, and no others:

  | Dot | Means | Words |
  |---|---|---|
  | `--good`, filled | finished fine, working | OK, Online, Secure |
  | `--good` ring, 2 px | going fine, not done yet | Running |
  | `--danger`, filled | it failed | Failed, Error |
  | `--text-dim`, filled | nothing happened, nothing wrong | Skipped, Cancelled, Off, Offline |
  | `--text-dim` ring, 2 px | hasn't started | Queued, Waiting |

  - In a pill the dot comes first, 4 px before the word, centred on it.
  - The word is `--text` in all five. A Failed pill is a grey pill with a red dot, not a red pill: red words are for error messages (§X.7), and a whole column of red pills in a runs table would shout. Counts keep the red count above.
  - The dot is `aria-hidden`; the word is what a screen reader reads. Every dot passes 3:1 on `--panel`, `--panel-2` and `--ground`: `--danger` 3.3:1 at its lowest, `--good` 5.1:1, `--text-dim` 4.6:1. `--text-faint` is never a dot: it reads as disabled.
  - Dots don't pulse or move. "Not finished" is the ring, not an animation (bench §5.4 allows only the live-preview pulse).
- **Text over video and images:** no text shadows. Labels sit on the glass plate (`--glass`, 1 px `--glass-edge`, 14 px blur, §X.6). A bar along the top or bottom of a video fades from `--ground` to clear: `linear-gradient(color-mix(in srgb, var(--ground) 85%, transparent), transparent)`.
- **Spacing:** every gap, margin and padding is one of 4, 8, 12, 16, 24, 32 px, except a button's 14 px side padding (§X.10). 4 keeps a label tight on its field; 12 is for the header and footers. Today 10, 14 and 18 px appear too, from hand-written CSS.
- **Inside the shared components**, a few values off that scale are allowed, because the rows look right as drawn. They live in `app.ui` only; an app's own CSS still keeps to the scale. The full list:

  | Value | Where |
  |---|---|
  | 10 px sides | tabs, search box, fields, menu items |
  | 14 px sides | buttons, side-list rows and group headers, meta lines, message bubbles (10 px top and bottom) |
  | 10 px gap | side-list rows and meta lines |
  | 6 px gap | inside buttons and chips (icon to words) |
  | 6 px | toast's right side, the side list's section label (14 px above, 6 px below) |
  | 12 px text | chip labels (the one size outside §X.8) |
  | 6 px sides | switches (the button round the track) |
  | 6 px corners | menu items |
  | 4 px corners | the `/` key in the search box, the checkbox's box |

### X.15 Code: one stylesheet, one header

- `app.tokens` is the only file that declares colours, fonts and radii. No app declares its own colours. The 89 hard-coded colours found in the audit each map to a token.
- Every app page links `app.tokens` + `app.ui` and uses the shared `app:header`.
- **One phone breakpoint: 760 px.** It's set once in `app.ui`, and scripts read it from there instead of writing their own number (Files and Peerchat used 640).
- **No backup values in `var()`:** write `var(--accent)`, not `var(--accent, #f0a63c)`. A piece that shows up on other apps' pages (the ring banner, tiles, alerts) makes sure `app.tokens` is loaded, and adds the link itself if it isn't.
- `docs/kit.md`, which `app.tokens` points to, is written as part of phase 2 or the pointer is removed.

**Phases** (each its own PR, on a branch, merged only with Marc's OK):

0. **Page template**, first and small: a doctype on every page (out of quirks mode, then a look over every app, since layouts can shift a pixel or two), `lang="en"`, and pinch-zoom allowed again (no `maximum-scale=1`). It has no app to ride along with (§X.16).
1. **Tokens:** body and button fonts, `--danger-text` and the other new tokens (§X.7), radii, the faint-grey uses, `app.ui`'s shadow note.
2. **Shared header:** `app:header`, with ⌂, title, path/tabs, page action, search, Show details, ⚙, `?`. It owns the `nb-showdetails` setting and sets `body.nb-details`; `app.ui` gets the ⓘ and its popover as one component, so an app writes only the words and details. Try it on one app (Security).
3. **App by app** onto the header and `app.tokens` + `app.ui`: Applications, Camera, Automations, Nebula, Files, Calls, Peerchat, Agent, then Atlas and Peers (the 3D variants). **Dev is left as it is for now** (Marc's area).
4. **Login** wordmark and the Newbound mark; the favicon.
5. **Newbound Sans:** shipped (PR #89).

Plain fixes ride along in the phase that touches each file: the opaque tile plates in Agent, Calls, Camera, Files and Nebula become see-through (icons v1.1), Dev's title weight, and the shared fallback tile for Atlas and Peerchat (both have their own icons now, `icons.md`).

### X.16 Accessibility

Each rule rides along in the phase that touches the page (§X.15), and the design check learns it so it doesn't come back. The aim is WCAG 2.2 AA.

- **Structure:** the app title in the header is the page's `h1`; section titles ("Users", "Groups") are `h2`, not styled text. The content sits in `<main>`, the header in `<header>`, a side list in `<nav>`.
- **Page template:** doctype, `lang`, zoom allowed (phase 0).
- **Images:** every picture that means something has alt text; decorative ones and app tiles next to their name get `alt=""`.
- **Focus:** the keyboard ring (§X.10). **Field rules:** always shown (§X.11). **ⓘ buttons:** 24 px targets with a name, and Escape puts focus back on the ⓘ (§X.13). **Banners** never cover controls, and **dialogs** become sheets on phones (§X.12).
- **Colour is never the only signal:** a status dot has a word (§X.14), a moon has its icon (§X.6), a red count is also a number.
- **Checkboxes and switches** are a native checkbox and a `<button role="switch">`, each named by its visible words, with edges of 3:1 or more in every state but disabled (§X.11).
- **Contrast:** text 4.5:1, large text and the parts of a control 3:1. `--text-faint` is never readable text (§X.7).

### X.17 Open

- **Font licence** for Newbound Mono and Newbound Sans: TBD (Newbound LLC).
- **The spheres:** Marc's (§X.7).
- **The rename's details:** Marc (§X.9).

---

*History: decided by Alex on 2026-12-16/17, from a 22-row decisions doc, three rounds of mockups and three audits of all 12 apps (an inventory, a brand check and a UI audit). v1.1 adds six rules the design check needed (weights, avatar colours and initials, badges, text over video, no backup colours), decided by Alex on 2026-12-17. v1.2 adds three rules from bringing Peerchat onto the standard (chat rows, big emoji, wallpapers) and says plainly that the button padding is the one off the spacing scale, decided by Alex on 2026-12-17. v1.3 takes in the icon kit's 1.4.0 release through `icons.md` v1.2: the Newbound greens on the core apps, the icon colour families and the two Newbound marks, while tiles stay see-through, decided by Alex on 2026-12-18. v1.4 brings the Peers moons back to colour ("Before, fixed"), puts the Peers scene on black with a green grid, moves focus to a keyboard-only amber ring (the hover look failed WCAG), and adds the accessibility section from the Dec 18 re-scan: field rules always shown, banners in the page, sheets on phones, the page template first; decided by Alex on 2026-12-18. v1.5 takes in icon kit 1.5.1 through `icons.md` v1.3: the kit's tiles are see-through themselves and Calls has its icon, and adds the Peers "this device" card (values first, titles with Show details, the name in lime, the online count next to the title), on 2026-12-18. v1.6 makes the Original the Newbound mark: the favicon, the home-screen icons and the mark on Login, picked by Alex on 2026-12-18. v1.7 adds the bell: one alerts list for all of Newbound at the header's right edge, after a line, for admins; a coral badge; a two-page popover that is also the one home of Alert settings; on the Peers plate too. Decided by Alex on 2026-12-20, from the alerts-bell mockup. v1.8 writes down the six "decide once" picks from the rollout audits, agreed by Alex on 2026-12-19: no warning colour, a `--scrim` token, the alerts banner fixed once in `app.alerts`, the components' own off-scale values, one 760 px breakpoint, and each app's docs page shipped in the store. (The seventh, `?` at the far right, was already the rule.) v1.9 says which letters the fonts cover: Western and Central European Latin since Newbound Sans 0.4.0 and Newbound Mono 0.7.0 (mraiser/newbound#122), other scripts falling back to the system font; agreed by Alex on 2026-12-21. v1.11 redefines Show details: the switch, off by default and in every app, shows an ⓘ next to anything that needs explaining; the ⓘ holds 1–3 lines, a link to the docs and the technical details with Copy, while rules, warnings and consequences stay on screen; the Peers "This device" card keeps its own rule. Picked by Alex on 2026-12-22 from three mockups, replacing the 2026-11-19 "help text and technical names" switch. v1.12 adds the three pieces the Automations "Run" work needed: the checkbox (waits for a button) and the switch for one thing (acts at once), with the test between them, one switch look for Show details too, whose off edge moves from `--line` (1.4:1) to `--text-dim` to pass 3:1; and five status dots, red for Failed, a green ring for Running, always with their word; decided by Alex on 2026-12-24 from the v1.12 mockup, after one round of notes ("Active" for an automation's switch, a green ring for Running, mid-grey for Skipped, every part 3:1).*
