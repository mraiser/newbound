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
  "settings": true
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
| `settings` | ⚙ |
| `help` | `?`, opening the app's docs |

**Show details** (§X.13) is not a key either: every header has the switch. It shows and changes the one Newbound-wide setting (below). While the page has no ⓘ on screen, it is dimmed, with "Nothing to explain on this page" as its tooltip and description. It still works there, since the setting is Newbound's.

**The bell** (§X.2) is not a key: there's nothing to pass. The header shows it by itself, with the line before it, in admin sessions (only they get alerts). It asks `NBAlerts` (mounted by ⌂) whether this session gets alerts. The bell itself (line, button, badge), its look and its panel, with the list and Alert settings, all live in `app.alerts`: the header only calls `NBAlerts.mountBell(box)` at the end of its right side. A bar that isn't `app:header` does the same: Peers calls `NBAlerts.mountBell(plate, {under: plate})` so the panel opens under its plate, right edges lined up (§X.6).

**You** (§X.2, §X.17) is not a key either. Every signed-in person gets it at the far right, after the bell: a 28 px avatar with the first letter of their name, named "You: <name>". `app.ui` draws it (`ui.you.mount(box)`, below); the header calls that at the end of its right side, after the bell. With no bell (someone who isn't an admin) it brings its own line. Nobody signed in: no You, and no line.

**The alerts banner** (§X.12) is drawn by `app.alerts` too: "Get alerts for calls and messages?" with **Not now** and **Turn on**, right under the header, the first time a browser can be asked. It pushes the page down and covers nothing. Apps draw no ask of their own: a page with `app:header` gets the banner. A page that isn't on `app:header` yet still gets the older floating card.

The header sends these events on its element (they bubble): `nb-header-tab` `{id}`, `nb-header-step` `{index}`, `nb-header-title`, `nb-header-action`, `nb-header-search` `{value}`, `nb-header-settings`, `nb-header-details` `{on}` (whenever the setting changes, here or in another tab), `nb-header-alerts` `{open}` (the bell's panel opened or closed).

Its element's `api` has `setTitle(text)`, `setActive(id)`, `setPath(steps)`, `setDetails(on)`, `focusSearch()` and `openAlerts(page)`. `page` is `"list"` or `"settings"`: Applications' "Alert settings are under the bell" line uses `openAlerts("settings")`.

Under 1024 px the search box becomes an icon; under 760 px the tabs move to their own row, the action keeps only its icon, and Show details moves into the You menu (it stays in the header, as its switch, only when nobody is signed in). ⌂, `?`, ⚙, the bell and You never move. Keyboard focus is a 2 px amber ring; a mouse click shows none (§X.10).

**The phone breakpoint** is set once, in `app.ui` (§X.15). `document.body.ui.phone` is a `MediaQueryList` that matches under 760 px, and `document.body.ui.PHONE` is 760. Read them there instead of writing a number. Controls load in any order: if `app.ui` isn't there yet, wait for `nb-ui-ready` on `document`. Stylesheets write `@media (max-width: 759px)`, because a media query can't read a CSS variable.

**Show details and the ⓘ** (§X.13) live in `app.ui`, so an app writes only the words and the details.

- **The setting:** one for all of Newbound, kept per browser in `localStorage` as `nb-showdetails` (`1` on; off by default). `app.ui` applies it on every page as `body.nb-details`, so a page without the header switch still follows it. `document.body.ui.details` has `on()`, `set(on)` and `count()` (ⓘ buttons on screen). `document` gets `nb-details` `{on}` when it changes, in this tab or another, and `nb-info-change` `{count}` when ⓘ buttons come or go. The old per-app keys (`nb-details:<app>`) meant "help inline" and are dropped on load, not carried over.
- **The ⓘ:** `document.body.ui.info({name, text, more, details})` returns the button's HTML (`ui.infoButton(...)` the element). `text` is 1–3 plain lines, a string or an array of lines; `more` is the docs page with the rest ("How it works"); `details` is `[{title, value}]`, each shown in 12 px mono with its own Copy. Or write the button by hand, for code that runs before `app.ui`:

```html
<button type="button" class="nb-info" aria-label="About Sound"
  data-info='{"text":"Browsers keep a page silent until you click it once.","details":[{"title":"Setting key","value":"nb.alerts.sound"}]}'></button>
```

  The name defaults to the `aria-label` without "About ". The button shows only with Show details on, 6 px after what it explains, and takes no line height, so nothing moves when it appears. One listener on the document opens its popover, so buttons drawn later work too.
- **The popover:** under the ⓘ (above it when there's no room), 344 px; on phones a full-width sheet from the bottom with `--scrim` and ✕. Escape or a click outside closes it, and Escape puts focus back on the ⓘ. Escape closes only the popover, not a panel or dialog it sits in (the bell's panel, a card). Copy uses the clipboard, or the older copy command on plain http.
- **What goes where:** rules, warnings, fix-it steps and what a change does stay on screen; help and technical details (setting keys, IDs, addresses, paths) go in an ⓘ. The Peers "This device" card is the one exception: no ⓘ, the switch adds its titles (§X.6).

## You, themes, addresses and the kit version

All on `document.body.ui` (`app.ui`).

- **`ui.you`**, the You button and menu (§X.17). `ui.you.mount(box, cb)` adds the line and the button at the end of `box` and calls `cb(button)`, or `cb(null)` when nobody is signed in; a second call moves them back to the end (after a bell drawn later). `ui.you.open()` and `ui.you.close()`. The menu: your name with ADMIN or USER, the theme list (a radio group, arrow keys move and pick), "Applies at once, only for you, on every device you sign in on.", the Show details switch on phones, and **Sign out**. It's a popover under the button, 344 px, or a sheet from the bottom on phones; Escape or a click outside closes it, and opening it closes the bell's panel. A page that isn't on `app:header` mounts it into its own title bar: Applications does, after ⚙.
- **Sign out** calls `app.app.logout`: this session becomes an anonymous one under a new id, the old id stops working at once, and the page clears this browser's "keep me signed in" cookie and goes to the sign-in page. The person stays signed in on their other devices.
- **`ui.theme`**: `current()` gives the theme's id, `list()` gives `[{id, name, builtIn}]` (Graphite and Half-Light, plus the current one when it isn't built in), and `set(id, cb)` applies it at once, saves it in the person's own record (`app.app.set_theme`, the runtime record `theme_<username>`) and tells other tabs. `document` gets `nb-theme` `{id}` when it changes. A page on the kit carries one theme line in `<head>` and one `<noscript>` line (Applications' `index.html` has both); copy them when an app moves onto the kit.
- **Addresses after `#`** (§X.15): `ui.route(handler)` calls `handler` with the address as an object, now and whenever it changes (`#tab=runs&q=backup` gives `{tab: 'runs', q: 'backup'}`, `#settings` gives `{settings: true}`), and returns a function that stops it. Write the address with `location.hash` as the person moves around, so back and forward work. `ui.go('peerchat#chat=marc')` or `ui.go('automations', {q: 'daily backup'})` opens another app at an address; `ui.go('#tab=vault')` stays in this one.
- **`ui.version`** is `1`. An app on the kit can be published to a device whose Newbound is older, whose `app.ui` lacks these. The app checks once, first thing in its `uiReady`, and says so instead of breaking:

