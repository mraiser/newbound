# The UI kit

How an app page gets Newbound's look: two stylesheets and one header. The rules behind them are in [`design/DESIGN.md`](design/DESIGN.md) Part X.

## TL;DR

| Piece | What it is | How a page uses it |
|---|---|---|
| `app:tokens` | Every colour, font, radius, size, gap and shadow, as CSS custom properties | `<div class='data-control' data-control='app:tokens' hidden></div>` |
| `app:ui` | The kit's base: the parts' shape and all that every look shares, and the older class names (`.textinput`, `.card`, `.coloredbutton` …) drawn with the same values. It brings the look's own sheet too (below, "The base and the two looks") | `<div class='data-control' data-control='app:ui:{}'></div>` |
| `app:header` | The one header every app shares (§X.2) | see below |

## The tokens contract (v1)

- The custom-property **names** in `app.tokens` are stable: apps and bricks may rely on them. Values may be tuned. Names are only ever added.
- `app.ui` keeps its own copy of every token, value for value, so a page that loads only `app:ui` gets them too. When a token is added to `app.tokens`, add it to `app.ui` in the same change. `tests/tokens.rs` fails if the two differ, or if `app.tokens` differs from a value the design guide writes down. The Design System page and the design team's mockup kit read their values from `app.tokens` too.
- Write `var(--accent)`, never `var(--accent, #f0a63c)`: no backup values (§X.15). A piece that shows on other apps' pages (alerts, the secure-address card) loads `app:tokens` itself if a page has none.
- The `[hidden]` rule, the reduced-motion block and the `.lbl` role are part of the contract. `app.ui` has the `[hidden]` rule too (since `ui.version` 5), so a page that loads only `app:ui` keeps it: `hidden` always wins over the kit's own `display` rules.
- The design check (`tools/design_check.py`, also run on app repos with `--root`) knows every name `app.tokens` sets, so an app repo may write `var(--header-height)`, `var(--space-8)` or `var(--radius-control)` like core does.

