# Edge cases for every kit move

Go through this list for each app's PR. "Automated" means the suite does it
on every `kitmove.py check`; "manual" means a person does it, with the steps here.

| Edge case | How it's covered | Status |
|---|---|---|
| **Offline** | Every run is inside a network namespace with no route out (Linux). A page that needs the internet fails its task. | automated |
| **No AI** | Sandboxes load the core libraries only (`app`, `dev`, `security`, `peer`), never the agent overlay. | automated |
| **Non-admin user** | `tests/contracts.rs` checks what each command answers a non-admin and an anonymous visitor; the `non-admin` task records the page a non-admin gets. | automated |
| **Old peer ↔ new peer** | `check --before REF` runs the `mixed` group (a new device installs from a peer still on the before-store) and the `kitold` group (an old device installs a moved app from a new one: the app uses what the newer `app.ui` has and the older lacks; it must work there, or say it needs a newer Newbound). First real run 2026-12-28: passes with nothing changed, fails on a fake newer `app.ui` without a version check, passes when that fake has `ui.version`. | automated |
| **Rollback** | `ROLLBACK.md`; `rollback.py drill` on two sandboxes. | steps written, drill automated |
| **You and Sign out** | `you-menu`: the menu from the title bar (name, the two themes, Sign out; Escape; the phone sheet with Show details). `sign-out`: the sign-in page after, the keep-me-signed-in cookie gone, the old session nobody. `tests/signout.rs` covers the command itself. | automated |
| **Apps not on the kit keep working** | The `every-app-opens` task opens every active app's page and fails on an uncaught error. Other people's apps: add their library to the sandbox (`KITMOVE_EXTRA_LIBS=/path/to/repo/data/<lib>`). | automated for core; manual for others' apps until their repos run it |
| **Theme switch with several tabs open** | The `theme-tabs` task: two tabs, change the theme in one, the other follows. | automated |
| **Theme follows the person** | `theme-follows-person`: the same person in a fresh browser profile gets their theme; another person doesn't; from the second page on it's set before the body draws. Peers (users too) get no theme record, and the user records in security stay byte-for-byte the same. | automated |
| **Apps that skip the kit ignore the theme** | `theme-skips-own-ui` (in Applications' list): a test app with its own UI that loads `api.js` (`setups.own_ui_app`) looks exactly the same with a theme on. | automated |
| **`api.js` unchanged** | `guards.py`, part of `check`: every copy of `api.js` hashes the same before and after. Theme lines go in each kit app's own page, never in `api.js` or the publish template. | automated |
| **Published again** | `guards.py`: the app's published page has the theme lines in `<head>`, copied from Applications' page. Each kit PR ends with a republish; this catches one that didn't. | automated; "waiting" until Applications' page has theme lines |
| **Linux, macOS, Windows** | The Rust layers (`contracts`, `tokens`, the rest of `tests/`) run in `build.yml` on all three. The browser layer runs on Linux (needs namespaces for peers); on macOS/Windows run `--no-isolation` with single-instance groups. | automated (Rust) / manual (browser on macOS, Windows) |
| **Raspberry Pi** | Manual: build on the Pi, `cargo test --release --features=serde_support --test contracts`, then open each screen listed in the app's baseline and compare with the pictures. | manual |
| **Upgrading an install with real data** | Manual, never committed: copy a real device's folder somewhere outside the repo, run the after-build there with `http_address=127.0.0.1` and a new port, open each screen in the baseline. Nothing from that copy goes into the repo or a report. | manual |
| **Phone width** | The `states` task takes 390 px pictures of the grid, Settings and Details. | automated |
| **Loading and failed states** | `states`: the app list never answers / answers an error. | automated |

## Per app

| App | Ledger | Baseline | Suite | Notes |
|---|---|---|---|---|
| Applications | reviewed, every code item linked | yes | green except the known Peers blocker | pilot |
| Security | reviewed, every code item linked (44 after the move; 8 features the guide lacks or numbers differently, SEC-L01..L08) | yes (21 screens, retaken on master 79d7841d) | moved onto the kit: all 21 tasks green, the theme rules included | contracts include `security.users`/`groups` answers per role |
| Automations | reviewed in its own repo (139; 7 features the guide lacks, AUTO-L01..L07) | yes, from its `origin/main` (23 screens) | green except the 2 theme rules | runs through `KITMOVE_APP_DIRS`; 10 features still need a browser task |
| Development | reviewed, every code item linked (682; 57 features the guide lacks, DEV-L01..L57). The follow list now includes dev.editor, dev.signature, dev.toast, dev.floweditor and dev.deploy, which are mounted by a computed name | yes (21 screens) | tour of every screen plus find-library, jump-and-address and new-library-control; green except the 2 theme rules | taken before the Shelf/Workbench/Root rename. The rename (Dec 30) renamed the class names that item keys contain; `ledgers/development.rename.json` maps each old key to its new one, and `ledger.py refresh` reads it, so only a real loss reads as vanished |
| Calls, Peerchat | — | — | — | next: every Newbound app moves onto the kit, side apps included (Marc, 2026-12-27). Their scenarios go in their own repos (core never names them), run through `KITMOVE_EXTRA_LIBS` |
| Peers, Agent, Camera, Files, Atlas, Nebula | — | — | — | the multi-peer scenarios already cover Peers' update flow |
