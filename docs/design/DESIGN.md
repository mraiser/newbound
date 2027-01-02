# Newbound platform design spec

**v1.24 · 2027-01-02**

This is Newbound's design standard: what we build and what we ship. Anyone running Newbound can restyle their own install however they like; this is the default.

It extends [`bench.md`](bench.md), the *Shelf & Bench — Frontend Design Specification* v1.5 (2026-07-24), the first-iteration spec for the Dev app, written with Claude. That stays the base. Icons follow [`icons.md`](icons.md).

## TL;DR

- The bench spec covers Development only. This adds **Part X: every app**, so all 12 apps share one header, one stylesheet and one set of components.
- Everything in Part X is decided: the doc *Newbound UI and brand spec: decisions* (2026-12-16/17) and three rounds of mockups. Nothing is left marked Proposed.
- Nine places change the bench spec on purpose. They're listed first.
- **Development comes onto this standard** like every other app: the header, tokens, type, spacing, alignment and shared parts. Its own tools stay what they are and work the same (the library gallery, control cards, editors and flows); `bench.md` still describes them where this guide says nothing. **Marc's concerns are left alone:** the 3D apps stay 3D and the spheres aren't touched. The Newbound greens are set for the icons only (§X.7).
- **v1.13** adds what every app needs before it moves onto the shared kit: the You button and themes (§X.17), Newbound search (§X.18), states inside a page (§X.19), the system pages (§X.20), toasts (§X.21) and tables (§X.22). **v1.14** keeps the header's title readable: the header goes compact when its full version doesn't fit (§X.2). **v1.15** writes down what the first four apps to move found: the page action never looks disabled and can show it's busy (§X.2, §X.10), a table cell's second line and a row's icon (§X.22), one spot under the header for banners, one at a time (§X.12), and a page that doesn't jump while it loads (§X.2). **v1.16** takes two picks from the moves' decision page: on phones an opened item shows only its last step, whole, with ‹ as the way back (§X.2, §X.4), and one Cancel while deleting in a drawer (§X.12). **v1.18** puts themes on one page in Applications, Applications ▸ Themes, reached from the You menu and Applications settings; a theme stays on the Newbound it was set on, and Export and Import carry it to another (§X.17). **v1.19** adds **Made by others** (§X.23): anything an app uses that we didn't write gets a plain notice (seven questions) before it installs, an About link after, a row in This app, and a place in Device settings' list. **v1.20** writes down Applications ▸ Themes as built: the gallery, a theme's drawer and Try in this tab, the editor with its slider, copies of the built-ins, your own themes in your own record, Export and Import, and More themes… only for admins (§X.17). **v1.21** makes Applications home the one full-width gallery, in three folding sections, with drag to rearrange, the tile menu (right-click too), Change icon and Room color, and panels over the apps (§X.5, §X.25).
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
│ ⌂  Automations ▸ All  Runs  Vault   [+ New automation] [Search Newbound ⌃K] ◐ Show details ⚙ ? ┊ 🔔 (A) │
└─────────────────────────────────────────────────────────────────────────────────────────────────────┘
  left: home · title · path or tabs     right, from the edge in: You · 🔔 · line · ? · ⚙ · Show details · Newbound search · page action
```

- **Size:** 52 px tall, full window width, `--panel` background, 1 px `--line` underneath.
- **⌂ home:** a 32 × 32 px button, 24 px from the left edge (8 px on phones), centered top to bottom. Label "All apps". It opens the Applications home. On phones, while something is open, ‹ takes its place (the opened item, below).
- **Title:** 8 px after ⌂, 16/500 in the display face (§X.8).
- **Path:** after the title comes ▸, then the tabs (§X.3). The **last item in the line is white**; everything before it is `--text-dim`. With tabs, the active tab is last. With no tabs, the title itself is last, so it's white.
- **Opened item:** opening one thing (an automation, a user, a recording) replaces the tabs with its name: `⌂ Automations ▸ Daily backup`. Each gray step is a link back. After the title, at most two steps. In Dev the title is "Development" and the steps are the bench breadcrumb in mono, `gudrun ▸ job_card` (a command stays a suffix of its control, per P1). Clicking the title opens the Shelf. **On phones** (under 760 px) only the last step shows, whole where it fits: `‹ My share`, not `⌂ Fi… ▸ My s…`. The title and ▸ go (the title stays the page's heading for screen readers), and ⌂ makes way for ‹, named for where it goes ("Back to Files"): one step back, to the step before or to the app's list, where ⌂ is back. When even the last step doesn't fit, it ends with "…".
- **Right side, from the edge in:**
  1. **You** (§X.17): a 32 × 32 px button with a 28 px avatar, the first letter of your name, in your avatar colors. It opens your menu. It's Newbound's, not the app's, and every signed-in person gets it. Its name is "You: Alex".
  2. **The bell** (🔔): alerts from every app on this device, in one list (§X.12). It's Newbound's, not the app's. Admin sessions only, since only they get alerts.
  3. **A line**, 1 × 20 px in `--line`, centered top to bottom. It keeps the app's own controls apart from the Newbound-wide ones (You and the bell), so it shows whenever someone is signed in.
  4. `?` — opens this app's docs. In every app.
  5. ⚙ — this app's settings (§X.12). **In every app, always in this spot, on phones too.** It's the kit's settings icon, the same one everywhere, never a text character.
  6. **Show details** switch (§X.13). In every app, in this spot. It shows the ⓘ buttons; on a page with nothing to explain it stays, dimmed.
  7. **App toggles**, only in Development: **Git, Deploy, Session and Agent**, quiet buttons, highlighted while their page or drawer is open (Session and Agent are drawers; Git and Deploy are pages).
  8. **Newbound search** (§X.18), in every app: "Search Newbound" with its key, Ctrl K (⌘K on a Mac). An app's own search is on the page, not here (§X.4, §X.5).
  9. **Page action**, only if the app has one: at most one button. It's the main button style (§X.10). It **never looks disabled.** The app can change it as you move around (its words, its icon, or none). If it needs something you haven't filled in, pressing it marks each blank field and moves to the first one (§X.11); nothing dims beforehand. While it works it says so, "Saving…" with the loading ring in its icon's place (only the ring when the header is compact or on a phone, with "Saving…" as its name), and a second press does nothing (§X.10).
- **The bell's badge:** a coral count on the bell's top right, for alerts newer than this browser last saw (§X.7). Opening the bell clears it. At 0 it's hidden.
- **Under the header:** one spot for banners (§X.12), under the tab row on phones. Empty, it takes no room.
- **Loading:** the page draws under the header once the header, and a banner under it, are in (3 s at most), so nothing moves while a page loads and a click can't land somewhere else.
- **Nothing in the center.** Gaps: 8 px on the left side, 4 px on the right; the line has 6 px on either side. Tabs start 20 px after ▸. On phones the left side's gaps are 4 px.
- **No ⋮ in the header.** Settings and rare actions go behind ⚙. The one frequent action is the page action. Controls that change the current view sit on the view itself (Atlas's Side view and Show as a list go next to its Lens bar). A ⋯ on a *card or row* is still fine (bench §5.6, the app tiles).
- **Code:** one shared control, `app:header`, used the same way as `app:home` today. Each app passes its title, tabs, page action and docs link. No app draws its own header. You, the bell and Newbound search aren't passed: the header draws them by itself (the bell whenever this session gets alerts).
- **Narrower windows:** when the full header doesn't fit, so the title would shorten, the header goes compact: the search box becomes a search icon (Newbound search), Show details drops its words, leaving the switch, and the page action shows only its icon, so the title keeps its room; both keep their names as a tooltip and for screen readers. Each header decides from its own title, tabs and action, not from a fixed width, so a short header stays full in a narrow window and a wide one goes compact sooner; it goes back to full as soon as that fits again. When even the compact header would cut the title (Automations' four tabs, from 760 to about 840 px), the tabs move into their own row under the header, as on phones, with the page action at that row's right end as its icon; this too goes by fit, not by a width, and the tabs come back into the header as soon as the compact header fits with them. Under 760 px (phones, §X.15: the one breakpoint) the tabs move into their own row under the header; in an app with tabs, the page action moves to the right end of that row, as its icon (when the tabs and the icon don't fit, the tabs' sides go from 12 to 8 px); in an app without tabs it stays in the header, as its icon. Show details moves into the You menu (§X.17), so the title has room. ⌂ (but for ‹ in its place while something is open on a phone), `?`, ⚙, the bell, You and the 24 px edges (8 px on phones) never move; a long title shortens with "…" first.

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
- The app's own search on top, if the list can grow long. It looks only in this app; Newbound search is in the header (§X.18). `/` puts the cursor in it.
- Rows are 40 px. The selected row gets `--panel-2` and a 2 px amber bar on its left edge.
- **Chat lists** (Peerchat) use 56 px rows on two lines: a 36 px avatar, the name over the last message, and the time over the unread count at the right. The last message is what people scan a chat list for.
- Section labels are small UPPERCASE mono (§X.9).
- Row layout (already shared by Files, Calls and Peerchat): status dot (§X.14), name, meta in `--text-dim`, time in mono at the right.
- **Phones (under 760 px):** the list becomes the app's first page. Tapping an item opens it full screen, and ‹ in the header is the way back: `‹ Marc` ("Back to Peerchat", §X.2).

### X.5 Content width and alignment

| Kind of page | Width | Placement |
|---|---|---|
| Forms, settings, reading | 860 px | centered |
| Galleries (Applications home, Dev's Library) | 1056 px | centered |
| Tables, maps, video, canvases | full width | 24 px from each edge |
| Applications home | full width | 24 px from each edge; tiles fill each row from the left |

- Every other page keeps these widths. Applications home is the only full-width gallery (§X.25).
- **Panels go over the apps.** On Applications home, any side panel (⚙ settings, ?, the bell's panel, Details) opens over the tiles. It never pushes them or shrinks the gallery, so nothing reflows.
- With a side list, the content area starts after the list and these widths apply inside it.
- Body text wraps at about 62 characters (bench §5.3).
- Buttons that finish a form sit at its bottom right, inside the column.
- **Page heading:** one per page, on its first view only (never in drawers or popovers): 20/500, then 4 px, then one line in 13 px `--text-dim` saying what the page is for, then 20 px before the content. It sits 24 px below the header, on the content's left edge.
- Tables, lists and headings share one left edge: a table's first column has no left padding (§X.22).
- **The app's own search,** when the page isn't a side list: at the right of the page heading, 240 px. `/` puts the cursor in it. It looks only in this app (§X.18).

### X.6 Full-screen 3D apps

- **Atlas:** the standard header and side list, **see-through** over the map: `--glass` with a 14 px blur, and a `--glass-edge` border instead of `--line`. The map fills the whole window behind them. It gets the bell like any header.
- **Peers:** fully 3D, no bar. ⌂ + title float top-left, and Newbound search (as its icon), Show details, ⚙, `?`, the line, the bell and You float top-right, in exactly the spots they have in a normal header. You ends the right plate, and its panel opens under the plate, right edges lined up. Each group sits on a small see-through plate, the same material as Atlas's bars. After the title comes a pill with the online count, "● 3 of 6 online" (§X.14 pill): it's about the whole app, so it sits with the app's name, not with the controls on the right.
- Browsers without `backdrop-filter` get solid `--panel` plates (`@supports not (backdrop-filter: blur(1px))`).
- **Peers canvas:** pure black (`--canvas-3d`, `#000000`) with the floor grid in Newbound dark green (`--grid-3d`, `#4B8C2A`). It's the one place black is allowed (§X.7): on graphite the scene looked washed out. Atlas's map keeps its own look.
- **Moons (Peers):** small spheres around a peer's orb, one for each add-on that has something to show.
  - Each moon takes **its app's icon color** (`icons.md`, app identity pairs, dark ink), never amber: Chats blue `#56A3D9`, Camera blue `#56A3D9`, Files blue `#56A3D9`, Fillmore mint `#38EF7D` (until Fillmore has its own icon). Moons from the same color family share a color; their icons tell them apart.
  - **The Alerts moon is gold**, `--moon-alerts-gold: #F4C430`, with a bell: Alerts has no app, so it has no app color. Gold is for this one moon. It isn't amber (`--accent`, "you can act here") or the relay orb's khaki.
  - The **app's icon** sits on the moon, facing you, in dark ink (`--ground`), about half the moon's width: the simple 24-unit outline, not the detailed tile glyph, which breaks up at moon size. 6.3:1 on blue, 11.5:1 on mint, 10.6:1 on gold.
  - A **count badge** at the moon's upper right carries the number, and never covers the icon: the number on a dark shade of the moon's color (the color × 0.2), with a thin ring and the number in the moon's color, 6.0–9.5:1. The Alerts moon's count is the red count (§X.14). Low disk: the number in `--danger-text`. A recording camera shows a red dot (`--danger`) in its badge instead of a number.
  - Color is never the only signal: the icon says what the moon is, the badge says how many. "Not shared" (lock) and "+N" (more) moons are gray stone.
  - Orbs, their labels and the Nebula lines are Marc's and don't change.