| Group | Tokens |
|---|---|
| Graphite | `--ground` `--panel` `--panel-2` `--panel-3` `--line` `--line-soft` `--text` `--text-dim` `--text-faint` |
| Paper | `--paper` `--paper-edge` `--ink` `--ink-dim` |
| Interaction | `--accent` `--accent-dim` `--accent-tint` `--on-accent` |
| State | `--good` `--danger` `--danger-text` `--danger-tint` |
| Glass | `--glass` `--glass-edge` |
| Backdrop | `--scrim`, behind a phone sheet (§X.12) |
| Room | `--room`, the app's own color, for a theme (below) |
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
  "help": true,
  "tabs": [{"id": "all", "label": "All"}, {"id": "runs", "label": "Runs"}],
  "active": "all",
  "action": {"label": "New automation", "icon": "<svg …>"},
  "settings": true
}'></div>
```

Pass only what the app has. Everything is optional except `title`.

| Key | Shows |
|---|---|
| `title` | The app's name, as the page's `h1` |
| `titleHref` | Makes the title a link (Dev: the title opens Libraries) |
| `tabs`, `active` | ▸ and the tabs; a tab with `href` is a link |
| `path` | An opened item in place of the tabs: `[{"label": "Daily backup"}]`; earlier steps may have `href` |
| `action` | The one page action (main button). `icon` is SVG markup or an image URL. It can change after the page loads (`setAction`, below) |
| `settings` | `true` when the app has settings of its own: ⚙ then sends `nb-header-settings`, and the app's drawer ends with `ui.thisApp` (below). ⚙ shows in every app either way (v1.17, `ui.version` 7): without `settings` the kit opens "<App> settings" itself, a drawer with only This app. ⚙ is the kit's `settings.svg` icon at 18 px like search's (never a font glyph, which each OS draws its own way) |
| `help` | `?`: `true` opens the kit's help panel with the app's own guide (below). A URL is still a plain link, for an app with no guide in its library yet |

**Show details** (§X.13) is not a key either: every header has the switch. It shows and changes the one Newbound-wide setting (below). While the page has no ⓘ on screen, it is dimmed, with "Nothing to explain on this page" as its tooltip and description. It still works there, since the setting is Newbound's.

**The bell** (§X.2) is not a key: there's nothing to pass. The header shows it by itself, with the line before it, in admin sessions (only they get alerts). It asks `NBAlerts` (mounted by ⌂) whether this session gets alerts. The bell itself (line, button, badge), its look and its panel, with the list and Alert settings, all live in `app.alerts`: the header only calls `NBAlerts.mountBell(box)` at the end of its right side. A bar that isn't `app:header` does the same: `NBAlerts.mountBell(box, {under: box})` opens the panel under that box, right edges lined up. Peers has no bar of its own: it puts `app:header` on two see-through plates over its scene (§X.6), so its right side is the same parts as every app's.

**You** (§X.2, §X.17) is not a key either. Every signed-in person gets it at the far right, after the bell: a 28 px avatar with the first letter of their name, named "You: <name>". `app.ui` draws it (`ui.you.mount(box)`, below); the header calls that at the end of its right side, after the bell. With no bell (someone who isn't an admin) it brings its own line. Nobody signed in: no You, and no line.

**The page action never looks disabled** (§X.10, v1.15). An app changes it as you move around with `setAction({label, icon})` (`setAction(null)` hides it). When it needs input that's missing, pressing it marks each blank field (`ui.fieldError`, §X.11) and puts the keyboard on the first one; it never dims. While it works, `setBusy('Saving…')` shows those words and the loading ring in its icon's place (only the ring when the header is compact or on a phone, with "Saving…" as its name), `aria-busy="true"`, and a press does nothing; `setBusy(false)` puts it back. The words go `--text-dim` with a `--line` edge, and nothing moves (§X.14).

```js
var hdr = document.querySelector('.nb-hdr').parentElement.api;
hdr.setAction({ label: 'Save', icon: '../app/asset/app/icons/ui/dark/save.svg' });
document.addEventListener('nb-header-action', function() {     // it bubbles
  var blank = fields.filter(function(f) { return !f.input.value.trim(); });
  if (blank.length) { blank.forEach(function(f, i) { ui.fieldError(f.input, 'Fill this in.', { focus: i === 0 }); }); return; }
  hdr.setBusy('Saving…');
  save(function() { hdr.setBusy(false); ui.toast('Saved.'); });
});
```

**The spot under the header** (§X.12, v1.15). Every page on `app:header` has one place for banners right under it (under its phone tab row and the connection bar): `ui.topBanner({text, title, dot, actions, dismiss, onDismiss})` puts one there, from the app itself or from another app's script on the same page (Calls' "Missed video call from eyevea · 11:40", Call back, ✕). Only one shows at a time, the newest; when it's dismissed or closed, the one it replaced comes back. Empty, it takes no room. It returns `{el, set(text, dot), actions(list), close()}`; `title` is the first words in 500, `dismiss` adds a ✕ ("Dismiss"). `ui.slot.add(el)` puts any element there (`app.alerts` does); a page with its own title bar mounts the spot with `ui.slot.mount(after)`, as it does the connection bar (the system pages' slim bar does; `document` gets `nb-slot` when a spot is mounted).

**The alerts banner** (§X.12) is drawn by `app.alerts` too: "Get alerts for calls and messages?" with **Not now** and **Turn on**, in the spot under the header, the first time a browser can be asked. It pushes the page down and covers nothing; a newer banner (a missed call) takes its place until it's dismissed. Apps draw no ask of their own: a page with `app:header` gets the banner. A page that isn't on `app:header` yet still gets the older floating card.

**Nothing jumps while the page loads** (v1.15). `app.ui` calls the app's `uiReady` only once the header is in and the alerts ask under it is decided (3 s at most; a page without `app:header` starts at once). So a page that draws in `uiReady` draws under the finished header, and a click aimed at it can't land in the header. The header sends `nb-header-ready` on `document` when it's in; `NBAlerts.settled(cb)` calls `cb` once the ask is decided.

The header sends these events on its element (they bubble): `nb-header-tab` `{id}`, `nb-header-step` `{index}`, `nb-header-title`, `nb-header-action` (not while it's busy), `nb-header-settings`, `nb-header-details` `{on}` (whenever the setting changes, here or in another tab), `nb-header-alerts` `{open}` (the bell's panel opened or closed). It sends `nb-header-ready` on `document` once it's in.

Its element's `api` has `setTitle(text)`, `setActive(id)`, `setPath(steps)`, `setDetails(on)`, `focusSearch()` (opens Newbound search), `openAlerts(page)`, `setAction(action)` and `setBusy(words)`. `page` is `"list"` or `"settings"`: Applications' "Alert settings are under the bell" line uses `openAlerts("settings")`.

**Newbound search** (§X.18) is not a key either: the header draws its box before Show details, "Search Newbound" with Ctrl K (⌘K on a Mac). An app's own search is on its page (`ui.pagefind`, below), not in the header; the old `search` key is ignored. **The connection bar** (§X.19) is drawn under the header, and under its phone tab row: nothing to pass.

When the full header doesn't fit, so the title would shorten, the header goes compact (v1.14): Newbound search becomes its icon, Show details keeps only its switch and the page action only its icon, so the title keeps its room; both keep their names as a tooltip and for screen readers. Each header decides from its own title, tabs and action, not from a fixed width (`ui.fit`; a title squeezed to 0 px counts as cut), so a short header stays full in a narrow window and a wide one goes compact sooner; it goes back to full as soon as that fits again. On phones it is always compact. When even the compact header would cut the title (Automations' four tabs, 760 to about 840 px; v1.15, Alex's pick A), the tabs move to their own row as on phones, with the page action at its end as its icon, and the header stays compact; also by fit: they come back as soon as the compact header fits with them. Under 760 px the tabs move to their own row, with the page action at that row's right end (when they don't all fit, the tabs' sides go from 12 to 8 px: Automations' four tabs and its action at 390 px), and Show details moves into the You menu (it stays in the header, as its switch, only when nobody is signed in), as do an app's own header buttons (`nb-hdr-tool`: Development's Git, Deploy and Session), listed first under the app's name. On phones, with a path (`setPath`), only its last step shows, whole where it fits, "…" when even that doesn't: `⌂ My share`, not `Fi… ▸ My s…` (v1.16). The title and ▸ go; the title stays the page's `h1` for screen readers, out of the tab order (the header gets `nb-hdr-last`). ⌂ makes way for ‹ (`.nb-hdr-back`), named "Back to <the step before, or the title>": it sends `nb-header-step` with the step before, or `nb-header-title` (or follows its `href`/`titleHref`), the same as tapping that step in a wide window, so an app's back works with nothing new to write. ⌂, `?`, ⚙, the bell and You never move. Keyboard focus is a 2 px amber ring; a mouse click shows none (§X.10).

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
- **`ui.theme`**: `current()` gives the theme's id, `list()` gives `[{id, name, builtIn}]` (Graphite and Half-Light, plus the current one when it isn't built in), and `set(id, cb)` applies it at once, saves it in the person's own record (`app.app.set_theme`, the runtime record `theme_<username>`) and tells other tabs. `document` gets `nb-theme` `{id}` when it changes. A page on the kit carries one theme line in `<head>` and one `<noscript>` line (Applications' `index.html` has both); copy them when an app moves onto the kit. The theme line also sets the app's room color (below) before the page draws, in any theme but Graphite.
- **What a theme may change**, and what the built-in Half-Light changes, is in [themes.md](themes.md). `tests/tokens.rs` holds every built-in theme to those rules.
- **Addresses after `#`** (§X.15): `ui.route(handler)` calls `handler` with the address as an object, now and whenever it changes (`#tab=runs&q=backup` gives `{tab: 'runs', q: 'backup'}`, `#settings` gives `{settings: true}`), and returns a function that stops it. Write the address with `location.hash` as the person moves around, so back and forward work. `ui.go('peerchat#chat=marc')` or `ui.go('automations', {q: 'daily backup'})` opens another app at an address; `ui.go('#tab=vault')` stays in this one.
- **`ui.version`** is `16`: `1` brought the pieces above, `2` the parts (next section), `3` the page frame's regions, the room color and the keyboard and touch pass (below), `4` fields, checkbox rows, switches, side lists, popovers and drawers, counts (below), `5` the kit gaps: the page action that changes after load (`setAction`, `setBusy`), a cell's second line and a row's icon, the spot under the header (`ui.topBanner`, `ui.slot`), `ui.when`'s year, one floating piece at a time, the `[hidden]` rule in `app.ui` and `uiReady` once the header is in, `6` help: `ui.help`, `ui.md` and the drawer's `beside` (next section), `7` ⚙ in every app: `ui.thisApp` and the app record helpers it shares with Applications' Details drawer (below); `8` to `12`: what's on screen (`ui.context`), header add-ons, themes of your own, a theme's script, Applications home and failures you've seen (their own sections), `13` choices (`.nb-choices`) and an app's whole page (`.nb-page`), `14` the page's app for a theme (`data-nb-app`, `--nb-app-glyph`), `15` Made by others: `ui.madeByOthers` and the `notices` command an app answers, `16` the kit's base shared by both looks, with Graphite as the flat look (`app.graphite`, `nb-flat-css`), all below. An app on the kit can be published to a device whose Newbound is older, whose `app.ui` lacks these. The app checks the version it needs, first thing in its `uiReady`, and says so instead of breaking.

