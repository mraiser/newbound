# How Applications works

Applications is the `app` library's own app, served at `/app/`. An app is installed when `runtime/<id>/app.properties` exists. It's active when its ID is in `apps` in `config.properties`. On boot, and again whenever `app.settings` saves, flowlang loads the libraries of every active app. An inactive app's libraries aren't loaded, so its `/<app>/<cmd>` commands don't answer.

The page is four controls, on the shared kit (`app:header`, `app.ui`'s parts and drawers; [kit.md](../../kit.md)). Most of the work is in the commands of the `app`, `dev` and `peer` libraries. See [app.md](../../reference/app.md) and [dev.md](../../reference/dev.md) for each command.

## Parts

| Control | What it is |
|---|---|
| `app.app` | The page: the header, the gallery in three sections (with dragging, the tile menu and **Room color…**) and **Device settings** (in the kit's drawer, `ui.drawer`) |
| `app.appcard` | One tile. Its state classes (`active` / `inactive`, `local` / `remote`) drive the gray look and the dashed ring. It draws the picture you see (`ui.home.iconOf`) and asks the page for its menu (`apps-tile-menu`). Kit hooks for themes: `.nb-tile`, `.nb-tile-face`, `.nb-tile-name`, `data-nb-app`, `--nb-tile-icon`, `--nb-tile-room` |
| `app.appinfo` | **Details** (in the kit's drawer), its buttons, the **Icon** row and the **Change icon** picker |
| `app.api` | The commands list inside Details, shown with **Show details** |

| The page does | With |
|---|---|
| List this device's apps | `app.apps` (anonymous): every `runtime/*/app.properties`, with `active` and each command's readers, parameters and description |
| List a peer's apps | `app.apps` on each connected peer from `peer.peers`, over the peer link. Apps this device already has are skipped |
| Your order, folds, icons and room colors | `app.home` and `app.set_home(part, value)`, through `app.ui`'s `ui.home`: your own record `home_<username>` in the `runtime` library |
| **Turn on** / **Turn off** | `app.settings` with a new `apps` list |
| **uninstall** | `app.uninstall(app)`: deletes `runtime/<app>/` |
| **Install** | `app.libs`, then per library `dev.install_lib(lib, uuid)` or `dev.materialize_apps(lib)`, then `app.apps` to confirm |
| **Edit in Development** | Opens `/dev/index.html#/ctls/<ctldb>/<ctlid>` |
| Help (`?`) | The kit's help panel (`ui.help`), reading this guide and this page from the `app` library's `_ASSETS/help/`, where they're copies of `docs/apps/applications/` |
| Read and save **Device settings** | `app.settings(settings)`: merges the keys into `config.properties` and reruns `init_globals` |
| Restart | `dev.restart_instance`, then polling `app.deviceid` |
| Engine versions | `dev.crate_versions`, `dev.update_crates(flowlang, ndata)`, `dev.hard_reset(url)`, `dev.update_crates_status` |

## Install, step by step

1. The page reads this device's libraries with `app.libs`.
2. For each library in the app's `libraries`:
   - If the library is already here, `dev.materialize_apps` only sets up the app that library carries. It never downloads the library again, because that would replace a local or repo-linked copy with the peer's.
   - If not, `dev.install_lib` downloads it from the first peer that offered the app and activates it. A reply of `true` means new Rust was built, so a restart is needed.
3. `app.apps` must now list the app. If it doesn't, the install fails with "its libraries are on this device, but none of them carries the app".

Any failure stops the run and shows the reason. A command that panics still answers `status: ok` with `{status: "err", msg}` in `data`. The page treats both forms as failures.

Install never adds the app to `apps`, so a new app is inactive.

## Settings, step by step

**Save** sends only the four keys the form owns: `machineid`, `default_app`, `http_address` and `http_port`. Name and start page apply at once. Address and port take effect on the next start, so the page offers **Save and restart**.

**Save and restart** saves, then calls `dev.restart_instance`. If the address and port stay the same, the page waits 4 s, then asks `app.deviceid` every 2 s and reloads when it answers. If they change, it links to the new origin instead. When the restart call fails after a good save, Device settings keeps a "restart pending" state and offers **Restart now**.

The address lines pick the LAN address like this: the page's own hostname when it was opened from another device, otherwise the first private IPv4 of this computer (skipping Docker's `172.17.0.1`), otherwise the first IPv4 that isn't loopback.

Escape closes Device settings and discards edits, except while the restart overlay shows or a `<select>` has focus. `#settings` in the address opens it, and the address says `#settings` while it's open.

## Engine runs

`dev.update_crates` and `dev.hard_reset` both start a detached runner and report through `dev.update_crates_status`. They share one status file, so a second run is refused while one is going.

| Run | Steps |
|---|---|
| Update and rebuild | Build Newbound with the new versions · Regenerate app code · Recompile add-on libraries · Final build |
| Reinstall | Download Newbound from GitHub · Replace platform code and core data · Build the new copy · Regenerate app code · Recompile add-on libraries · Final build |

At the end the status carries a verdict. If the binary didn't change, no restart is needed. Otherwise the page offers **Restart now**. Hot reload of libraries is paused for the whole run.

`dev.hard_reset` clones `https://github.com/mraiser/newbound.git` by default and also runs `rustup update`, which updates the Rust toolchain for the whole computer.

## Alerts

Alert settings live in the bell's panel, page 2, drawn by the `app.alerts` control (`window.NBAlerts`). Device settings keeps one line for them, **Open alert settings**, hidden when `NBAlerts` is missing or the session gets no alerts. It closes Device settings, then calls `NBAlerts.settings(gear)`: the panel opens on the page's bell if there is one, else under the header's ⚙. The kind switches go to the server and apply to every browser on this device. Sound and volume stay in this browser. `/app/index.html#settings-alerts` opens Alert settings the same way.

## Data

| What | Where |
|---|---|
| Installed apps | `runtime/<id>/app.properties` |
| Active apps, device name, start page, address, port | `config.properties`: `apps`, `machineid`, `default_app`, `http_address`, `http_port` |
| Your order, folds, icons and room colors | `runtime` library, record `home_<username>`: `{order: {mine, off, peers}, folds, icons, rooms}`. An icon is `n:<app id>`, `s:<stock icon>` or a 256 px PNG as a `data:` address; a room color is `#rrggbb`. This browser keeps a copy (`nb-home`, and the room colors in `nb-rooms`) |
| **Show details** | Browser local storage, `nb-showdetails` (one setting for all of Newbound; the old `app-settings-showhelp` is removed on load) |
| Engine run status and log | `runtime/dev/update_crates/status.json` and `run.log` |

Defaults from `config.properties_example`: `default_app=app`, `http_port=8080`, `http_address=0.0.0.0`, `apps=app,dev,security,peer`.

## Over the network

- **Offered by your peers** asks each connected peer for its `app.apps`. Command names and descriptions from a peer are shown as text, never as HTML.
- **Install** downloads libraries from one peer with `dev.install_lib`.
- **A tile's pill** reads what this device already has, nothing new: the bell's list (`app.alerts.list`), counting each app's unread alerts of level error, and the moons this device's apps declare for Peers (`peer.moons.kinds`, scope peer), each asked with no parameters, as another device's Peers would (`<lib>.<cmd>`, group `status`); "Recording" when one answers `mark: "rec"`. Every 30 seconds while the page shows, and when the alerts change. Nothing is stored.
- Only the advanced runs leave your own network: crates.io for the engine update, GitHub for the reinstall.

## Security

- `app.apps` is open to anonymous users, so a peer can list this device's apps.
- `app.settings`, `app.uninstall`, `app.libs`, `app.deviceid`, `dev.install_lib` and `dev.materialize_apps` have empty readers, which means admins only. `dev.restart_instance`, `dev.update_crates`, `dev.hard_reset`, `dev.crate_versions` and `dev.update_crates_status` are in the `admin` group.
- **Reinstall now** stays disabled until the typed name matches the saved device name.
- `dev.hard_reset` refuses a URL with characters outside `A-Z a-z 0-9 . _ / : @ + -`.

## Limits and edge cases

- The page asks for the app's ID before it calls `app.uninstall`. The command itself has no confirmation step and deletes only `runtime/<app>/`. The libraries stay in `data/`.
- A newer version of an app on a peer isn't offered.
- An install uses `peers[0]`, the first connected peer that listed the app.
- A start page that isn't active stays in the list as "*name* (inactive)", so saving without touching it doesn't change it.

## Feature checks

Setup for every check unless it says otherwise: a Newbound instance, A, signed in as admin. For **Available** and **Install**: a second instance, B, connected to A as a peer, with an app A doesn't have. Automated tests live in `tests/smoke.rs` (S), `tests/alerts.rs` (AL) and the browser tasks in `tools/kitmove/apps/applications.mjs` (K, run with `python3 tools/kitmove/kitmove.py run applications`). The full map, with the code behind each feature, is `tools/kitmove/ledgers/applications.md`.

| ID | Steps | Expected | Test |
|---|---|---|---|
| `APPS-01` | Open Applications | One tile per installed app, sorted by name | S `app_apps_lists_the_loaded_apps`; K `grid` |
| `APPS-02` | Click an active tile | The app opens | K `open-app` |
| `APPS-03` | Turn an app off; press **Turn on** on its row | Its row shows under **Not active**, the icon in gray, in color on hover; Turn on brings it back to Your apps | K `deactivate-activate`, `home-rows-pills` |
| `APPS-04` | On A, look under **Offered by your peers** | B's app shows as a row with a dashed edge, "From B" and **Install** | K `install-from-peer` |
| `APPS-05` | Fold **Not active**; open Applications in another browser | It's folded there too | K `filters-remembered` |
| `APPS-06` | Choose **Details** in a tile's menu; click an inactive tile | Details open both times | K `details`, `deactivate-activate` |
| `APPS-07` | Open an app's details | ID, version, libraries, author, description and the commands table | K `details` |
| `APPS-08` | Open an active app's details | **Open**, **Edit in Development**, **Turn off** | K `details`, `details-run` |
| `APPS-09` | Open an inactive app's details | **Edit in Development**, **Turn on**, **Uninstall…** | K `deactivate-activate` |
| `APPS-10` | Press **Edit** | Development opens on the app's control | K `details` |
| `APPS-11` | Press **Turn off**, then **Turn on** | Each applies at once; the page reloads; `apps` in `config.properties` changes | K `deactivate-activate` |
| `APPS-12` | Press **Uninstall…** on an inactive app; type its ID; confirm | `runtime/<app>/` is gone; the library is still in `data/` | K `uninstall` |
| `APPS-13` | On A, **Install** B's app | Progress names each library; the libraries arrive on A | K `install-from-peer` |
| `APPS-14` | Finish an install | Restart message if new Rust was built, else reload; the app is inactive | K `install-from-peer`; partly: the no-restart path is tested, where the app arrives turned off. The restart-needed path needs an app with Rust that changes the host |
| `APPS-15` | Disconnect B mid-install | "Could not install …" with the reason; buttons return | K `install-peer-goes-offline` |
| `APPS-16` | Open Device settings; press ⚙, then ✕, then **Cancel**, then Escape | Each closes it; nothing is saved | K `settings-open-close` |
| `APPS-17` | Turn on **Show details**; open Device settings; press the ⓘ by **Device name**; reload | The ⓘ holds the explanation and the key `machineid`; still on after reload | K `settings-help` |
| `APPS-18` | Clear **Device name** | "Give the device a name."; **Save** is off | K `settings-validate` |
| `APPS-19` | Set **Start page** to another app; save; open `/` | Redirects to that app | S `root_redirects_to_the_default_app`; K `settings-start-page`, `settings-save` |
| `APPS-20` | Choose **One specific address**; type `1.2.3` | "That doesn't look like an IP address." | K `settings-validate` |
| `APPS-21` | Set **Port** to 70000, then 0 | Error for 70000; the port-0 note for 0 | K `settings-validate` |
| `APPS-22` | Change the port | Both address lines update as you type | K `settings-validate`, `settings-other-device` |
| `APPS-23` | Open Device settings from another device; choose **Only this computer** | The remote warning shows | K `settings-other-device` |
| `APPS-24` | Change the name and the port | "2 changes · restart needed"; **Save and restart** and **Save only** | K `settings-validate`, `settings-save`, `settings-restart` |
| `APPS-25` | **Save and restart** with the same port; then with a new port | Page reloads by itself; then a link to the new address | K `settings-restart` |
| `APPS-26` | Make `dev.restart_instance` fail after a save | Footer error; button reads **Restart now** | K `settings-restart` |
| `APPS-27` | Open Alert settings with notifications on, off and blocked | The matching switch, **Test** or **Check again**, and box each time | K `alert-settings` |
| `APPS-28` | Block notifications; open Alert settings | Steps to unblock, with browser tabs | K `alert-blocked`; partly: the steps are checked in Chrome only |
| `APPS-29` | Turn a kind off; open Alert settings in another browser | That kind is off there too | AL `kinds_come_from_installed_libraries`, `the_switch_is_kept_for_this_device`; by hand in the browser: the core declares no alert kinds. The kinds list itself is covered by AL |
| `APPS-30` | Change **Sound** in one browser; open another | The other browser keeps its own sound | K `alert-settings` |
| `APPS-31` | Open `/app/index.html#settings-alerts` | Alert settings opens, under the ⚙ | K `alert-settings` |
| `APPS-32` | Open Device settings with Development active, then inactive | Advanced shows, then doesn't | K `settings-engine` |
| `APPS-33` | Change a version; **Update and rebuild** → **Start rebuild** | Checklist runs to a verdict; build log available | K `settings-engine` |
| `APPS-34` | Press **Reinstall…**; type a wrong name, then the right one | **Reinstall now** turns on only for the right name | K `settings-reinstall` |
| `APPS-35` | Start a rebuild; start a reinstall while it runs | The second is refused | by hand: needs a real rebuild running, and the suite never starts one |
| `APPS-36` | Sign out; open `/app/index.html` | The sign-in page opens | K `signed-out` |
| `APPS-37` | Open an app; press ⌂ | Applications opens | K `open-app` |
| `APPS-38` | Device settings › **Secure address**: turn on, then off; make it fail | The steps, each address with **Copy** and QR code, renew; the failure is shown | K `secure-address` |
| `APPS-39` | Open a page by its plain address on a device with a secure address | The secure address is offered; the browser remembers the answer | by hand: needs a real certificate and Newbound's name server. `tests/contracts.rs` checks the lookup command |
| `APPS-40` | Open Applications in a new browser; press **Not now**; reload | The alerts banner shows, then stays away | K `alert-banner` |
| `APPS-41` | Press Tab through the grid; Enter on an active tile | Each tile is reached in order; the app opens | K `grid` |
| `APPS-42` | Open Applications on a new device with no `runtime` library | The library is made; your order and folds save | K `new-device` |
| `APPS-43` | Open Device settings; press ⚙ again | Device settings closes | K `settings-open-close` |
| `APPS-44` | **Uninstall…**: type a wrong ID and press Enter; type the right one; press Escape | Nothing happens with the wrong ID; the button turns on with the right one; Escape closes | K `uninstall` |
| `APPS-55` | Drag a tile to the start of Your apps (a real mouse drag); reload; press Alt+→ on it; press Escape mid-drag; **Sort A to Z** | The order holds after the reload; Alt+→ moves it one place; Escape puts it back; A to Z sorts it | K `home-arrange` |
| `APPS-62` | Raise two unread error alerts for Peers; make Camera's moon say it records | "2 alerts" in the alerts color under Peers; "Recording" with a red dot under Camera; gone when the alerts are read | K `home-rows-pills` |
| `APPS-56` | Open a tile's menu with ⋯, a right-click and Shift+F10; right-click a Not active row | The same menu each time, its items in order, Turn off / Turn on / Install as fits; a row has no ⋯ and its menu still opens | K `home-menu`, `home-sections` |
| `APPS-57` | **Change icon…**: pick a stock icon, Save; Undo; pick again; open Newbound search | The tile, Details and the search row show it; Undo puts it back; others see Newbound's | K `home-icon` |
| `APPS-58` | In Half-Light, **Room color…**: pick one; open the app | The app's page has that `--room`; in Graphite the item isn't there | K `home-room` |
| `APPS-59` | Open `?`, ⚙ and Details on Applications | The tiles don't move | K `home-panels-over` |

Three checks still need a person (the Test column says why):

- `APPS-29` An alert kind turned off in one browser is off in another.
- `APPS-35` A reinstall is refused while a rebuild runs.
- `APPS-39` A page opened by its plain address offers the secure address.

Two more are covered only in part:

- `APPS-14` The restart message after an install that built new Rust.
- `APPS-28` The steps to unblock notifications, checked in Chrome only.