- **This device (Peers):** a card bottom-left on the glass plate, 380 px wide in both states so it never jumps.
  - **By default, values only:** the device name (20/500 in `--this-device`, lime, 7.9:1 on the plate), the device ID right under it (13 px mono, `--text-dim`, with a copy button), then each address on its own line, the ports as "4243 · 5773", and three icon buttons: My code, Add device, Update all. Hovering a value names it.
  - **With Show details:** the same card gains its titles: "This device" above the name, "ID" before the ID, "Home network", "Nebula" and "Ports" before the values, and the words on the three buttons.
  - "Home network" is the LAN address; "Nebula" shows only when the device is on a Nebula network. Docker and link-local addresses aren't shown.
  - The online count is not on the card (see the title pill above).

### X.7 Color

- Colors come only from `app.tokens`: bench §5.2, plus the ones it already has (`--line-soft`, `--accent-dim`, the facet hues, `--good`, `--danger`).
- **Add** these, so no app needs a raw value: `--on-accent: #1A1408` (text on amber), `--accent-tint: rgba(240,166,60,.10)` and `--danger-tint: rgba(193,90,90,.12)` (hovers), `--glass: rgba(31,36,42,.62)` and `--glass-edge: rgba(255,255,255,.07)` (§X.6).
- **Add** `--danger-text: #E08585` (5.85:1 on `--panel`) for error messages and danger button labels. `--danger` stays for outlines and fills.
- **No warning color.** A warning is words with ⚠ in front, in `--text` (not `--text-dim`, so it isn't missed). Only errors are red (`--danger-text`). Amber stays "you can act here" and is never a warning. No app adds a yellow or orange of its own (the gold Alerts moon in Peers, §X.6, is Newbound's own, not an app's).
- **Add** `--scrim: rgba(23,26,30,.7)` (`--ground` at 70%): the backdrop behind a phone sheet (§X.12). Nothing uses raw black for it.
- `room`: each app's own color, for a theme to use: Half-Light makes its amber roles (`accent`, `accent-dim`, `accent-tint`) from it. app.ui sets it per app from the app's `kit.room` or its icon's color. Graphite doesn't use it. Default: the neutral icon ink, for an app with no color of its own.
- `--text-faint` is for disabled states, dividers and decoration only. Readable text uses `--text-dim` or brighter. Placeholders use `--text-dim`.
- **Wallpapers** that ship with an app (Peerchat's Dusk, Lake and Pine) are pictures, like a photo, and keep their own colors. Everything drawn on top of them uses tokens and the glass plate.
- **Paper** (`--paper`, `--ink`) is only for the user's own content: Dev's control cards, file previews, flow nodes. Everything else is graphite.
- No pure black, except the Peers canvas (§X.6): other canvases and video backgrounds use `--ground`.
- **Add** `--canvas-3d: #000000` and `--grid-3d: #4B8C2A` for the Peers scene, `--this-device: #83BC00` for your own device's name in Peers, and the moon colors as `--moon-alerts`, `--moon-alerts-gold`, `--moon-chats`, `--moon-camera`, `--moon-fillmore`, `--moon-files` (§X.6). `--moon-alerts: #E2725B` stays coral: it is the bell's color (below), not a moon's.
- **The alert badge** on the bell (§X.2) is `--moon-alerts` with `--ground` text, 5.6:1. 16 px tall, 4 px sides, 11/500, with a 2 px ring in the color behind it so it stands off the bell. It's 2 px smaller than a count (§X.14) because it sits on the corner of a 32 px button. Above 9 it says "9+"; at 0 it's hidden. **Coral means alerts**: the bell's badge and the unread dots in its list. The one exception is the Alerts moon in Peers, which is gold (§X.6). Amber still means "you can act here" (§X.10).
- **Avatar colors:** eight muted pairs, a circle color and a name color, kept away from amber (selection) and red (danger). A person's color is a hash of their peer id, mod 8. Only avatars and the sender's name in a group chat use them. Initials on the circle (`--text`) are 5.4–7.6:1; names on `--panel`/`--panel-2` are 5.0–9.3:1.

  | Token | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
  |---|---|---|---|---|---|---|---|---|
  | `--avatar-N` (circle) | `#3C4C5D` | `#3C3E5D` | `#4A3C5D` | `#5D3C5B` | `#5D3C44` | `#5D423C` | `#3C5D3C` | `#3C5D55` |
  | `--avatar-N-text` (name) | `#90B2D5` | `#9096D5` | `#AD90D5` | `#D590CF` | `#D590A1` | `#D59E90` | `#90D590` | `#90D5C4` |

- **The Newbound greens** are dark green `#4B8C2A` and lime `#83BC00`, the 2023 brand colors. They belong to the icons: Development, Peers, Security and Terminal are dark green; Agent and Browser are lime on graphite and dark green on paper; the two Newbound marks use both ([`icons.md`](icons.md) v1.4). Decided by Alex on 2026-12-18; Marc may still change it. In the interface they are not tokens, except two places in Peers: the floor grid (`--grid-3d`) and your own device's name (`--this-device`, lime, meaning "this one is you"). A green state (online, success) still uses `--good`.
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
- **Size scale:** 11, 13, 14, 16, 20, 26 px, and no others (today there are 15). 11 for mono labels; 13 for buttons, fields, labels, list rows and help text (color tells labels and help apart); 14 for body and tabs; 16 for app and drawer titles; 20 for a page heading; 26 for the wordmark.
- **Weights:** 400 and 500, and no others. The one exception is bold that people write themselves (`<strong>` in chat messages, docs and notes), which uses 700. Names, titles and counts use 500, never 600 or 700.
- **Avatar initials** are off the size scale: they're part of the picture, sized to the circle at 40% of its height (the circle is a size container, the initials `font-size: 40cqh`), Newbound Sans 500.
- **Big emoji:** a message that is only emoji (up to three) shows them at 48 px. Like avatar initials they're a picture, not text, and the only other size off the scale.
- The bench rule holds: things that *name* a platform object are mono; things that *explain* are sans.
- **Newbound Sans:** made with ChatGPT, the way Newbound Mono was made, and shipped from the store so it looks the same on Linux, macOS, Windows and a Pi. Three files: Regular (400) and Medium (500) for the UI, Bold (700) for people's own bold text. Since Newbound Sans 0.4.0 and Newbound Mono 0.7.0, both cover Western and Central European Latin (Latin-1, Latin Extended-A, and Romanian ș ț), so names like Łódź, Dvořák or Ștefan draw in our fonts. Other scripts (Greek, Cyrillic, Vietnamese and the rest) fall back to the system font. The license of Newbound Sans is decided together with Newbound Mono's, which is still TBD.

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
- **The page action** (§X.2) has no disabled look. **Busy:** its words say what it's doing ("Saving…") in `--text-dim` with a `--line` edge, a 12 px loading ring takes its icon's place, and it can't be pressed again until it's done. Nothing moves (§X.14).
- Danger follows bench §5.6, with its label in the body font, sentence case, like every button: never next to the main button, and an inline type-the-name confirm, not a pop-up.
- **Icon buttons** (⌂, ⚙, `?`, ✕) are buttons too, with the same focus ring.
- **Focus is for the keyboard.** Buttons, icon buttons, tabs, switches, checkboxes and list rows get a 2 px amber ring on `:focus-visible` only, 2 px outside buttons, switches and checkboxes, inside tabs and list rows (they fill their bar); a mouse click shows none. The ring says where the keyboard is; the main button's amber fill says what Enter does. 7.6:1 on `--panel`. A white ring was the other candidate (15.6:1); amber keeps one color for "you can act here".

### X.11 Forms

- Fields: 32 px tall, `--ground` fill, 1 px `--line`, 8 px corners, 13 px text.
- The label sits above the field in 13 px `--text-dim`. The line under the field, also 13 px `--text-dim`, holds only a rule the value must follow or what a change does ("Saving restarts recording."). Explanations go in the field's ⓘ (§X.13).
- Native `<select>` is allowed. Native date and color pickers stay banned (bench §5.4).
- Fields keep the 2 px amber focus ring, on click too.
- **Rules a value must follow** ("lowercase letters, digits and _ only") are a help line under the field, always shown and linked with `aria-describedby`. Never only in the placeholder (it vanishes as you type) and never inside an ⓘ. An error message points at the same line.
- **Checkbox or switch:** a checkbox waits for a button; a switch acts at once.
  - A **checkbox** is a choice that happens when you press Save, Run or Delete: "Don't ask again", "Delete the recordings too", checking rows for one action.
  - A **switch** changes something the moment you flip it, with no Save: Show details, an automation's Active, each kind in Alert settings.
  - The test: if a button has to make it happen, it's a checkbox; if flipping it makes it happen, it's a switch.
  - Picking one of several is neither: a native `<select>`, or tabs for views.
  - **Show details:** when one needs explaining, its ⓘ comes 6 px after its words (§X.13), so words with an ⓘ stay on one line. In a table, the ⓘ goes on the column heading, not on every row. What a change does stays on screen, never inside the ⓘ.

**Checkbox**

- **Anatomy:** a 16 × 16 px box with 4 px corners, 8 px, then its label in 13 px `--text`. The whole thing is one `<label>` around a native `<input type="checkbox">`, so a click on the words checks it too. The row is 32 px tall, the height of a button or field, so it lines up with them.
- **Off:** `--ground` fill, 1 px `--text-dim` edge (5.1:1 on `--panel`). **On:** `--accent` fill and edge (7.6:1), a check mark in `--on-accent` (8.9:1). **Mixed** (a "select all" with only some rows checked): the same as on, with a dash for the check.
- **Hover:** the edge turns `--text`. **Keyboard focus:** the 2 px amber ring, 2 px outside the box only (§X.10). **Disabled:** box and label at 45%, with the reason on screen (§X.13).
- **Lines:** the box is centered on the label's first line. A label that wraps runs on under its own first word, not under the box. A help line, 13 px `--text-dim` and linked with `aria-describedby`, starts at the label's edge, 24 px in.
- **Error** (a box you must check to go on): a `--danger` edge (3.6:1), the message in `--danger-text` on the help line, `aria-invalid`. Deleting is never a must-check box: it stays the type-the-name confirm (§X.12).
- **Groups:** several checkboxes about one thing sit in a `<fieldset>` whose `<legend>` looks like a field label. The rows stack with no gap between them.
- **Keyboard:** Tab reaches it, Space checks it, Enter submits the form as usual. Screen readers get the native checkbox: its label, then checked, not checked or mixed.
- **Phones (under 760 px):** no change. The 32 px row is already a big enough target.
- **Code:** `app.ui`'s `.plaincheckbox` takes this look; its 3 px corners and old light edge go.

**Switch**

- **One look for every switch**, Show details included: a fully round 28 × 16 px track with a 10 px knob, inside a button 32 px tall with 6 px sides. The button is the target, not the track: 40 × 32 px even with no words.
- **Off:** `--panel-3` track, 1 px `--text-dim` edge (5.1:1), `--text-dim` knob on the left. **On:** `--accent-dim` track and edge (4.0:1), `--on-accent` knob on the right (4.6:1), the same dark mark as a checked checkbox. The filled track says "on"; the knob's side says it again.
- **Hover:** `--panel-2` behind the button, label `--text`. **Keyboard focus:** the 2 px amber ring, 2 px outside the button. **Disabled:** `aria-disabled`, label `--text-faint`, the track at 50%, and the reason on screen (§X.13). Hover changes nothing on a disabled switch.
- **Its label says what it turns on and never changes:** "Show details", "Active", "Motion alerts". No On/Off words that flip; the knob shows the state.
- **On its own** (the header, a toolbar, a form) the switch comes first, then 8 px, then its label in 13 px `--text-dim`, like Show details.
- **In a list of settings** (Alert settings, a list of automations) the label starts the 40 px row in 13 px `--text`, and the switch ends it: the track's right edge sits on the row's right edge, not the button's padding.
- **In a table** it has its own column and no words of its own: its name is the row's name (`aria-label="Daily backup"`).
- **It applies at once:** no Save, no "Saved" toast. If saving fails, it flips back and says why on one line under it in `--danger-text`. What the change does stays on screen next to it ("Runs every day at 02:00.").
- **Keyboard:** Tab reaches it; Space and Enter flip it. Screen readers: `<button role="switch" aria-checked>`, named by its label, so it reads "Active, switch, on".
- **Phones (under 760 px):** a switch keeps its words. Only Show details in the header drops them (§X.2).
- **Code:** `app.ui`'s old `.switch` (36 × 14 px, a 20 px knob, raw colors) takes this look. Pages move to the shared one as each app comes onto the standard (§X.15).

### X.12 Dialogs and settings

Which kind to use depends on the size of the content:

| Content | Opens as |
|---|---|
| Up to ~4 fields, or one choice | A popover **where you clicked**, anchored to the button (Marc's idea) |
| Longer forms, or editing a whole record | A **right-hand drawer**, 420 px, full height below the header, non-modal (bench §5.7) |
| Deleting | An **inline type-the-name confirm** (bench §5.6). No pop-up. |
| Alerts (the bell, §X.2) | One **popover with two pages**, Alerts and Alert settings, ← between them. The one exception to the rows above |
| Your menu (You, §X.17) | A **popover under the button**, 344 px wide. Settings in it apply at once, so it has no footer |
| Confirming something you just did | A **toast** at the bottom (§X.21), never a dialog |

- **The bell's panel** holds a long form, Alert settings, in a popover on purpose: everything about alerts stays in one place, and swapping between a list and a drawer looked sloppy (Alex, 2026-12-20). It's anchored under the bell, 380 px wide and `min(560px, 100% − 64px)` high, and keeps that size on both pages, so nothing jumps. The list and the settings scroll without a scrollbar (wheel, touch and keys still work). On phones it's a full-width sheet from the bottom, 80 % high.
- Only one is open at a time, counting the You menu, the bell's panel, an ⓘ and a ⋯ menu too: opening one closes the other. A drawer stays while you use the page beside it. What opens from inside one (a field's ⓘ in a drawer, a confirm) sits on it, and Escape closes only the top one. Clicking its button again closes it.
- Every one has a sentence-case title ("Camera settings"), ✕ at the top right, and closes with Escape.
- **<App> settings**, the drawer ⚙ opens, ends with a **This app** section in every app: **Version**; **Author**, with an ⓘ under Show details holding the app ID, the author's device ID and its libraries; **Alerts**, which opens the bell's Alert settings for this app; **Edit in Development** (admins only, and not in Development itself); and **Turn off <App>**, which asks first, then goes to Applications. An app with settings of its own puts them first; an app without has only This app. Uninstall stays in Applications.
- **⚙'s pages.** Under the title of every app's settings: **Settings**, **Look**, **Design**. Settings is the app's own, with **Room color** first in Half-Light: **Automatic** (the app's own color), ten ready-made colors (no orange and no red: they mean something) and **Any color**, a hue slider. It is yours, kept on this Newbound, the same setting as Applications' Room color…. Graphite has no rooms, so it isn't there. **Look** holds your theme, then **Show edges** in both looks (buttons and fields keep their shape, also when you don't point at them), then the theme's light and movement, with **Motion** first under Movement: **Like your device**, **On** or **Off**. Off stops everything that moves (the lamp and its flame, the way between pages, doors and panels opening); Like your device does the same while your system asks for less motion. Graphite has nothing that moves, so it has no Motion. Show edges and Motion are yours, kept in this browser like the lamp, and **Back to defaults** puts every Look setting back. **Design** holds three parts, after launch. ⚙ always opens on Settings.
- Footer: Cancel and Save at the right. Settings that apply instantly have no footer.
- **One Cancel while deleting:** when the type-the-name confirm opens inside a drawer or popover, its footer (Cancel and Save) hides, so the confirm's Delete and Cancel are the only buttons. Cancel or Escape closes the confirm and brings the footer back; the drawer stays open.
- Popovers and drawers float, so they get a shadow (§X.14).
- **Phones (under 760 px):** every popover, drawer and dialog opens as a full-width sheet from the bottom, title and ✕ on top, like the side list becoming the first page (§X.4), with `--scrim` behind it. Nothing runs off the screen.
- **Banners** ("Get alerts on this device?") sit in the page, right under the header, and push the content down. They never float over controls, so Tab never lands on something hidden.
- **The spot under the header:** every page has one place for banners, right under the header (under the tab row on phones), for the app's own and for one another app brings: Calls' missed call is "**Missed video call from eyevea** · 11:40" with **Call back** and ✕, on whatever app you're in. **One shows at a time:** the newest. When it's dismissed, the one it replaced comes back. A banner's first words may be in 500; its ✕ ("Dismiss") sits at its end, the icon on the 16 px side.
- **The alerts banner is fixed once,** in `app.alerts`, so every app gets the same one: at least 48 px tall, `--panel-2`, a 1 px `--line` under it, 16 px sides, one 13 px line of words, then **Not now** (quiet) and **Turn on** (secondary) at the right. It shows only while this browser hasn't been asked. No app draws its own. It sits in the spot under the header, like any banner.

### X.13 Show details and help

- **Show details** is P5's mechanism: one switch in the header (§X.2, the switch look in §X.11) that shows an **ⓘ** next to anything a newcomer might stop at. Nothing else on the page moves. "Show help" and "Show config keys" become this switch.
  - **Off by default.** One setting for all of Newbound, saved per browser (`nb-showdetails`). Popovers and drawers follow it; they have no switch of their own.
  - **In every app,** in the same spot. On a page with nothing to explain it stays, dimmed, with "Nothing to explain on this page".
  - **On phones** it's a switch in the You menu (§X.17), above Sign out, because the header has no room for it there. Same setting.
- **Always on screen,** switch on or off: labels, values and button words; rules a value must follow (§X.11), errors, ⚠ warnings and fix-it steps; what a change does to your data or to Security ("Saving restarts recording.", "Applies at once"); status, a disabled option's reason, empty states, and a page heading's one line.
- **The ⓘ** is a 24 × 24 px button with the `info` icon (16 px, `--text-dim`), 6 px after the label, switch, heading or name it explains, centered on its text. Its name says what it's about ("About Format"). There's no ⓘ where nothing needs explaining.
- **Its popover** opens under the ⓘ (above it when there's no room), 344 px wide, the §X.12 popover look, and closes with Escape or a click outside. On phones it's full width. Top to bottom:
  1. The thing's name, as a small mono label.
  2. **1 to 3 plain lines:** what it is, and what changing it does.
  3. **"How it works"**, when the docs page says more. Anything longer than 3 lines goes there.
  4. **Technical details**, each with its title above it and a Copy button: the setting key, IDs and fingerprints, addresses and ports, paths on disk, versions. 12 px mono.
- **Where a technical detail goes:** in the ⓘ of the thing it belongs to (a member's peer ID in that member's ⓘ), with a line saying what it's for ("Open it as a drive with the drive address").
- **The test, for each piece of text:** a rule, a warning or a consequence → on screen. Help or a technical detail → in an ⓘ. Longer than 3 lines → the docs page. One exception: **About X** for something made by others is a link on screen, never only an ⓘ (§X.23).
- **Exception:** the Peers "This device" card keeps its own rule (§X.6): values by default, its titles and button words with Show details, and no ⓘ. Alex, 2026-12-22.
- **`?`** opens the app's docs page, which the app **ships in the store** with its code, so it opens locally and works offline. Never a link to GitHub or the web. The product docs project writes one page per app. Until a page exists, `?` opens the app's description.

### X.14 Shape and depth

- **Corners:** 8 px for controls (buttons, fields, tags), 10 px for cards, panels and dialogs. App tiles keep 25% (the icon system). Status dots and pills are fully round. `app.ui`'s 3/6/12 px radii change to match.
- **App tiles are see-through:** no plate fill, just the 1 px outline, so a tile takes the color of whatever it sits on ([`icons.md`](icons.md)). The outline is `#3B4550` on graphite and `#D9D2C4` on paper. Those two live in the icon files, not in `app.tokens`, because an icon shown with `<img>` can't read tokens.
- **Depth:** graphite panels get a 1 px `--line`, no shadow. Popovers and menus get the line plus `0 12px 32px rgba(0,0,0,.6)`. Drawers get the heaviest, `-18px 0 40px rgba(0,0,0,.55)`. Paper cards get the bench spec's `0 6px 22px rgba(0,0,0,.45)`. This follows bench §5.4; the old `app.ui` "no shadows" note is corrected.
- **Badges and pills** are fully round (`999px`) with a fixed height and padding on the sides only, so the text is centered by the height, not by padding: **count** 18 px tall, 4 px sides, 11/500 (the bell's alert badge is 16 px, §X.7); **pill** 24 px, 8 px sides, 13; **banner** 32 px, 12 px sides, 13. A red count is `--danger-text` on `--danger-tint` with a 1 px `--danger` outline (5.2:1), not white on red.
- **Status dots** are 8 px circles, always beside their word (in a pill, a side-list row or a table cell), never alone. The color says how it's going (green fine, red failed, gray nothing happened) and the fill says whether it's finished: a filled dot is finished or steady, a 2 px ring isn't done yet. Five, and no others:

  | Dot | Means | Words |
  |---|---|---|
  | `--good`, filled | finished fine, working | OK, Online, Secure |
  | `--good` ring, 2 px | going fine, not done yet | Running |
  | `--danger`, filled | it failed | Failed, Error |
  | `--text-dim`, filled | nothing happened, nothing wrong | Skipped, Canceled, Off, Offline |
  | `--text-dim` ring, 2 px | hasn't started | Queued, Waiting |

  - In a pill the dot comes first, 4 px before the word, centered on it.
  - The word is `--text` in all five. A Failed pill is a gray pill with a red dot, not a red pill: red words are for error messages (§X.7), and a whole column of red pills in a runs table would shout. Counts keep the red count above.
  - The dot is `aria-hidden`; the word is what a screen reader reads. Every dot passes 3:1 on `--panel`, `--panel-2` and `--ground`: `--danger` 3.3:1 at its lowest, `--good` 5.1:1, `--text-dim` 4.6:1. `--text-faint` is never a dot: it reads as disabled.
  - Dots don't pulse or move. "Not finished" is the ring, not an animation (bench §5.4 allows only the live-preview pulse).
- **Text over video and images:** no text shadows. Labels sit on the glass plate (`--glass`, 1 px `--glass-edge`, 14 px blur, §X.6). A bar along the top or bottom of a video fades from `--ground` to clear: `linear-gradient(color-mix(in srgb, var(--ground) 85%, transparent), transparent)`.
- **Spacing:** every gap, margin and padding is one of 4, 8, 12, 16, 24, 32 px, except a button's 14 px side padding (§X.10). 4 keeps a label tight on its field; 12 is for the header and footers. Today 10, 14 and 18 px appear too, from hand-written CSS.
- **Inside the shared components**, a few values off that scale are allowed, because the rows look right as drawn. They live in `app.ui` only; an app's own CSS still keeps to the scale. The full list:

  | Value | Where |
  |---|---|
  | 10 px sides | tabs, fields, menu items |
  | 12 px sides | the search box |
  | 14 px sides | buttons, side-list rows and group headers, meta lines, message bubbles (10 px top and bottom) |
  | 10 px gap | side-list rows and meta lines |
  | 6 px gap | inside buttons and chips (icon to words) |
  | 6 px | toast's right side, the side list's section label (14 px above, 6 px below) |
  | 12 px text | chip labels (the one size outside §X.8) |
  | 6 px sides | switches (the button around the track) |
  | 6 px corners | menu items |
  | 4 px corners | the `/` key in the search box, the checkbox's box |

### X.15 Code: one stylesheet, one header

- `app.tokens` is the only file that declares colors, fonts and radii. No app declares its own colors. The 89 hard-coded colors found in the audit each map to a token.
- Every app page links `app.tokens` + `app.ui` and uses the shared `app:header`.
- **Every app opens from an address** after `#`: a tab (`#tab=runs`), its settings (`#settings`), its own search filled in (`#q=backup`), a help section (`#help=…`) and one thing (`#automation=a40`, `#chat=marc`, `#peer=…`). Newbound search, the bell and "Search in…" open apps this way, and back and forward work.
- **Each app lists its pages, settings, own search and a few things to do** for Newbound search, in its library's metadata (§X.18). Help sections come from its docs page.
- **One phone breakpoint: 760 px.** It's set once in `app.ui`, and scripts read it from there instead of writing their own number (Files and Peerchat used 640).
- **No backup values in `var()`:** write `var(--accent)`, not `var(--accent, #f0a63c)`. A piece that shows up on other apps' pages (the ring banner, tiles, alerts) makes sure `app.tokens` is loaded, and adds the link itself if it isn't.
- `docs/kit.md`, which `app.tokens` points to, is written as part of phase 2 or the pointer is removed.

**Phases** (each its own PR, on a branch, merged only with Marc's OK):

0. **Page template**, first and small: a doctype on every page (out of quirks mode, then a look over every app, since layouts can shift a pixel or two), `lang="en"`, and pinch-zoom allowed again (no `maximum-scale=1`). It has no app to ride along with (§X.16).
1. **Tokens:** body and button fonts, `--danger-text` and the other new tokens (§X.7), radii, the faint-gray uses, `app.ui`'s shadow note.
2. **Shared header:** `app:header`, with ⌂, title, path/tabs, page action, search, Show details, ⚙, `?`. It owns the `nb-showdetails` setting and sets `body.nb-details`; `app.ui` gets the ⓘ and its popover as one component, so an app writes only the words and details. Try it on one app (Security).
3. **App by app** onto the shared kit, one PR each, in three waves: Applications, Security, Automations; then Files, Camera, Calls, Call notes, Nebula, Peerchat; then Agent, Atlas, Peers, and **Development last**, onto this standard like the others (same tools and features, the guide's header, spacing and alignment), with the rename as its own PR right after (§X.9).
4. **Login** wordmark and the Newbound mark; the favicon.
5. **Newbound Sans:** shipped (PR #89).

Plain fixes ride along in the phase that touches each file: the opaque tile plates in Agent, Calls, Camera, Files and Nebula become see-through (icons v1.1), Dev's title weight, and the shared fallback tile for Atlas and Peerchat (both have their own icons now, `icons.md`).

### X.16 Accessibility

Each rule rides along in the phase that touches the page (§X.15), and the design check learns it so it doesn't come back. The aim is WCAG 2.2 AA.

- **Structure:** the app title in the header is the page's `h1`; section titles ("Users", "Groups") are `h2`, not styled text. The content sits in `<main>`, the header in `<header>`, a side list in `<nav>`.
- **Page template:** doctype, `lang`, zoom allowed (phase 0).
- **Images:** every picture that means something has alt text; decorative ones and app tiles next to their name get `alt=""`.
- **Focus:** the keyboard ring (§X.10). **Field rules:** always shown (§X.11). **ⓘ buttons:** 24 px targets with a name, and Escape puts focus back on the ⓘ (§X.13). **Banners** never cover controls, and **dialogs** become sheets on phones (§X.12).
- **Color is never the only signal:** a status dot has a word (§X.14), a moon has its icon (§X.6), a red count is also a number.
- **Checkboxes and switches** are a native checkbox and a `<button role="switch">`, each named by its visible words, with edges of 3:1 or more in every state but disabled (§X.11).
- **Contrast:** text 4.5:1, large text and the parts of a control 3:1. `--text-faint` is never readable text (§X.7).

### X.17 You and themes

**The You button** (§X.2) opens **your menu**, a popover under it (a sheet from the bottom on phones). Top to bottom:

1. Your name, and a small ADMIN or USER label after it.
2. **THEME**, with an ⓘ when Show details is on, and the theme list: one 40 px row per theme, each a radio button, a small color swatch and the name. **Graphite** (marked "Default") and **Half-Light**, both built into Newbound. A third row only when your current theme came from Themes in Applications: its name, checked, "from Themes"; if you switch back, it stays until the menu closes. No other themes are listed here. The list ends with a **More themes…** row, in `--text-dim` with a › at its right end, which opens Applications ▸ Themes. It shows only for people who can open Applications (admins); everyone else picks from the list.
3. One line: "Applies at once, only for you, wherever you sign in to this Newbound."
4. On phones only: the **Show details** switch (§X.13).
5. A thin line, then **Sign out**.

No Save button: a theme applies the moment you pick it.

**Themes:**

- **A theme is a look,** never behavior: colors, light, glass, edges and shadows, and how the shared parts (the header, popups, toasts, tables, the states) look. It never changes an app's layout, features or words, and no app has code for one theme.
- **Graphite** is today's look, the default: the tokens in `app.tokens` and the rules in this guide. **Half-Light** ships with Newbound too, as the second built-in theme.
- **It belongs to the person:** saved in their own record on this Newbound, so it follows them to any computer or phone they sign in from. It doesn't copy to their other Newbounds; Export and Import on Applications ▸ Themes carry it there. Peers get no theme.
- **It reaches every app on the shared kit,** also one it has never seen. An app that draws its own screens keeps its look.
- **More themes** (getting, adding, changing how one looks, comfort settings, app colors, export and import) live on one page in Applications, **Applications ▸ Themes**, not in an app of their own. Two ways in: More themes… in the You menu, and a Themes row in Applications settings (⚙). No tile on the home grid. Editing a theme opens it as a step, `⌂ Applications ▸ Themes ▸ Ember` (§X.2).
- **Applications ▸ Themes** is a gallery page (§X.5, 1056 px): the page heading "Themes", the line "How Newbound looks for you, wherever you sign in to this Newbound. Each person picks their own.", then **On this device**: Graphite, Half-Light, then the themes you made. Each card shows the theme on a real page, drawn small, with its name and where it comes from under it; the one you use has an **In use** pill. A card opens the theme's drawer (§X.12): a bigger picture, what it is (Built in, or Made by you · From Half-Light · Dark or Light), one line about it, "Colors and shapes only. A theme can't load anything, run code or change what an app does.", the contrast check (§X.16), then **Use it** (main), **Try in this tab** and **Edit a copy** (**Edit** for your own), "Changes only your theme. Others on this device keep theirs.", pictures of other apps in it, and, for your own themes, **Remove <name>** with the type-the-name confirm. Under the gallery, **Move your look**: Export and Import (below), then **Which apps follow your theme**.
- **Try in this tab** puts the theme on this tab only and saves nothing. A banner in the spot under the header says so, "Trying **Ember** in this tab only. Nothing is saved.", with **Stop trying** and **Use Ember**. Leaving the page ends it.
- **The editor** opens as a step, `⌂ Applications ▸ Themes ▸ My Half-Light` (`‹ My Half-Light` on phones). The preview reads like the page you're on: on the left a real app page in the theme, drawn as big as fits, with **Show it on** (which app) above it and the **contrast check** under it; the controls on the right, a 360 px `--panel` column that scrolls on its own, with **Cancel** and **Save** at its foot. On phones the preview comes first and the controls under it, the foot staying at the bottom.
- **The built-ins never change in place.** Graphite and Half-Light offer **Edit a copy**, never Edit. A copy is named "My Half-Light", says "A copy of Half-Light. Half-Light itself never changes." and is saved as a new theme of yours ("Save as new theme"). A copy keeps only what you changed: when an update changes Half-Light, your copy gets the update and keeps your changes on top.
- **Controls, top to bottom:** Theme name; **Start from** (Graphite, Half-Light or one of yours); **Colors**: one 40 px row per color (Walls, Panels, Raised panels, Lines, Words, Quiet words, What you can press), each with its swatch, name and value in 11 px mono; a row opens Hue, Saturation and Lightness sliders under it. In a theme made from Half-Light, **Each app's own color** (a switch) comes before "What you can press", which shows only when it's off. **Light** and **Glass** hold Half-Light's lamp and glass sliders when they come (empty groups are left out). **Shape**: Corners on controls (0–16 px), Corners on panels (0–24 px). **Edges and shadows**: Edges and Shadows, 0–200 %. Each group has a small mono label and a chevron, and opens and closes.
- **A slider** (a new part): its label in 13 px `--text-dim` on the left, its value with its unit in 11 px mono on the right, the track under them, full width: 4 px, `--panel-3`, the part up to the value in `--accent-dim`, a 16 px `--text` knob; 12 px under each slider. Arrow keys move it by one, Page Up and Page Down by ten; the keyboard ring goes round it. It acts at once: the preview changes as you drag.
- **The contrast check** lists each pair (words on the wall, on panels, quiet words, what you can press, words on the main button) with its ratio and an OK or Failed pill. Save waits until every pair passes 4.5:1, and says why under the controls: "Fix contrast first: 2 pairs are under 4.5:1." **Fix contrast** moves only the failing colors until they pass, and says what it moved, with Undo.
- **Your own themes are yours:** saved only for you, in your own record on this Newbound, next to your theme. Nobody else sees them, and Remove takes them away from you only. Saving the theme you use applies it at once.
- **Export** saves your look in one file, `<you>-look.nbtheme`: your theme and the themes you made. **Import** opens such a file and applies it at once, with Undo in its toast ("Imported your look: Ember."). A file that isn't a Newbound look, or holds anything but colors and sizes, is refused under the button, and nothing changes. App icons aren't in it.
- **No flash:** the page knows the theme before it draws, from the second page on.

### X.18 Newbound search

A **launcher**: it takes you to an app, a device or a page, or to the place where you do something. It **never shows what's inside an app** (messages, files, notes); each app's own search does that, on its page.

- **Opens** from the header's search box, a 320 px box (§X.2), or with Ctrl K (⌘K on a Mac), from anywhere, also while typing. A panel 640 px wide, 64 px from the top, centered, over `--scrim`; full screen on phones, with Cancel.
- **Finds, in this order:** **Apps** (open, Turn on, Install) · **Peers** (a device, in Peers; admins only) · **Things to do** ("Take a snapshot", "New automation": it takes you to where you do it and never runs anything) · **Jump to** (an app's pages, its settings, its help sections) · **Search in…** ("Search Files for 'backup'": opens that app with its own search filled in; the app you're in first). Five per group.
- **Order inside a group:** the exact words first, then names starting with them, then a word starting with them, then names containing them.
- **Only what you may use:** apps you may open, and only the things to do you're allowed to run.
- **Empty box:** your recent searches and the things you opened lately (this browser only, with Clear), then your five most used apps.
- **Nothing found:** "No app, device, command or page matches 'zz'. You can still look for it inside an app:" with the Search in… rows.
- **Keys:** ↑ ↓ to move, Enter to open, Esc to close and go back where you were. `/` goes to the page's own search; on a page without one, it opens Newbound search.
- **This device only, no AI,** and what you type isn't sent anywhere. With Show details on, a thing to do also shows its command's name.
- **The one exception: Development.** There, Newbound search also does Development's jump: its libraries, controls and commands by name at once, and the code inside them from three letters, opening the right control, tab or command. It's your own code in an admin-only app, not anyone's messages or files, so the reason for the launcher rule doesn't apply.

### X.19 States

One shared piece shows how a part of a page is doing, **in the place the content would be** (a page, a list, a panel), left-aligned on the content's edge. The same shape every time: one line saying what's going on, one help line saying what to do, one button.

| State | When | What it shows |
|---|---|---|
| Loading | still waiting after 0.4 s | A 2 px ring dot (§X.14) and "Loading automations…". Nothing moves. Before 0.4 s: nothing, so quick answers don't flash |
| Still loading | after 10 s | "Still loading. This is taking longer than usual." and a quiet Try again |
| Empty | nothing here yet | "No automations yet.", one line on what goes here, and the one button that adds the first (secondary, so the page action stays the main one) |
| No matches | a search or filter leaves nothing | "No automations match 'backup'." and a quiet Clear search |
| Error | loading failed | What failed, in `--danger-text`; what to do; Try again. The technical part (command, answer, time, Copy) is in the ⓘ, with Show details on |
| Peer didn't answer | the thing lives on a peer | Names the peer: "Marc's Mac didn't answer. It may be offline or asleep." Never blames the person |
| No access | signed in, no permission for this app | "No access" as the page heading, then "Your account, Sam, doesn't have permission to open Automations. Ask your Newbound admin to give you access." and Sign in as someone else. A part of a page you can't use isn't shown at all |

**Lost connection:** a banner under the header (§X.12): "Can't reach Newbound on this device. Trying again in 8 s." and Try now. It shows only when this device can't be reached at all, not during a short reconnect. The page stays readable under it. When it's back: "Back online." for 3 s, then the page refreshes. After Restart now, the words say so: "Newbound is restarting. This takes about 20 seconds."

### X.20 System pages

The pages outside any app have a slim header: ⌂ and a title, plus the bell and You when you're signed in; no search, ⚙ or `?`. Their content is the §X.19 shape, in the 860 px column (§X.5). They never link to the web.

| Page | What it says | Way forward |
|---|---|---|
| Not found | "Page not found" · "The address may be mistyped, or the page was removed." | All apps |
| App not installed | "Atlas isn't on this device" · "Marc's Mac offers it." / "No device you're connected to offers it." / "Ask your Newbound admin to install it." | Install Atlas (admins, when a peer offers it) · All apps |
| App turned off | "Atlas is turned off" · "Its data is still here. Turn it on to use it." / "Ask your Newbound admin to turn it on." | Turn on (admins) · All apps |
| Server error | "Something went wrong" · "Newbound on this device hit a problem showing this page. Try again; if it keeps happening, restart Newbound." · a short reference also in the log | Try again · All apps |
| JavaScript off | One line on top of every page: "Newbound needs JavaScript. Turn it on in this browser's settings, then reload." | — |

**Sign in** keeps today's card: the mark and the wordmark, Username, Password, "Keep me signed in on this device", one message line and Sign in. The message line says: "Enter your username and password to sign in." · "Wrong username or password." (red, both fields marked) · "You're signed out." · "Your session ended. Sign in again to go back to Automations." (and it does) · "Too many tries. Wait a minute, then try again."

### X.21 Toasts

A short line at the bottom that confirms **something you just did**, when the page doesn't already show it changed: "Daily backup saved.", "Link copied.", "Daily backup turned off." with Undo.

- **Not for** errors you must fix (on the field, §X.11, or §X.19), things that need a decision (a dialog), or news from the background (the bell).
- **Words:** past tense, one short sentence, a period.
- **At most one button,** quiet: Undo (only when one step undoes it) or View. And ✕.
- **4 seconds,** 6 with a button. Pointing at it or moving the keyboard into it pauses the clock.
- **Bottom center,** 24 px up, 320 to 560 px wide; `--panel-3` with a 1 px `--line` and the popover shadow (§X.14). Phones: full width less 16 px on each side.
- **One at a time:** a new one replaces the old one. Read out politely by screen readers.

### X.22 Tables

- **Width:** full width, 24 px from each edge, the first column on the content's left edge (§X.5).
- **Header:** 32 px, 13 px `--text-dim`, sentence case, a 1 px `--line` under it.
- **Rows:** 40 px (56 px when a column has a second line), 13 px, a 1 px `--line-soft` between them. Pointing: `--panel-2`. Keyboard: the amber ring around the row. Long text ends in "…", with the full text on hover.
- **Columns:** words on the left; numbers, sizes and durations on the right, with even digits. Dates as words ("Dec 27, 10:02"; "Jun 3, 2024, 09:05" when it isn't this year). Status as a pill with one of the five dots (§X.14). IDs and keys only with Show details, in mono, except an ID people use as a name, which is the second line under it.
- **Second line:** a cell can have a second line under its words, 12 px `--text-dim`: Security's username, in mono, under the person's name. The table can be sorted by it too: the header says "Name · ID", each word its own sort.
- **Icons:** a row gets an icon only when the rows are different kinds (Files: folders and files), 16 px, 12 px before the first column's words. Never the same icon on every row.
- **Opening:** when a row is a thing (a run, a user, a file), clicking it or Enter opens it. Everything else about the row is in its ⋯ menu at the row's end: shown when pointing or focused, always on touch screens.
- **Sorting:** only where it helps. Click the header: ↑ then ↓. The sorted header is `--text` with its arrow; the order is kept per browser.
- **Choosing several:** a checkbox column only when there's something to do with several rows. Checking rows shows a bar above the table, "3 selected" and the actions; the header box checks all.
- **Long lists:** up to 200 rows, then Show more at the bottom.
- **Empty, loading, errors:** §X.19, under the header.
- **Phones:** a list: the first column as the title, its second line and then the others in one line under it, its icon before it, ⋯ at the end, sorting as one row above.

### X.23 Made by others

Every app that uses something we didn't write says so, in plain words: a program (Whisper, FFmpeg), a model or data file, an online service (STUN servers, Let's Encrypt), the tools that build it. Alex's rule, 2026-12-25.

- **The name** is **Made by others**. The notice's first line says "third-party software" (or "third-party services"), so the usual term is there too, and Newbound search finds it by either.
- **One notice per thing,** kept with the library that uses it and read from it (Call notes' `notices` command). Each thing has a name, its version or where it is (mono), a one-line summary, its license as a pill, and whether it connects out. Then the same **seven questions,** in this order: What it is · Why it's here · How it works · Can it spy or connect out? · License · What we do to keep it safe · Honest footnotes.
- **The words follow the device:** what the app will really do here (built from source, a ready-made program, one already on the device) and where each download comes from. Never a claim we haven't checked. What we haven't checked goes in Honest footnotes.
- **Before anything new comes onto the device** (Install, Download): one line next to the button says what downloads, from where. The button ends with "…" and opens **Before you install X**, the kit's drawer (§X.12):
  1. A first line: "Install puts three things we didn't write (third-party software) to work on this device."
  2. **At a glance,** the kit's table (§X.22): What · License · Connects out. Only with two things or more.
  3. Each thing, folded, the first one open.
  4. The footer: **Cancel** · **Install X** (main). Cancel and Escape install nothing. Install never skips the notice.
- **After,** where the thing is used: **About X**, a link like the page's other links, always on screen, never only an ⓘ (§X.13). It opens **Made by others · App** with the same notice.
- **In ⚙ › This app** (§X.12, v1.17): a **Made by others** row after Author: "Three things Call notes uses. Connects out: at install (GitHub); at download (Hugging Face)." and **Show**. Only for an app that uses something.
- **In ?:** How it works ends with a **Made by others** section: each thing in one line (name, license, what it does, whether it connects out) and **Read the whole notice**.
- **For all of Newbound:** Applications › ⚙ (Device settings) has a **Made by others** section, "12 things on this device", and **Show the list**: every thing every app on this device uses, what connects out first, each with the apps that use it.
- **A line, not a drawer,** for what Newbound doesn't download or install: FFmpeg found on the device, the build tools, the Python and Rust that come with Newbound. They get a notice and a list row only. A service asked without an install gets one line where it's used: Peers' code says "To make it, Newbound asked public servers run by Google, Cloudflare and Nextcloud for this device's internet address. They saw that address and nothing else." and **About these servers**.
- **Not the license files.** The notice says what a license means for you. The full texts stay in the docs.

### X.24 Open

- **Font license** for Newbound Mono and Newbound Sans: TBD (Newbound LLC).
- **The spheres:** Marc's (§X.7).
- **The rename's details:** Marc (§X.9).
- **Development on phones:** on hold (Alex, 2026-12-28). Today its header runs off a phone's screen; it gets its own decision later.


### X.25 Applications home

Same in Graphite and Half-Light: full width, the three sections, drag to rearrange, the tile menu (right-click), Change icon and Turn off all work in both. A theme changes the look, never the layout or what you can do.

**Three sections** (they replace the "Show inactive" and "Show available" switches):

1. **Your apps**: installed here and on.
2. **Not active**: installed here, switched off (grey tile, as before).
3. **Offered by your peers**: on a connected peer, not installed here (dashed blue ring, as before).

- Each section starts with a small UPPERCASE mono label (§X.9) and a count, and folds with a click. The fold is remembered per person. All open the first time.
- An empty section doesn't show.

**Arrange: drag.**

- **Drag a tile** to move it within its section. On touch: hold, then drag. Keyboard: Alt+arrow keys. Esc cancels a drag.
- **Sort A to Z** link at the end of a section's label puts that section back in order.
- No pinning: dragging covers it (Alex, 2026-12-31).
- The order is saved per person, on this Newbound, like the theme.

**Tile menu.**

- Each tile's ⋯ opens the kit's card menu. **Right-click** (long-press on touch) opens the same menu: a shortcut, never a menu of its own.
- Items, in order: **Open**, **Details**, **Move to start**, **Move to end**, **Change icon…**, **Room color…** (Half-Light only), then **Turn on**, **Turn off** or **Install**, whichever applies.
- Move to start / Move to end move the tile within its section, like a drag.
- Room color… picks the app's room color for you, on this Newbound (default Automatic = the app's `room` token, §X.7). Graphite has no rooms, so the item isn't there. Room color… shows the same ten colors and Any color as ⚙.

**Change icon** (the Change icon mockup, v2, Alex's picks of 2026-12-29):

- In the Details drawer, an **Icon** row right under the picture: words on the left, a secondary **Change icon** button on the row's right edge (§X.12 drawer row).
- The picker opens inside the drawer: Newbound app icons, the icon kit's stock icons, or your own picture (PNG, JPG, WebP or SVG, up to 1 MB). **Back to the original** sits in the picker's footer.
- Saving shows a toast with Undo.
- Only for you, on this Newbound. The app's own picture never changes. It shows everywhere the app's icon shows: Applications, Newbound search, Alerts rows.

---

*History: decided by Alex on 2026-12-16/17, from a 22-row decisions doc, three rounds of mockups and three audits of all 12 apps (an inventory, a brand check and a UI audit). v1.1 adds six rules the design check needed (weights, avatar colors and initials, badges, text over video, no backup colors), decided by Alex on 2026-12-17. v1.2 adds three rules from bringing Peerchat onto the standard (chat rows, big emoji, wallpapers) and says plainly that the button padding is the one off the spacing scale, decided by Alex on 2026-12-17. v1.3 takes in the icon kit's 1.4.0 release through `icons.md` v1.2: the Newbound greens on the core apps, the icon color families and the two Newbound marks, while tiles stay see-through, decided by Alex on 2026-12-18. v1.4 brings the Peers moons back to color ("Before, fixed"), puts the Peers scene on black with a green grid, moves focus to a keyboard-only amber ring (the hover look failed WCAG), and adds the accessibility section from the Dec 18 re-scan: field rules always shown, banners in the page, sheets on phones, the page template first; decided by Alex on 2026-12-18. v1.5 takes in icon kit 1.5.1 through `icons.md` v1.3: the kit's tiles are see-through themselves and Calls has its icon, and adds the Peers "this device" card (values first, titles with Show details, the name in lime, the online count next to the title), on 2026-12-18. v1.6 makes the Original the Newbound mark: the favicon, the home-screen icons and the mark on Login, picked by Alex on 2026-12-18. v1.7 adds the bell: one alerts list for all of Newbound at the header's right edge, after a line, for admins; a coral badge; a two-page popover that is also the one home of Alert settings; on the Peers plate too. Decided by Alex on 2026-12-20, from the alerts-bell mockup. v1.8 writes down the six "decide once" picks from the rollout audits, agreed by Alex on 2026-12-19: no warning color, a `--scrim` token, the alerts banner fixed once in `app.alerts`, the components' own off-scale values, one 760 px breakpoint, and each app's docs page shipped in the store. (The seventh, `?` at the far right, was already the rule.) v1.9 says which letters the fonts cover: Western and Central European Latin since Newbound Sans 0.4.0 and Newbound Mono 0.7.0 (mraiser/newbound#122), other scripts falling back to the system font; agreed by Alex on 2026-12-21. v1.11 redefines Show details: the switch, off by default and in every app, shows an ⓘ next to anything that needs explaining; the ⓘ holds 1–3 lines, a link to the docs and the technical details with Copy, while rules, warnings and consequences stay on screen; the Peers "This device" card keeps its own rule. Picked by Alex on 2026-12-22 from three mockups, replacing the 2026-11-19 "help text and technical names" switch. v1.12 adds the three pieces the Automations "Run" work needed: the checkbox (waits for a button) and the switch for one thing (acts at once), with the test between them, one switch look for Show details too, whose off edge moves from `--line` (1.4:1) to `--text-dim` to pass 3:1; and five status dots, red for Failed, a green ring for Running, always with their word; decided by Alex on 2026-12-24 from the v1.12 mockup, after one round of notes ("Active" for an automation's switch, a green ring for Running, mid-gray for Skipped, every part 3:1). v1.13 gets every app ready to move onto the shared kit: the You button and menu with the two built-in themes, Graphite and Half-Light, and Sign out; Show details in the You menu and the page action in the tab row on phones; Newbound search as a launcher, with each app's own search on its page; the states inside a page; the system pages; toasts; tables; app addresses; and Development following this guide too, moving last. Decided by Alex on 2026-12-27/28 from the theme-picker, Newbound search, state pages, system pages and toast-and-table mockups. v1.14: when the full header doesn't fit, it goes compact (the search icon, Show details as its switch only, the page action as its icon only), so the title isn't squeezed away; a fixed 1024 px line was tried first, but at exactly 1024 px Automations' title still showed as "Au…", and it would have stayed cut up to about 1100 px; decided by Alex on 2026-12-28 from the AUT-1 v4 mockup and the kit-parts pictures at 1024 and 1023 px. v1.15 takes in what Security, Automations, Files and Calls worked around when they moved onto the kit: the page action never looks disabled, marks the blank fields when pressed and shows "Saving…" while it works; a table cell's second line (the ID under the name, sortable) and an icon only for mixed kinds; one spot under the header for banners, one at a time, the newest, the alerts ask in it too; dates that keep their year; one floating piece at a time; the phone tab row's tighter tabs; the tabs in their own row when even the compact header would cut the title; a page that waits for its header so nothing jumps. Picked by Alex on 2026-12-29 from the kit look additions mockup (1 B, 2 B, 3 left as it is, 4 the banner under the header), and A for four tabs in a narrow window; the text OK'd by Alex the same day. v1.16: on phones an opened item shows only its last step, whole where it fits ("‹ My share" instead of "⌂ Fi… ▸ My s…"), with ‹ in ⌂'s place as the way back, and a delete confirm in a drawer or popover hides that panel's Cancel and Save, so there is one Cancel; picked by Alex on 2026-12-29 from the moves' decision page. It also writes down the `room` token, in core `app.tokens` since mraiser/newbound#151: each app's own color, which Half-Light makes its amber from (§X.7). The text OK'd by Alex the same day. v1.17: ⚙ in every app, in the same spot, on phones too, drawn with the kit's settings icon; its drawer ends with a This app section (version, author, alerts, Edit in Development, Turn off). Picked by Alex on 2026-12-30 from the ⚙-everywhere mockup (A as mocked). v1.18: themes live on one page in Applications, Applications ▸ Themes, reached from More themes… in the You menu and from Applications settings; a theme stays on the Newbound it was set on, and Export and Import carry it to another. Marc's answers on Dec 29 and 30, picked by Alex on 2026-12-30 from the Themes in Applications mockup; the text OK'd by Alex the same day. v1.19 adds Made by others (§X.23): Alex's Dec 25 rule that every app says what it uses that we didn't write, placed as picked from the third-party notices mockup on 2026-12-30 (a drawer before Install, an About link after, the This app row, the ? section, the Device settings list, a line for STUN). The name, Made by others, picked by Alex the same evening; built first in Call notes (alex89romanov/newbound-callnotes#9, #10); the text OK'd by Alex the same day. v1.20: Applications ▸ Themes as built: the gallery, a theme's drawer, Try in this tab, the editor (preview on the left, controls on the right, the slider), copies of the built-ins, your own themes kept in your own record, Export and Import of your look, and More themes… only for people who can open Applications. Picked by Alex on 2026-12-31 from the Themes in Applications mockup ("your picks"); the text OK'd by Alex on 2026-12-31 ("OK as written"). v1.21: Applications home: full width, 24 px from each edge, panels over the apps (§X.5); three folding sections, Your apps, Not active and Offered by your peers, in place of the two switches; drag to rearrange (hold on touch, Alt+arrows, Sort A to Z, no pinning); the tile menu, also on right-click and long-press: Open, Details, Move to start, Move to end, Change icon…, Room color… (Half-Light only), then Turn on, Turn off or Install; Change icon as in its v2 mockup; order, folds, icons and room colors kept per person on this Newbound (§X.25). The text OK'd by Alex on 2026-12-31 ("OK as written", v5 of the Applications home text, with his additions: Move to start and end, Room color, panels over the apps). v1.22: the header takes HL-Design's sizes in both looks: 24 px edges (8 px on phones), gaps of 8 px on the left and 4 px on the right with 6 px either side of the line, and a 320 px search box; only the sizes, the header's order, items and style stay. Picked by Alex on 2027-01-01 (B, "If we are talking ONLY about size … let's go with the Mockup"); the text OK'd the same day. v1.23: the header's last two spacings from HL-Design, in both looks: tabs start 20 px after ▸, and on phones the left side's gaps are 4 px. Picked by Alex on 2027-01-02 (A, header-tabs on the step-2 decisions page); the text OK'd the same day ("if it matches my choices then ofc change it"). v1.24: ⚙'s pages, Settings, Look and Design, with Room color first in Half-Light (Automatic, ten ready-made colors, Any color as a hue slider), the same colors in Applications' Room color…, and on Look Show edges and Motion; ⚙ always opens on Settings (§X.12, §X.25). Picked by Alex on 2027-01-02 on the step-2 decisions page (settings-graphite, -anycolor, -colors, -opens and -design A; settings-look A with the mockup's Show edges and Motion, Text size after launch); the text OK'd the same day ("if it matches my choices then ofc change it").*