**"This app needs a newer Newbound"** can't be a kit part: an older Newbound has no kit, or a kit without the part. Each app carries the same few lines (Calls' are the model, newbound-calls 5c476e5). Keep the page's own control; hide its page; show a `role="alert"` block with the app's heading, "This app needs a newer Newbound on this device. Update Newbound in Peers." and the links **Open Peers** and **All apps**; and do the same after 8 s if `uiReady` never comes (an `app.ui` older than `uiReady`). The page's own `[hidden]` rule keeps it hidden on any `app.ui`:

```css
.myapp[hidden], .myapp [hidden] { display: none !important; }
.myapp-old { min-height: 100vh; padding: 24px; box-sizing: border-box; background: var(--ground); color: var(--text); font-family: var(--sans); }
.myapp-old h1 { margin: 0 0 8px; font-size: 20px; font-weight: 500; }
.myapp-old p { margin: 0 0 8px; max-width: 860px; font-size: 14px; line-height: 1.5; color: var(--text-dim); }
.myapp-old a { color: var(--accent); }
```

```js
var UI = null;
function tooOld() {
  if (ME.querySelector('.myapp-old')) return;
  ME.querySelector('.myapp').hidden = true;
  var d = document.createElement('div');
  d.className = 'myapp-old';
  d.setAttribute('role', 'alert');
  d.innerHTML = '<h1>My app</h1><p>This app needs a newer Newbound on this device. Update Newbound in Peers.</p>'
    + '<p><a href="../peer/index.html">Open Peers</a> · <a href="../app/index.html">All apps</a></p>';
  ME.appendChild(d);
}
// an app.ui so old it never calls uiReady: say so after 8 s, never an empty page
me.ready = function() { setTimeout(function() { if (!UI) tooOld(); }, 8000); };
me.uiReady = function(ui) {
  UI = ui;
  if (!(ui.version >= 5)) { tooOld(); return; }     // the version the app needs
  var old = ME.querySelector('.myapp-old'); if (old) old.remove();
  // …the app
};
```

  Publishing doesn't change for this: the check travels in the app's own page. The kit-move suite's `kit-app-on-old-peer` task proves it for a kit app; an app repo adds the `old-newbound` and `no-ui-ready` tasks (Calls' `kitmove/calls.mjs`) and tests on a core from before the kit (bc0ee1ad).

## The parts

All on `document.body.ui` (`app.ui`), from the parts PR (`ui.version` 2). Apps write words, the kit draws: each takes plain text (never HTML) and builds its own markup, so a theme restyles every app at once.