```js
me.uiReady = function(ui) {
  if (!(ui.version >= 1)) { ME.textContent = 'This app needs a newer Newbound on this device. Update Newbound in Peers.'; return; }
  // …the app
};
```

  Publishing doesn't change for this: the check travels in the app's own page. The kit-move suite's `kit-app-on-old-peer` task proves it.

## Snackbar, prompt and confirm

The three small pieces `app.ui` draws for a page, all on `document.body.ui`.

| Call | Shows | Takes HTML | Plain text |
|---|---|---|---|
| `ui.snackbarMsg(msg)`, `ui.snackbar({message, kind, actionText, actionHandler, timeout, width})` | A short message at the bottom of the page | `msg`, `message` | `actionText` |
| `ui.prompt({title, text, subtext, ok, value, validate, error, cb})` | A dialog with one text field; `cb(value)` | `title`, `text`, `subtext`, `ok` | `value`, `error` |
| `ui.confirm({title, text, ok, cancel, cb})` | A dialog with two buttons; `cb(true)` or `cb(false)` | `title`, `text`, `ok`, `cancel` | |

**They take HTML. Escape anything a user or a peer wrote.** The HTML is there so a caller can format its own words (`<b>`, a link). A name, a message or a file name that came from a person or another device is not the caller's own words: pass it through `ui.escHTML(text)` first.

```js
ui.snackbarMsg('Hello, ' + ui.escHTML(name));
ui.confirm({ title: 'Remove device', text: 'Remove <b>' + ui.escHTML(peer.name) + '</b>?', cb: done });
```

The plain-text fields need no escaping: pass `value` and `error` as they are.
