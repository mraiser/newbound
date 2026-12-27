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
no longer called, or (in the report) a code item vanished or a control left a
screen. Changed pictures are expected in a move; the report lists each one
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
| Multi-peer | `apps/peers.mjs`, `setups.py` | Install from a peer, a peer going offline mid-install, publish then Update All, an update by a different author. |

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
- `t.tab()`: a second tab in the same browser profile.
- `t.ctx.kill('B')`: pull the plug on a peer.
- A task that changes the device gets a `group` of its own: each group starts
  on fresh sandboxes. A group may pair peers and run `setups.py` steps first.
- `expectFail: 'why'` marks a known failure; the run reports `unexpected-pass`
  when it starts passing, so the mark gets removed.

## Requirements

Python 3 and Node 22 (no packages), Chrome or Chromium (`KITMOVE_CHROME`),
`unshare` and `ip` on Linux, `zip` and `git` (publishing a test app), cargo's
local registry cache for installs between peers (they build offline).