| Call | What it draws | Guide |
|---|---|---|
| `ui.state(el, {kind, text, help, action, details, peer, app, retry})` | How a part of the page is doing, in place of its content: one line, one help line, one button, on the content's left edge. `kind`: `loading`, `slow`, `empty`, `nomatch`, `error`, `peer`, `noaccess`. `action` is `{label, onClick}`; slow and error default to Try again (`retry`, or a reload), nomatch to Clear search (the page's own search). `details` (`[{title, value}]`, an error's command, answer and time) goes in an ⓘ with Copy. `peer` names the device that didn't answer. `ui.state(el, null)` takes it away | §X.19 |
| `ui.loading(el, text, {retry, slow})` | Nothing for 0.4 s, then the loading state, then "Still loading" with Try again at 10 s. Returns `{done()}` | §X.19 |
| `ui.toast(text, {action, onAction})` | A confirmation at the bottom, 4 s (6 s with its one quiet button), paused while pointed at; one at a time; read out politely. Not for errors, decisions or background news | §X.21 |
| `ui.banner(el, {text, title, dot, actions, dismiss, onDismiss})` | A banner at the top of `el`, under the header, pushing the content down. `title`: its first words in 500; `dot`: a status dot; `dismiss`: a ✕ at its end. Returns `{el, set(text, dot), actions(list), close()}` | §X.12 |
| `ui.topBanner({…ui.banner's options})` | A banner in the spot under the header (above): one at a time, the newest; the one it replaced comes back when it closes. Returns the same as `ui.banner` | §X.12 |
| `ui.slot.add(el)`, `ui.slot.mount(after)` | Any element in that spot (`app.alerts`' ask), `{el, close()}`; the spot under a title bar that isn't `app:header` | §X.12 |
| `ui.table(el, {columns, rows, sort, select, actions, open, empty, name, icon})` | A table: 32 px header, 40 px rows, sortable headers (the order kept per browser under `name`), a ⋯ menu per row, checkboxes with a bar only when `select` has actions, Show more past 200 rows, a list on phones. Columns: `{id, label, num, sort, width, text(row), value(row), pill(row) → {dot, text}, date, mono, details, sub}`. `sub` is a second line under the cell's words, 12 px `--text-dim` (`{text(row), label, mono, sort}` or `function(row)`): Security's ID under the name, in mono. Rows grow to 56 px only when a column has one; with `label` and `sort` the header gets a second sort button ("Name · ID"), and the phone list's Sorted by menu has it too. On phones the second line comes first in the row's line under the title. `icon(row)` gives a kit icon's name (`'folder'`, `'file'`) or an image's address, 16 px, 12 px before the first column's words, also in the phone list: only when rows are different kinds (Files' folders and files), never the same icon on every row. Returns `{setRows(rows), state(o), selected(), draw()}` | §X.22 |
| `ui.pagefind(el, {placeholder, onInput, value})` | The app's own search: on top of the side list, or 240 px right of the page heading (in a `.nb-pagetop` row). `/` goes there; Escape empties it. Returns `{input, value(), set(v, fire), clear(fire), focus()}` | §X.4, §X.5 |
| `ui.confirmDelete(button, {name, onDelete, label})` | Swaps the danger button for "Type “name” to delete it.", a field, Delete and Cancel. `onDelete(done)`: call `done()` or `done(message)`. In a drawer or popover, that panel's footer (Cancel, Save) hides while the confirm is open, so there is one Cancel; it comes back however the confirm goes, the page's own removal included (v1.16, CSS `:has`) | §X.12 |
| `ui.find.open(words)`, `ui.find.provide(fn)` | Newbound search, the launcher. `provide` adds a group for this page (Development's jump) | §X.18 |
| `ui.fit(el, {row, watch, measure})` | Compact or full for a title bar that isn't `app:header` (§X.2 v1.14): `el` gets `nb-compact` (and `nb-fit` {compact}) when the full bar doesn't fit, so the title would shorten, and loses it as soon as it fits. `watch`: what must not be cut (the row's h1 if not given); `measure()`: how many px short, for a bar whose right side isn't in its row; `force()`: compact while it returns true (`app:header` while its tabs have their own row). Returns `{check(fresh)}` | §X.2 |
| `ui.connbar.mount(after)`, `ui.connbar.restarting()` | The connection bar under a title bar that isn't `app:header`; the restart words after Restart now. Back online, it sends `nb-refresh` on `document` | §X.19 |
| `ui.noAccess(app)` | The whole page becomes No access, with its own slim header | §X.19 |
| `ui.when(time)` | A time as words: "Dec 27, 10:02"; in another year it keeps the year, "Jun 3, 2024, 09:05" | §X.22 |

Markup classes the parts use, and an app may write too: `nb-btn` + `main`, `secondary`, `quiet`, `danger`; `nb-ib`; `nb-dot` + `ok`, `run`, `bad`, `off`, `wait`; `nb-pill`; `nb-count` (+ `red`); `nb-check` (a native checkbox); `nb-mlabel` (a small UPPERCASE mono label); `nb-ph` (a page heading: `<div class="nb-ph"><h2>…</h2><p>…</p></div>`); `nb-pagetop` (the heading with the page's search at its right); `nb-gallery` (a grid, each column at least 300 px, one on phones) of `nb-gallery-card`s (a `<button>` the app fills with its own name and lines: Graphite draws a panel with a line, Half-Light only the words, on the card's left edge, with glass in the room's color when you point or reach it with the keyboard, and on touch screens always; Development's library cards, in its 1056 px column. An app's own card rules come after the kit's, so in Graphite they win: Development keeps its own centered cards there; Half-Light's draw over them); `nb-hdr-tool` (an app's own button in the header's right side, Development's Git, Deploy and Session: on phones, with You there, the header hides it and the You menu lists it first, under the app's name, as a row that presses it and shows its `aria-pressed`). A state brings 24 px above itself; leave the §X.5 20 px after a page heading for other content.

**No access** (APP-4): a page on the kit names who may use it in its body's data-control, `"needs": ["admin"]` (Applications' `index.html` does; it replaces `require_groups`, which sent everyone to the sign-in page). `app.ui` checks it once on load: nobody signed in goes to the sign-in page; someone signed in without one of the groups gets the No access page, with its own slim header. It's how the page looks to people: the server still checks every command. `app.ui`, `app:home`, `app:header` and `app:tokens` are readable by everyone, so each page draws its full header for whoever it lets in. A part that's structural to a page is readable by anyone the page lets in, and so are the theme controls.

**Newbound search** reads `app.apps` (every app, whether it's on, its commands and their groups) and, for admins, `peer.peers` and what each connected peer offers. Each app's library can ship a `kit` key in its `meta.json`, which `app.apps` passes on:

```json
"kit": {
  "v": 1,
  "room": "#d96ba0",
  "pages": [{"id": "runs", "label": "Runs"}],
  "settings": true,
  "pagefind": "Search automations",
  "actions": [{"label": "New automation", "at": "#new", "cmd": "automations.automations.save", "words": "create add"}]
}
```

`room` is the app's room color, only when it isn't its icon's (above). `pages` become Jump to rows (`#tab=<id>`), `settings` an "<App> settings" row (`#settings`), `pagefind` a "Search <App> for …" row (`#q=…`), and each action a Things to do row, shown only to people who may run its command. Search never runs a command: it opens the address.

**System pages** (§X.20): `html/404.html` and `html/500.html` mount `app.system` on their body; it draws a slim header and the state's shape in the 860 px column (`.nb-syscol`, with `.nb-sys-error` on the error page's, so a theme can draw them as states: Half-Light's door). The 404 page also covers an app's address when the app is turned off (Turn on for admins) or is offered by a peer (Install for admins). These pages never repeat the address or anything from the request: an app's name shows only when this device's app list, or a peer's, gives it. The server's error page shows a short reference; what went wrong goes to its log under the same reference.

## Help

From `ui.version` 6. The look is §X.13 (`?` opens the app's docs page, shipped with its code, offline). One panel for all of Newbound: `?` in the header opens the app's own guide on the right, beside the page, at the part about what's on screen.

- **Turn it on:** `"help": true` in the header (an app on the kit with a guide). `#help` and `#help=<section>` are its addresses (§X.15): they open it, it writes them, and Newbound search can link to a section. The `?` key opens and closes it when nothing is being typed. `/` stays the page's own search or Newbound search (§X.18).
- **The content:** the app's library carries `_ASSETS/help/guide.md` and `_ASSETS/help/how-it-works.md`, copies of `docs/apps/<app>/` (core apps) or the app repo's `docs/`. The panel reads them with `app.asset` from the library of the app's page (`ctldb` in `app.apps`), so it works offline and matches the version on the device. `tests/help_docs.rs` keeps the core copies equal to the docs; copy a changed guide with `dev.code.write_asset`.
- **Where it opens:** the section the app names with `ui.help.here(section)` (a heading's words, or its id, the words in lower case with dashes), for the tab, item or error on screen; without one, the first step of "How to use it". "Back to this page" comes back to it.
- **What it shows:** the search (every active app's guide on this device, this app first, five hits per app), Guide and How it works (when the library has it), Contents, the section, Related (the section's links to other sections and other apps' guides), and a footer saying it's on this device. Feature IDs (`APPS-01`) show only with Show details. A step whose **bold words** name a button, link, tab or switch on the page gets **Show me**: a ring and a tip on that control (on a phone the sheet steps aside, with "Back to help"). Nothing to add to the guide for it.
- **Pictures and videos:** a line that is only `![words](videos/read-a-run.mp4)` (or `.webm`, or a picture: `.png`, `.jpg`, `.webp`, `.svg`) shows it in the section. The file sits beside the guide, in `_ASSETS/help/` (`help/videos/read-a-run.mp4`), so it plays offline, served with byte ranges for seeking. A video's captions are the `.vtt` of the same name: shown by default, and its **Transcript**, where each line plays the video from there. Its length shows beside its words. A video goes with the panel when the panel closes. Use MP4 (H.264) for every browser. Videos make the library bigger on every update, so keep them short; fetching them from the publishing device instead is the plan for later.
- **No guide yet:** the panel shows the app's own description from `app.apps` and says its guide isn't in this version. Nothing pretends to be more.

| Call | What it does |
|---|---|
| `ui.help.open(section)`, `ui.help.close()`, `ui.help.toggle()`, `ui.help.isOpen()` | Opens it (at `section`, or at the page's own part), closes it, both, asks |
| `ui.help.here(section)` | The section for what's on screen now. Call it as the person moves around; an open panel follows while they haven't gone elsewhere in it |
| `ui.help.mount({btn, onOpen})` | The header's `?` calls it (its `aria-expanded` follows the panel). A page with its own `?` (Peers' plates) calls it too; `onOpen` runs before the panel opens, however it opens, to close a panel of the page's own that isn't a kit piece (Peers' peer panel) |
| `ui.md(text, {link, media})` | The Markdown the guides use (headings, paragraphs, lists two deep, tables, code, bold, italic, links, a picture or video on a line of its own) as DOM, built from text nodes, never HTML from the text. `link(url, words)` may return the element for a link, or nothing for plain words; `media(url, words)` the same for a picture or video |

The class names: `nb-helppanel` (the drawer), `nb-help-top`, `nb-help-find`, `nb-help-tabs`, `nb-help-tab`, `nb-help-where`, `nb-help-toc`, `nb-help-tocrow`, `nb-help-sec`, `nb-help-tw` (a table), `nb-help-fid` (a feature ID), `nb-help-pic` (a picture), `nb-help-video` (a video with its `figcaption` and `nb-help-trn` transcript), `nb-help-show` (Show me), `nb-help-ring`, `nb-help-tip`, `nb-help-bar`, `nb-help-rel`, `nb-help-relrow`, `nb-help-hit`, `nb-help-none`, `nb-help-foot`; `html.nb-beside` while a `beside` drawer is open.

## Fields, switches, side lists, popovers and drawers

From `ui.version` 4 (kit-parts-2). The look is §X.4, §X.11, §X.12 and §X.14, and the Design System page's Field, Checkbox, Switch, SideList, Popover, Drawer and Badge cards.

| Call | What it draws | Guide |
|---|---|---|
| `ui.field({label, type, value, placeholder, help, info, options, rows, name, autocomplete, required, disabled})` | A field: its label above in 13 px `--text-dim`, 4 px, the 32 px field, 4 px, its rule (`help`, always shown, linked with `aria-describedby`). `type`: `text` (the default), `password`, `number`, `email`, `select` (with `options`, `[{value, label}]` or strings) or `textarea`. `info` is what its ⓘ says (`ui.info`'s `{text, more, details}`), after the label, shown with Show details. Returns the `.nb-field`; `.input` is the control. An error: `ui.fieldError(f.input, msg)` (red edge, the message under the rule, linked), `ui.clearFieldError(f.input)`. `disabled`: the label and the field at 45%, like buttons, checkboxes and switches; the rule under it, the reason it can't change, stays readable. A one-line text area is a field's 32 px: its 1 px edges, 5 + 20 + 5 | §X.11 |
| `ui.check({label, checked, help, name, value, disabled})` | A checkbox with its words: one `<label>` around the native box, 32 px, the box on the first line, 8 px, the words, which wrap under their own first word. `help` goes under it, 24 px in, linked. Returns the label (with `help`: both in a `.nb-check-w`); `.input` is the box. A group: `<fieldset class="nb-checks"><legend>…</legend>` and the rows. A box you must check to go on: `aria-invalid="true"` on it and `nb-err` on its help line | §X.11 |
| `ui.sw({label, on, row, name, disabled, reason, onChange})` | A switch: it acts at once, no Save. On its own: the switch, 8 px, its words (`label`), which never change; the track sits on the content's edge, under the heading, a field and its own reason line (the button's 6 px side and its hover fill reach past it, as a quiet button's do). On: `--accent-dim` track, the dark `--on-accent` knob (4.6:1), the same as the header's Show details and the You menu's switch (§X.11: one look for every switch). `row: true`: a 40 px settings row, the words first and the switch's track ending on the row's right edge. No words (a table cell): `name` is its `aria-label`. `disabled` with `reason`: the reason under it, linked. `onChange(on, fail)` runs on each flip; `fail(message)` flips it back and says why under it in red. Returns the button or the row; `.sw` is the button, `.swSet(on)` sets it without `onChange`, `.swOn()` reads it | §X.11 |
| `ui.side(el, {label, find, sections, selected, onSelect, actions})` | A side list: 280 px, `--panel`, a line on its right; the app's own search on top (`find`: `ui.pagefind`'s options; `.find` is it); `sections: [{label, rows: [{id, title, meta, time, dot}]}]` under small UPPERCASE labels; 40 px rows, one 16 px left line, the picked row `--panel-2` with a 2 px amber bar. `onSelect(row)` on a click, Enter or Space. `actions(row)` gives each row a ⋯ menu (`[{label, danger, onClick}]`); the ⋯ takes the time's place when you point at the row or the keyboard is in it; on a touch screen, where nothing brings the time back, both show, the time and then ⋯. On phones the list takes the whole width (it's the app's first page). Returns `{el, find, list, set(sections), select(id)}` | §X.4 |
| `ui.pop(button, {title, body, foot, onClose})` | A popover under the button (above it when there's no room), 344 px like the ⓘ popover and the You menu: the title and ✕, the body (an element, or text), the footer (`foot: [{label, kind, onClick(close)}]`, right-aligned in the order given: Cancel, then the main one; one with no `onClick` just closes). Settings that apply at once have no footer; then a click outside closes it too. The same button again closes it. Returns `{el, body, close()}` | §X.12 |
| `ui.drawer({title, body, foot, from, beside, onClose})` | A 420 px drawer on the right, full height below the header, non-modal (the page beside it still works). Same parts as a popover. `from` is where focus goes back to (what had it when it opened, if not given). `beside: true` (`ui.version` 6): the page frame's regions (the frame itself draws no box), the spot under the header and the connection bar get narrower while it's open, so nothing on the page is under it (the help panel uses it). While it's open, `html` has the class `nb-beside` and `--beside-edge`, the drawer's edge from the window's right (its width plus the theme's float, measured), for a page's own fixed pieces outside the frame (Peers' right plate) | §X.12 |
| `ui.thisApp(box, {id, name})` | This app (`ui.version` 7, §X.12 v1.17), appended to `box`: Version; Author with an ⓘ (app ID, libraries, the author's device ID) under Show details; Alerts (sessions that get alerts), which opens the bell's Alert settings at this app's kinds (`NBAlerts.settings(at, app)`); Edit in Development and Turn off <App> (admins; Turn off asks with `ui.confirm`, then goes to Applications; neither where it makes no sense: no Edit in Development, and no Turn off for Applications). The facts are the record `app.apps` gives Applications' Details drawer, through the helpers both use: `ui.appRecord(id, cb)`, `ui.appDetails(record)`, `ui.appEditHref(record)`, `ui.appTurnOff(id, cb)`. An app with settings of its own ends its drawer with it; check `ui.thisApp` first, an older Newbound lacks it. `id` defaults to the page's app. Since `ui.version` 15 it also shows **Made by others** after Author, with Show, when the app has a `notices` command | §X.12 |
| `ui.madeByOthers({app, name, mode, from, install, also})` | Made by others (`ui.version` 15, §X.23 v1.19): what an app uses that we didn't write, in the kit's drawer. The app gives the words through a `notices` command on its root control (`app.apps` lists it; `ui.hasNotices(record)`), answering `{device, term, before, line, items}`: each item `{id, name, tech, license, out, outy, summary, what, why, how, spy, license_text, safe, notes}`, the seven answers in that order; `term: 'services'` makes the first line say "third-party services". `mode: 'about'` (default) is **Made by others · App**, every item; `mode: 'before'` is **Before you install X** (`title`), the items in `before`, and the footer Cancel · `install.label` (`install.onClick` runs once the drawer closes). `also` is one last line (HTML). `{all: true}` is the whole device: every item every app uses, what connects out first, each with the apps that use it (Device settings' list). The helpers: `ui.notices(app, cb)`, `ui.noticesAll(cb)`, `ui.noticesLine(data, name)`, `ui.noticesOut(item)` (true when the thing can connect out, now or once something is turned on: its `out` isn't "No"). Core's own notices: `app.app.notices` (Rust, Python, Let's Encrypt and the code built into Newbound, each only when it's on the device or in the build), `dev.dev.notices` (Git) and `peer.peer.notices` (the STUN servers). The help panel ends **How it works** (or the no-guide page) with the same things, one line each, and Read the whole notice | §X.23 |
| ⚙'s pages (HL-Design's ⚙) | Nothing to call: every drawer that ends with `ui.thisApp` (the kit's `ui.drawer`, or an app's own `[role="dialog"]` whose first child is its title row) gets, under its title, **Settings**, **Look** and **Design**. Settings is the drawer as the app made it, with **Room color** first in a look made from Half-Light (Graphite has no rooms): Automatic (the app's own), the ten colors of `ui.room.colors()` (`[{name, color}]`, no orange or red) and Any color, a hue slider (no native color picker, §X.11). It is the person's own pick, saved with `ui.home.save('room', …)` like Applications' Room color…. **Look** holds the theme (the You menu's list) and the running theme's effects (`ui.theme.effects()`: a switch, a choice or a slider each, under the effect's `group`; one with `detail: true` only with Show details), and Back to defaults. **Design** says that three parts comes later. The drawer opens on Settings; Look and Design title it so and hide the app's footer | §X.12 |
| `ui.rowMenu(button, items)` | A row's or card's ⋯ menu (the table's and the side list's): `[{label, danger, onClick}]` at the button's end, `--panel-2` with `--panel-3` under the pointer (the Design System page's Menu card), a sheet on phones; arrow keys move, Escape closes and goes back | §X.12 |
| `ui.closePop()` | Closes the open popover or drawer | |

**Choices** (`ui.version` 13): one of a few, each with a line about it, picked with a radio (Applications' "Who can open this device"). Markup only, no call: the kit draws it as boxes 4 px apart, the picked one with the amber edge and dot (§X.11's 16 px dot on the first line), the keyboard ring round the box; a theme finds the parts by their names (Half-Light draws them as words with a dot, no box). The radio is a real `<input type="radio">`, hidden, so the keyboard and screen readers get a native radio group.

```html
<div class="nb-choices" role="radiogroup" aria-labelledby="who-label">
  <label class="nb-choice"><input type="radio" name="who" value="127.0.0.1">
    <span class="nb-choice-box"><span class="nb-choice-dot"></span>
      <span><span class="nb-choice-t">Only this computer</span><span class="nb-choice-d">Other devices can't reach the web interface.</span></span>
      <span class="nb-choice-code">127.0.0.1</span></span></label>
  …
</div>
```

`.nb-choice-code` (mono, at the right) and `.nb-choice-d` are optional.

Only one popover, drawer, menu, ⓘ or You menu is open at a time (enforced since `ui.version` 5): opening a popover closes the You menu, an ⓘ, a ⋯ menu, the bell's panel and Newbound search; the You menu and the bell's panel close a popover or drawer; an ⓘ or a ⋯ menu in the page closes a popover, while a drawer stays (the page beside it still works); Newbound search closes a popover. What opens from inside a popover or drawer (a field's ⓘ, a row's ⋯, a `ui.confirm`) sits on it, and Escape closes only the top one. A flow inside a drawer (a new credential, a log) opens in place, in the drawer. On phones (under 760 px) a popover or a drawer is a full-width sheet from the bottom, the title and ✕ on top, 80 % high at most, with `--scrim` behind it.

**The class names** (final; a theme styles these, and an app may write the markup itself):

| Part | Classes |
|---|---|
| Field | `nb-field`, `nb-label`, `nb-lrow` (the label and its ⓘ), `nb-input` (an `input`, `select` or `textarea`), `nb-help` (+ `nb-err` for a red help line), `nb-field-err` (the error `ui.fieldError` adds) |
| Checkbox row | `nb-check-l` (the label), `nb-check` (the box), `nb-check-w` (a row and its help line), `fieldset.nb-checks` with its `legend` |
| Switch | `nb-sw` (`<button role="switch" aria-checked>` with an `<i>` track; `aria-disabled` when off-limits), `nb-sw-w` (a switch and its reason), `nb-sw-err`, `nb-setrow` and `nb-setrow-t` (a settings row and its words) |
| Side list | `nb-side`, `nb-side-find`, `nb-side-list`, `nb-side-rows`, `nb-mlabel`, `nb-row` (+ `on` when picked, `nb-row-acts` when it has a ⋯), `nb-row-b` (the row's button), `nb-row-t` (title), `nb-row-m` (meta), `nb-row-tm` (time), `nb-row-more` (⋯) |
| Popover, drawer, sheet | `nb-pop`, `nb-pop-h`, `nb-pop-b`; `nb-drawer`, `nb-drawer-h`, `nb-drawer-b`; `nb-foot`; `nb-sheet` (added on phones); `nb-pop-scrim` |
| Row menu | `nb-tmenu`, `nb-tmenu-i`, `nb-tmenu-danger`, `nb-tmenu-scrim` |
| Count | `nb-count` (+ `red`) |
| Table cell (v5) | `nb-cell` (a cell with an icon or a second line), `nb-cell-ic` (the row's icon), `nb-cell-w`, `nb-cell-t` (the words), `nb-cell-s` (+ `nb-cell-mono`; the second line), `nb-table-two` (on the table: 56 px rows), `nb-table-subsep` |
| Banner, spot (v5) | `nb-banner-x` (its ✕), `nb-slot` (the spot under the header) |
| Page action (v5) | `nb-hdr-busy` (on `.nb-hdr-action` while busy), `nb-hdr-action-busy` (the ring), `nb-hdr-tabrow-tight` (the phone tab row with 8 px tabs) |
| Phone path (v1.16) | `nb-hdr-last` (on `.nb-hdr` while an opened item shows only its last step on a phone), `nb-hdr-back` (‹, in ⌂'s place then) |

The older `.switch`, `.plaincheckbox` and `.textinput` stay until the last app has moved; the header's switch (`nb-hdr-sw`) and the You menu's (`nb-you-sw2`) are drawn by the header and the menu.

**App tiles** (kit 12, 17) are Applications' own: its page draws them and sets their size. The kit gives a theme hooks to find them by, with no look of their own: `.nb-tile` (the tile; `data-nb-app` is the app's id, `data-nb-tile` is `on`, `off` or `offered`), `.nb-tile-face`, `.nb-tile-name`, `.nb-tile-more` (⋯) and `.nb-tile-badge`, and from kit 17 `.nb-tile-row` (a tile drawn as a row, in Not active and Offered by your peers) with `.nb-tile-sub` (its second line) and `.nb-tile-act` (Turn on or Install), and `.nb-tile-pill`, the status pill under a tile (`data-nb-pill` `warn`: it needs you; `live`: it's doing something now). Applications also sets `--nb-tile-room` (the app's room color) and `--nb-tile-icon` (its picture) on each tile.

## The base and the two looks

From `ui.version` 16. The kit has three layers, each a control in the `app` library:

| Layer | Control | What's in it |
|---|---|---|
| **The base** | `app.ui` (its css), with `app:header` and the bell | The parts' shape: layout, sizes, anatomy. All the paint both looks draw the same, through the tokens. The tokens every look shares: spacing, sizes, fonts, the file-type hues, avatars, paper, the Peers scene. Every widget's script. |
| **Half-Light**, the full look | `app.half_light` (css and js) | Its values for the look's tokens, glass, light, motion, the rooms, and the lamp script. A theme sheet (themes.md): every rule starts with `:root[data-theme="half-light"]`. |
| **Graphite**, the flat look | `app.graphite` (css only) | Its values for the same look tokens (the palette, glass, shadows, corners), and the few rules Half-Light draws its own way, flat: solid fills, plain edges, everything visible at rest. No script. |

So the base holds nothing a look has to undo. Each look adds only its own: Half-Light overrides nothing of Graphite's, and Graphite carries nothing of Half-Light's. Where the two draw a part differently, the base has what they share and each look has its own.

**How a page gets each.** `app.ui`'s sheet comes with the `app:ui` control. Half-Light's sheet comes through the theme line and `ui.theme` (themes.md). Graphite's comes from `app.ui` itself, as a `<style id="nb-flat-css">` right after `app.ui`'s own sheet: the same place in the cascade the rules had when they were in it, with the same selectors, so nothing moves. It's there whenever the look on the page isn't made from Half-Light: Graphite, a theme made from Graphite, a weak computer's Graphite (kit 12), and a page with no theme line. It's never there with Half-Light. This browser keeps a copy (`localStorage` `nb-flat-css`), so it applies in the same moment as `app.ui`'s sheet, before the first paint. It's read again on each page (one `app.read` of `app.graphite`, as Half-Light reads its own), and on a browser's very first page, with no copy yet, the app's `uiReady` waits for it.

**Where a new rule goes.**
- Shape, or paint that's the same in both looks: `app.ui`, written with the tokens.
- Half-Light's own way of drawing a part: `app.half_light`, under `:root[data-theme="half-light"]`.
- Graphite's own way, where Half-Light draws it differently: `app.graphite`, with the same selector as the `app.ui` rule it goes with. `tests/tokens.rs` (`graphite_is_flat`) holds it to this. Kit classes only, tokens only in its `:root` rule, no light or motion (filter, backdrop-filter, blend modes, animation, transition), and only what Half-Light draws its own way: the same selector in `app.half_light` sets the same property. So it never decides anything a Half-Light page shows.
- A token: `app.tokens` first, as always. Its Graphite value goes in `app.ui` when every look shares it, or in `app.graphite` when Half-Light gives it its own (`the_base_leaves_the_looks_tokens_to_the_looks`). The two together repeat `app.tokens` exactly.

**Graphite stays light.** It loads no theme sheet and no script. At rest, nothing on its pages has a filter, backdrop-filter, blend mode or animation (kitmove `kit-flat`, which also notes the kit's CSS bytes, first paint and frame times).

## The page frame and the room

Two hooks for later, from `ui.version` 3. Neither changes how a page looks today.

**The page frame.** A page on the kit puts its content in a frame with three named regions, so a later "three parts" feature (a side on the left, the page, a side on the right) can arrive without moving any app again:

```html
<div class="nb-frame"><main data-region="center">…the page, as it is…</main></div>
```

`app.ui` adds the two sides, `<aside data-region="left" hidden>` before the center and `<aside data-region="right" hidden>` after it. Today they stay empty and hidden and take no space, and the frame draws no box of its own (`display: contents`), so the center is the page exactly as it was: the same layout, the same `body > …` flex rules. The sides are the kit's: apps put nothing in them. `ui.regions()` gives `{left, center, right}` (the page's first frame), or `null` on a page without one. Each app wraps its page this way in its move.

**The page** (`ui.version` 13). An app whose page fills the window under the header with the wall's color (Atlas, Calls, Peerchat, Files, Nebula, Automations: `background: var(--ground)` on their own wrapper) puts `nb-page` on that wrapper: `<div class="atlas nb-page">`. In Graphite it changes nothing (`.nb-page` is `--ground`, as before), so the app may drop its own background or keep it. A theme with light on the wall makes it see-through: Half-Light's lamp is drawn behind the page, and a wrapper painted `--ground` covers it. Only the whole-page wrapper: panels, cards and video stay as they are.

**The room.** Every app is a room with its own color, `--room`, for a theme to use (Half-Light lights each app's room with it). Graphite doesn't use it: in Graphite nothing is set on the page and nothing is asked for it. In any other theme `app.ui` sets `--room` on `<html>` from, in order:

1. the app's kit metadata, `"room": "#d96ba0"` in the `kit` key (below);
2. else the color of the app's own icon: the one ink its glyph uses (`icons.md`), the tile's outline and plate aside. Only this device's own `.svg` icons are read;
3. else the token's default, `#d8dee6`, the neutral icon ink of an app with no color of its own.

A color is used only when it is `#rrggbb`. This browser keeps a copy per app (`localStorage` `nb-rooms`), and the head theme line sets `--room` from it before the page draws, so from the second page on the first frame already has the app's color (the kit-move task `kit-room-first-frame` checks it). `app.ui` then checks it against `app.apps`. `ui.room.current()` gives this page's color, `ui.room.of(app, cb)` an app's (its id, or its `app.apps` record, for Applications' tiles); `document` gets `nb-room` `{color}` when it changes. Set it in one place only: `kit.room` when the icon's ink isn't the room's color (Half-Light gives Automations rose, not its coral icon), nothing otherwise.

**The page's app, for a theme** (`ui.version` 14). In any theme but Graphite, `app.ui` also marks `<html>` with `data-nb-app` (the app's id, from the address) and sets `--nb-app-glyph`: the app's icon as this person sees it (`ui.home.iconOf`), when it's one of this device's own svg icons, without its tile (`ui.room.glyph`), as a `url()`. A theme may show it: Half-Light puts it before the app's name in the header and hangs its lamp over it, as HL-Design draws the header. This browser keeps a copy per app (`localStorage` `nb-glyphs`), so from the second page on it's there before the header draws. Apps do nothing for it. In Graphite neither is set and nothing is asked.

## Keyboard and touch

Every part is checked by the kit-move suite (`kit-keyboard`, `kit-you-keys`, `kit-toast-keys`, `kit-touch`; for the parts above `kit-fields`, `kit-switch`, `kit-side`, `kit-pop`, `kit-count`, `kit-parts2-touch`; both looks: `kit-looks`), and an app's own controls follow the same rules:

- **Tab** reaches every control in the order it's drawn: the header left to right (⌂, the tabs, the page action, Newbound search, Show details, ⚙, `?`, the bell, You), then the page. **Enter** or **Space** works it (a link takes Enter only, as links do). Each shows the 2 px amber ring on `:focus-visible` (§X.10); a mouse click shows none. A text field rings on click too; the page's own search rings its box.
- **Escape** closes what opened and puts focus back on what opened it: the You menu, Newbound search, the bell's panel, an ⓘ's popover, a row's ⋯ menu, the delete confirm (the button comes back), a dialog. Escape in the page's own search empties it, then leaves it.
- **Popovers** (the You menu, an ⓘ, the bell's panel, `ui.pop`) sit at the page's end but belong after what opened them: Tab after the last control closes them and goes on from what opened them, as if they weren't in the page; Shift+Tab before the first goes back to what opened them (the You menu and an ⓘ close then; the bell's panel stays open). A drawer does the same but stays open, since the page beside it still works. Opening one puts the keyboard on its first field (or its ✕). Newbound search and dialogs keep Tab inside until they close.
- **A toast** is in the page's Tab order after the page. Moving into it pauses its clock; Undo, ✕ and Escape close it and put focus back where it was before it came in.
- **Nothing only on hover.** What shows on pointing also shows on keyboard focus (`:focus-within`) and always on touch screens, `@media (hover: none), (any-pointer: coarse)`, a touch laptop with a mouse included: a table row's ⋯ and a side list row's ⋯ do (a side list row keeps its time too). A theme that shows more on pointing (Half-Light) does the same. A cut-off table cell's full text is its tooltip; on touch, opening the row shows it.
- **Targets** are 24 × 24 px or more (§X.16, WCAG 2.2 AA): buttons and fields 32 px, an ⓘ 24 px, a header tab the header's height, a switch 40 × 32 even with no words, a checkbox row its words and the 32 px row. A table's checkbox takes its whole cell (on phones, its column of the row), so a near miss checks it and never opens the row; the 16 px box stays where it was.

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
