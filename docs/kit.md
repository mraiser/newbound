# The UI kit

How an app page gets Newbound's look: two stylesheets and one header. The rules behind them are in [`design/DESIGN.md`](design/DESIGN.md) Part X.

## TL;DR

| Piece | What it is | How a page uses it |
|---|---|---|
| `app:tokens` | Every colour, font, radius, size, gap and shadow, as CSS custom properties | `<div class='data-control' data-control='app:tokens' hidden></div>` |
| `app:ui` | The older class names (`.textinput`, `.card`, `.coloredbutton` …) drawn with the same values | `<div class='data-control' data-control='app:ui:{}'></div>` |
| `app:header` | The one header every app shares (§X.2) | see below |

## The tokens contract (v1)

- The custom-property **names** in `app.tokens` are stable: apps and bricks may rely on them. Values may be tuned. Names are only ever added.
- `app.ui` keeps its own copy of every token, value for value, so a page that loads only `app:ui` gets them too. When a token is added to `app.tokens`, add it to `app.ui` in the same change. `tests/tokens.rs` fails if the two differ, or if `app.tokens` differs from a value the design guide writes down. The Design System page and the design team's mockup kit read their values from `app.tokens` too.
- Write `var(--accent)`, never `var(--accent, #f0a63c)`: no backup values (§X.15). A piece that shows on other apps' pages (alerts, the secure-address card) loads `app:tokens` itself if a page has none.
- The `[hidden]` rule, the reduced-motion block and the `.lbl` role are part of the contract.

| Group | Tokens |
|---|---|
| Graphite | `--ground` `--panel` `--panel-2` `--panel-3` `--line` `--line-soft` `--text` `--text-dim` `--text-faint` |
| Paper | `--paper` `--paper-edge` `--ink` `--ink-dim` |
| Interaction | `--accent` `--accent-dim` `--accent-tint` `--on-accent` |
| State | `--good` `--danger` `--danger-text` `--danger-tint` |
| Glass | `--glass` `--glass-edge` |
| Backdrop | `--scrim`, behind a phone sheet (§X.12) |
| People | `--avatar-1` … `--avatar-8`, each with `-text` |
| Peers scene | `--canvas-3d` `--grid-3d` `--this-device` `--moon-alerts` (the bell's coral) `--moon-alerts-gold` `--moon-chats` `--moon-camera` `--moon-fillmore` `--moon-files` |
| Shape | `--radius-control` (8) `--radius-card` (10) `--radius-tile` (25%) `--radius-round` (999) |
| Size | `--header-height` `--control-height` `--row-height` `--group-height` `--count-height` `--pill-height` `--banner-height` `--sidelist-width` `--drawer-width` `--content-narrow` `--content-wide` |
| Spacing | `--space-4` `--space-8` `--space-12` `--space-16` `--space-24` `--space-32` |
| Depth | `--shadow-popover` `--shadow-drawer` `--shadow-paper` |
| Type | `--sans` `--mono` `--disp` |

## The header

```html
<div class='data-control' data-control='app:header:{
  "title": "Automations",
  "help": "https://…/docs/guide.md",
  "tabs": [{"id": "all", "label": "All"}, {"id": "runs", "label": "Runs"}],
  "active": "all",
  "action": {"label": "New automation", "icon": "<svg …>"},
  "search": {"placeholder": "Search"},
  "settings": true,
  "details": true
}'></div>
```

Pass only what the app has. Everything is optional except `title`.

| Key | Shows |
|---|---|
| `title` | The app's name, as the page's `h1` |
| `titleHref` | Makes the title a link (Dev: the title opens the Shelf) |
| `tabs`, `active` | ▸ and the tabs; a tab with `href` is a link |
| `path` | An opened item in place of the tabs: `[{"label": "Daily backup"}]`; earlier steps may have `href` |
| `action` | The one page action (main button). `icon` is SVG markup or an image URL |
| `search` | The search box; `/` opens it |
| `details` | The Show details switch; it sets `body.nb-details` and remembers the choice per app |
| `settings` | ⚙ |
| `help` | `?`, opening the app's docs |

**The bell** (§X.2) is not a key: there's nothing to pass. The header shows it by itself, with the line before it, in admin sessions (only they get alerts). It asks `NBAlerts` (mounted by ⌂) whether this session gets alerts. The bell itself (line, button, badge), its look and its panel, with the list and Alert settings, all live in `app.alerts`: the header only calls `NBAlerts.mountBell(box)` at the end of its right side. A bar that isn't `app:header` does the same: Peers calls `NBAlerts.mountBell(plate, {under: plate})` so the panel opens under its plate, right edges lined up (§X.6).

**The alerts banner** (§X.12) is drawn by `app.alerts` too: "Get alerts for calls and messages?" with **Not now** and **Turn on**, right under the header, the first time a browser can be asked. It pushes the page down and covers nothing. Apps draw no ask of their own: a page with `app:header` gets the banner. A page that isn't on `app:header` yet still gets the older floating card.

The header sends these events on its element (they bubble): `nb-header-tab` `{id}`, `nb-header-step` `{index}`, `nb-header-title`, `nb-header-action`, `nb-header-search` `{value}`, `nb-header-settings`, `nb-header-details` `{on}`, `nb-header-alerts` `{open}` (the bell's panel opened or closed).

Its element's `api` has `setTitle(text)`, `setActive(id)`, `setPath(steps)`, `setDetails(on)`, `focusSearch()` and `openAlerts(page)`. `page` is `"list"` or `"settings"`: Applications' "Alert settings are under the bell" line uses `openAlerts("settings")`.

Under 1024 px the search box becomes an icon; under 760 px the tabs move to their own row, the action keeps only its icon and Show details only its switch. ⌂, `?`, ⚙ and the bell never move. Keyboard focus is a 2 px amber ring; a mouse click shows none (§X.10).

**The phone breakpoint** is set once, in `app.ui` (§X.15). `document.body.ui.phone` is a `MediaQueryList` that matches under 760 px, and `document.body.ui.PHONE` is 760. Read them there instead of writing a number. Controls load in any order: if `app.ui` isn't there yet, wait for `nb-ui-ready` on `document`. Stylesheets write `@media (max-width: 759px)`, because a media query can't read a CSS variable.
