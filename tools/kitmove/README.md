# kitmove: prove an app lost nothing when it moved onto the kit

Every app moves onto the shared building blocks (`app:header`, `app.ui`, the
tokens) once, one app per PR. The risk is a feature nobody remembered. This
suite records what each app does **today**, before it's touched, and compares
after the move.

## Per-app workflow

```
# 0. once per app, before any change: the ledger and the baseline
python3 tools/kitmove/ledger.py init <app>          # features from the docs (+ design parity list)
#    …review every code item in ledgers/<app>.json (link it to a feature, or say why not)…
python3 tools/kitmove/kitmove.py snapshot <app>     # calls + screens → ledgers/<app>.baseline.json
python3 tools/kitmove/ledger.py contracts <app>     # params, groups and answers per command
python3 tools/kitmove/ledger.py mark <app> tools/kitmove/out/<app>/baseline

# 1. the move happens on a branch

# 2. after the move: run everything, compare with the branch's base
python3 tools/kitmove/kitmove.py check <app> --before origin/master
#    → tools/kitmove/out/<app>/check-<time>/report.md (paste into the PR) and report.html (with pictures)
```

`check` exits non-zero when a task fails, a command the page used to call is
no longer called, `api.js` changed, the published page lacks the theme lines
(the app wasn't published again), or (in the report) a code item vanished or a
control left a screen. Each kit PR ends with a republish of the app. Changed pictures are expected in a move; the report lists each one
with before, after and the difference so a person can confirm it's only the look.

## What runs

| Layer | Where | What it proves |
|---|---|---|
| Ledger | `ledger.py`, `scan.py` | Every command call, handler, timer, shortcut, saved setting and element the page has, linked to a feature or explained. After the move, `refresh` lists what vanished. |
| Contracts | `tests/contracts.rs` (`cargo test --test contracts`) | Each command the page calls still exists, takes the params the page sends, keeps its groups, and answers admin / non-admin / anonymous as before. Runs in CI on all three OSes. |
| Feature tasks | `apps/<app>.mjs`, run by `browser/runner.mjs` | Clicks through the real page in headless Chrome on disposable sandboxes, as a person would: by role and visible name, never by CSS class, so the same task runs before and after. |
| Same calls | `kitmove.py` | Each task's commands (lib.cmd + params, volatile values masked), before vs after. |
| Screens | `runner.mjs` `t.shot()` | A picture, the list of controls on screen, contrast and layout checks, for each state (empty, loading, failed, full, 390 px). |
| Look | `tools/design_check.py`, `tests/tokens.rs`, `inpage.js` | Design rules on changed lines, token parity, contrast per screen; `--theme-css` reruns the screens with another theme. |
| Multi-peer | `apps/peers.mjs`, `setups.py` | Install from a peer, a peer going offline mid-install, publish then Update All, an update from a different publisher. With `check --before REF`: a new device installs from a peer still on the old version (`old-peer-new-peer`), and an old device installs a moved app from a new one (`kit-app-on-old-peer`: the app uses whatever the newer `app.ui` has that the older one lacks, and must work there or say it needs a newer Newbound). |
| Theme rules | `apps/themes.mjs` (in every app's task list) | The theme follows the person, not the browser: the same person in a fresh browser profile gets it, someone else doesn't, and from the second page on it's set before the body draws. Only someone who picks a theme gets a record; peers get none; the user records in security don't change. An app with its own UI that skips the kit (but loads `api.js`) looks exactly the same with a theme on. |
| Kit parts | `apps/parts.mjs` (in Applications' task list), `setups.parts_app` | Each of the kit's parts on a page made for them (KM Parts, a page on the kit with the widest header): the states, `ui.loading`'s timing, the table, toasts, the delete confirm, banners, the page's own search, the header's narrow-window rules, the connection bar, Newbound search (with kit metadata from `setups.kit_meta`), Page not found, an app turned off, and No access. Words, roles, keys, and where things sit (the content's edge, the header's center line), with a picture of each state at 1440, 1024 and 390 px. |
| Guards | `guards.py` (`kitmove.py guards <app>`, also part of `check`) | `api.js` is byte-for-byte unchanged (every copy): theme code never goes in it, because apps with their own UI load it too. The app's published page carries the theme lines in `<head>`, copied from Applications' page (publishing itself doesn't change for themes): until that page has any, this says "waiting". |
| Same header | `headers.py`, `browser/headers.mjs` | Every app's header, side by side: one sandbox with the core apps and every other app it's given (`KITMOVE_EXTRA_LIBS`, the `libs` of each `KITMOVE_APP_DIRS` folder, or `--lib`), each page in Graphite and Half-Light at 1440, 1023 and 390 px. The right side's parts (page action, Newbound search, Show details, ⚙, ?, header add-ons, the bell, You) must have the same box, font, color and icon in every app whose header is in the same state (full or compact) as Applications' (only the page action's words may differ), so an app's CSS that leaks into the header fails it; ⚙ must be the kit's `settings.svg`, named Settings; the order is §X.2's. A picture of each header goes with it. Pages with their own header (no `.nb-hdr`) are listed, not compared. Run it after any change to the kit or to an app's CSS. |

## Apps from other repos

This repo never names a library outside the core. An app from another repo
keeps its ledger and tasks in a folder of its own repo, and `KITMOVE_APP_DIRS` points at it (several folders: separated like
`PATH`). The folder holds `kitmove.json` (the app's config: root control,
docs, its libraries and Rust crates, test-only environment), `<app>.mjs` (the
tasks; they import core's `themes.mjs` from `process.env.KITMOVE_CORE_APPS`)
and `ledgers/`. Every command above works the same:

```
KITMOVE_APP_DIRS=<its repo>/kitmove python3 tools/kitmove/ledger.py refresh <app>
KITMOVE_APP_DIRS=<its repo>/kitmove python3 tools/kitmove/kitmove.py check <app> --before origin/master [--app-before origin/main] [--app-after DIR]
```

The app's libraries (and their built dylibs) are loaded into every sandbox.
`--app-before`/`--app-after` pick the app repo's side (default: its
`origin/main` before, its checkout after). See `appcfg.py`.

## Rollback

`ROLLBACK.md`: how to keep the last published version before a move's
publish, and publish it again if the move goes wrong. `rollback.py drill`
proves it on two sandboxes.

## Sandboxes

`sandbox.py` builds each instance like `tests/common`: a temp folder with
copies of the core libraries, its own config and two users (an admin and a
non-admin), never the checkout's `data/` or a running instance. A source can
be a folder or a git ref (`--before origin/master` runs the store as it was
there; if that ref's generated Rust differs, pass `--before-binary`).

On Linux every run happens inside its own user and network namespace
(`unshare -rn`): loopback only, plus a second address (10.77.0.1) to open a
page "from another device". LAN discovery and peers work between the
instances inside and can never reach a real one. macOS and Windows have no
namespaces: run with `--no-isolation` for single-instance tasks only.

Commands that rebuild, reinstall or restart the machine's Newbound
(`dev.hard_reset`, `dev.update_crates`, `dev.restart_instance`, `peer.reboot`)
are blocked in every page; a task that needs their answer fakes it.

## Writing a task

```js
{
  id: 'details', group: 'main', features: ['APPS-06', 'APPS-07'],
  title: 'Details: what the app is and its commands',
  run: async (t) => {
    await t.open('/app/index.html');               // signed in as admin on instance A
    await t.click('button', 'Details for Development');
    await t.find('dialog', 'Development');
    await t.see('Version');
    await t.shot('details-active', { full: true });
  },
},
```

- `t.click/find/gone/has/state(role, name)`: role as a screen reader sees it
  (`button`, `link`, `switch`, `checkbox`, `textbox`, `combobox`, `dialog`…),
  name as a string or RegExp. A covered element fails the click.
- `t.fill`, `t.choose`, `t.press`, `t.see`, `t.notSee`, `t.until`, `t.expect`.
- `t.http(on, path, as)`: a command route on an instance, to check the result.
- `t.intercept([{cmd: 'lib.cmd', action: 'fulfill'|'fail'|'hang'|'delay', body, seq, ms}])`:
  answer a command from the test, over the WebSocket or HTTP.
- `t.tab()`: a second tab in the same browser profile; `t.profile()`: a new
  profile (no cookies, no storage). `open(path, {as: 'admin#fresh'})` signs in
  with a second sign-in of the same person, as in a browser they just opened.
- `t.beforeLoad(js)`: run a script in every page this tab opens, before the
  page's own scripts (`themes.mjs` uses it to see what the first frame had).
- `t.ctx.kill('B')`: pull the plug on a peer.
- A task that changes the device gets a `group` of its own: each group starts
  on fresh sandboxes. A group may pair peers and run `setups.py` steps first.
- Each app's task list includes `...themeTasks('/<lib>/index.html')` from
  `themes.mjs`, and its `groups` the `themeGroups`.
- `expectFail: 'why'` marks a known failure; the run reports `unexpected-pass`
  when it starts passing, so the mark gets removed.

## Requirements

Python 3 and Node 22 (no packages), Chrome or Chromium (`KITMOVE_CHROME`),
`unshare` and `ip` on Linux, `zip` and `git` (publishing a test app), cargo's
local registry cache for installs between peers (they build offline).
