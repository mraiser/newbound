# How Development works

Development is the `dev` library's app, served at `/dev/`. The page is one control, `dev.dev`, that mounts `dev.frame`. The frame routes between four screens on the URL hash: Libraries (`dev.libs`), a control's page (`dev.ctls`), the flow editor, the git panel and the deploy panel. Every edit goes through the `dev.code` commands (the write API), which change the store in `data/<lib>/` and record each change in a per-control patch journal. The same commands are what `newbound mcp` offers as tools, so a coding agent edits the store the same way the page does.

Commands are listed in [dev.md](../../reference/dev.md).

## Parts

| Control | What it is |
|---|---|
| `dev.dev` | The boot control. Mounts `dev.plugins` (the registry pass) and `dev.frame`. Hosts the build commands (`compile`, `rebuild_lib`, `lib_archive`, `restart_instance`, …) |
| `dev.frame` | The page on the kit: `app:header` (the path, the page action, **Git**, **Deploy**, **Session** and, with an add-on, **Agent**) and the hash router |
| `dev.libs` | Libraries: the library gallery and one library's view with its panels |
| `dev.card` | One control card: name, group chips, description, six facet dots |
| `dev.ctls` | One control's page: control box, facet tabs, commands pane, preview, patch strip |
| `dev.editor` | The CodeMirror 6 editor used by every text pane |
| `dev.preview` | The **static** preview: HTML and CSS in a shadow root, click-to-source |
| `dev.sceneeditor` | The `scene` facet editor (build and play modes) |
| `dev.flowedit3d` | The 3D flow editor, with `flowdoc`, `flowproject`, `flowprims`, `flowlayout`, `flowdebug`, `flownode` |
| `dev.floweditor` | The read-only 2D flow viewer, used when the browser has no WebGL |
| `dev.session` | The notebook drawer |
| `dev.git` | The git panel, and the `dev.git.*` commands |
| `dev.jump` | Development's group in Newbound search (`ui.find.provide`) |
| `dev.toast` | Short status messages |
| `dev.code` | The write API: about 50 commands for libraries, controls, facets, commands, flows, scenes, assets, timers, events, tags, groups, plugins |
| `dev.editcontrol` | Command host for publishing (`get_publish_context`, `publishapp`). Its old page is gone |
| `dev.github` | Command host for `import`, `list`, `update`, `remove`. Its old page is gone |
| `dev.flowstep` | The flow stepper: `run_flow` and the `debug_*` commands |
| `dev.search` | The global text index: `index`, `query`, `status` |
| `dev.libsettings`, `dev.plugins` | Read and save a library's crate settings; list the plugin registry and the declared plugins |

## Routes

| Hash | Screen |
|---|---|
| `#/libs` | The gallery |
| `#/libs/<lib>` | One library |
| `#/ctls/<lib>/<ctlid>` | One control's page. `…/cmd/<name>` or `…/facet/<name>` presses that tab (and command row) once it's drawn, and stops trying after 8 s |
| `#/flow/<lib>/<ctlid>/<cmdid>` | The flow editor: `flowedit3d` when `app.webgl` reports WebGL, else `floweditor` |
| `#/git` | The git panel |

The frame disposes the mounted control page or flow editor on every route change, because the 3D editor holds a WebGL stage and window listeners.

## Saving a facet

1. Opening a tab calls `read_control_facet`, which returns the source and a content hash.
2. **Save control** saves each changed `html`, `css` and `js` facet with one `patch_control_facet` call. The control page computes the smallest exact-match snippet between the last known text and the editor, widens it until it's unique, or else replaces the whole facet (empty `old_snippet`).
3. The call carries the hash as `base`. If the facet changed since, the reply is `stale_base` and the conflict banner appears. **overwrite anyway** re-reads for a fresh hash and replaces the whole facet. **load theirs** stashes the editor text in local storage (`ctls.history.<lib>.<ctlid>`, kind `conflict-stash`, 30 entries) and loads the server copy.
4. Each patch is appended to the control's journal. The strip reads it with `list_control_patches` (40 entries).

↩ on a facet chip calls `patch_control_facet` with `old` and `new` swapped. If the old `new` text isn't found exactly once, nothing is written. Timer and event entries revert by calling `set_timer` / `set_event_handler` with the old fields (or `remove_*` when the entry was a create). Scene entries revert with `write_control_scene`. Command entries revert per `op`: `patch` by the inverse snippet, `imports` and `meta` by setting the old values, `upsert` and delete by re-authoring from the stored records, `create` by `delete_command`.

The `data` facet is read-only. The legacy `three` facet has no tab; its data stays on the record.

## Commands

- **+ new command** calls `upsert_command` with a starter body for the return type (`DataObject::new()`, `return null;`, `return None`, …), or `write_flow_body` with a body whose input bar holds the parameters and whose output bar holds one terminal `a`.
- The code pane reads with `read_command`. A body edit saves with `patch_command_body`; an imports edit with `set_command_imports`; a params or return type change with `upsert_command` (whole body).
- Each of these compiles through `dev.dev.compile` and answers `{status: "err", kind: "compile_error"}` when the code was stored but didn't compile. The pane keeps the new text as its baseline in that case.
- Parameter types: `String`, `Integer`, `Double`, `Float`, `Boolean`, `JSONObject`, `JSONArray`, `Any`. Return types add `File`, `FLAT`, `NULL`.
- `delete_command` removes the command and its implementation record and journals both records, so a delete can be re-authored.

## Flows

- The editor loads the body from the command's flow record and saves it whole with `write_flow_body` (with the base hash). A whole-body write is the unit, because the store re-serializes JSON.
- **run ▸** calls `dev.flowstep.run_flow` on the **saved** body. It goes through the same gate as `app.app.exec` (library check, `check_auth`, parameter casting), then flowlang's own stepper to the end. The reply has the result, the root case path and up to 2,000 events, which the editor replays as an animation.
- **debug ⏯** calls `debug_start` with the editor's current body, then `debug_step`, `debug_state`, `debug_set_breakpoints` and `debug_stop`. Edits are locked while a session is open.
- The `reap_debug_sessions` timer runs `debug_reap` every 5 minutes. It ends sessions idle for 30 minutes.

## Security changes

`set_groups(lib, ctl, cmd, groups)` is the one path for every security change in the page:

- `ctl` empty: the library's `meta.json` (`groups` and `readers`). Loaded libraries are a snapshot, so this applies after a restart.
- `cmd` empty: the control record and its inline data records.
- Otherwise: the command's meta record and its implementation record.

It writes the comma-separated `groups` label and derives the enforced `readers` array from it. Empty means `[]`, which is admins only. The page confirms first, then reads the record back with `app.read` and reports a mismatch. The ⚠ badge appears when the label and the readers differ, or when a command's two records disagree.

`create_control` makes a control with empty readers. `meta` forms use `set_library_meta`, `set_control_meta`, `set_command_meta` and `set_tags`. They never touch groups.

## Publish, step by step

1. **publish** calls `editcontrol.get_publish_context` for the control's `app.properties`, or defaults with the app ID equal to the control name.
2. The panel shows the identity from `get_meta_identity`. `dev.code.init` seeds `runtime/metaidentity` with "Some Dev" on first start; the panel asks for a real name while that default is in place.
3. **publish** calls `editcontrol.publishapp` with the edited fields. It:
   - raises `version` by one and writes `data/<lib>/_APPS/<id>/app.properties` and `runtime/<id>/app.properties`;
   - creates `runtime/<id>/src/html/<id>/index.html` (and `.css`, `.js`) from `runtime/dev/src/html/dev/template.*` if missing;
   - for each library in `libraries` whose content hash changed, raises its `version`, stamps the author into `meta.json`, zips it to `runtime/dev/libraries/<lib>_<version>.zip` with the `zip` program, and writes a signed `<lib>.json` beside it;
   - appends the app ID to `apps` in `config.properties` if it isn't there, then reruns `init_globals`.
4. The reply lists the libraries it packaged.

An app is routable at `/<lib>/` only when the control's name equals its library's name.

## Git

- The registry is `runtime/dev/repos.json`: `name`, `path`, `origin`, `role` (a label only: `library`, `overlay`, `foreign`) and `autocommit`. `dev.code.init` registers the checkout and every `repositories/*` clone at start, with autocommit on.
- Each row calls `repo_state` (with `fetch` on refresh) and draws the chips from it.
- **start branch…** is `start_branch`: fetch, fast-forward the default branch to origin, cut the branch, `push -u`. On the default branch with commits origin lacks, it becomes **carry to branch…** (`carry_branch`).
- **merge → master** is `merge_to_master` (`merge --no-ff`, push, back to the branch). **abandon…** is `abandon_branch`: with a dirty tree it runs `reset --hard` and `clean -fd`, deletes the local branch and keeps origin's copy.
- **⟳ sweep now** and the `autocommit` timer (first after 2 minutes, then every 5) call `autocommit_sweep`: fetch every repo, then on autocommit repos stage, commit and push. It refuses `master` and `main`.
- **⇩ import from git** calls `dev.github.import`: clone to `repositories/<name>`, register, link each `data/<lib>` (and `runtime/<lib>`) into the instance, and activate with `dev.dev.activate_lib`.

## The rename

Development's words changed on Dec 30, 2026: Shelf is **Libraries** (`dev.libs`, `#/libs`, CSS `libs-`), Workbench is a control's page (`dev.ctls`, `#/ctls`, CSS `ctls-`), and Root is **project** on screen (the `meta.json` field stays `root`). `dev.code.rename_control` renamed the two controls, keeping their ids and journals. What still says the old words, on purpose, is migration code: the frame moves an old address (`#/shelf…`, `#/bench/…`) to the new one; `dev.ctls` moves a plugin registered for `target_ctl` `workbench` and `.wb-plugins` to `ctls` and `.ctls-plugins` in this device's `runtime/dev/plugins.json`, once, and mounts it; `dev.ctls` and `dev.session` move this browser's `bench.` keys to the new names, once.

## Search

Development's group in Newbound search matches names in the browser from `app.libs` and each library's `controls` record. From 3 characters on it also calls `dev.search.query` (20 results). The index is one file per library, `runtime/dev/search/<lib>.idx`, built on demand and refreshed when its source files change. Every candidate is checked against the live record, so a hit is always real.

## Plugins

`runtime/dev/plugins.json` maps a name to `{target_lib, target_ctl, plugin_lib, plugin_ctl, selector}`. When the target control is on a page, the plugin control mounts at the selector. `dev.plugins.available` lists controls that declare themselves with a `plugin` facet. Changes apply on the next page load. The control page (`.ctls-plugins`, `.ctls-tab-plugins`) and the session (`.ss-plugins`) have slots. The optional Agent overlay uses them for its chat; core Newbound registers nothing there.

## MCP tools

`newbound mcp` runs a separate process that speaks MCP (JSON-RPC) on stdin and stdout. The repo's `.mcp.json` starts it for a coding session.

- `tools/list` offers every command with a non-empty description in every loaded library, named `<lib>-<ctl>-<cmd>` (for example `dev-code-patch_control_facet`).
- The process makes its own admin session and puts it on every `tools/call`, replacing any `nn_sessionid` the client sends. Calls skip the HTTP permission check: anyone who can start the process is admin.
- It works on the same `data/` folder as the running instance, so its edits are the same journaled edits the page makes.

## Data

| What | Where |
|---|---|
| Libraries | `data/<lib>/`: `meta.json`, records in `data/<lib>/aaaa/bbbb/cccc/dddd/<id>` with attachments (`.html`, `.css`, `.js`, `.rs`, …) beside them |
| Assets | `data/<lib>/_ASSETS/`, served at `/app/asset/<lib>/<name>` |
| Published app | `data/<lib>/_APPS/<id>/app.properties` and `runtime/<id>/` |
| Library archives | `runtime/dev/libraries/<lib>_<version>.zip`, `<lib>.json`, `<lib>.hash` |
| Patch journal | `runtime` library, record `dev_journal_<lib>_<ctlid>`. An old `<ctlid>_patches` record in the library is imported on the first write |
| Meta identity | `runtime` library, record `metaidentity`: `displayname`, `organization` |
| Repo registry | `runtime/dev/repos.json` |
| Plugin registry | `runtime/dev/plugins.json` |
| Search index | `runtime/dev/search/<lib>.idx` |
| Library repos | `repositories/<lib>/`, linked from `data/<lib>` |
| Browser | Local storage: `ctls.preview.mode`, `ctls.preview.w`, `ctls.preview.off`, `ctls.history.<lib>.<ctl>`, `dev.session` (last 40 cells), `dev.session.height`. Values under the old `bench.` names move to these once |

## Over the network

- `dev.dev.lib_info` and `dev.dev.lib_archive` are open to the `update` group, so a peer in `update` or `admin` can download a published library. That's how Applications installs an app from a peer.
- The git panel and the sweeper fetch from and push to each repo's `origin`. **⇩ import from git** clones from the URL given.
- Nothing else leaves the device. No command calls an AI service.

## Security

- The page requires `admin` (`require_groups` in `runtime/dev/src/html/dev/index.html`). Others are sent to `/app/login.html`.
- The `dev` library is open to `anonymous`, but its controls and almost all its commands have empty readers, so only admins reach them.
- Exceptions: `create_control`, `crate_versions`, `hard_reset`, `restart_instance`, `update_crates` and `update_crates_status` list `admin`; `lib_info` and `lib_archive` list `update`.
- `write_asset` rejects `..` and a leading `/` in asset names.
- `newbound mcp` is admin by design, as described above.

## Settings

Development has no keys in `config.properties`. What changes its behavior:

| Setting | Default | Effect |
|---|---|---|
| `autocommit` per repo in `repos.json` | `true` for repos registered at start | The sweeper commits and pushes that repo's branch |
| `cargo.ffi` in a library's `meta.json` | off | Builds the library's crate as a dylib that reloads without a restart |
| `root`, `cargo.crate_types`, `cargo.dependencies` in `meta.json` | `root` empty means `cmd` | Where and how the library's Rust is built |
| Timer `autocommit` (`dev.autocommit`) | 2 min, then every 5 min | Runs `autocommit_sweep` |
| Timer `reap_debug_sessions` | 5 min, then every 5 min | Ends debug sessions idle for 30 minutes |
| Timer `init` (`dev.code.init`) | Once at start | Seeds the meta identity and registers repos |

## Limits and edge cases

- `publishapp` packages libraries with `app.util.zip`: the `zip` program on Linux and macOS, Windows' own `tar.exe` on Windows. Before it writes anything it makes a test archive; if that fails it stops with "Cannot publish: the zip command failed - is 'zip' installed and on the PATH?" and changes nothing. If one library's archive fails later, that library's version and previous package are put back.
- `publishapp` also panics when `runtime/metaidentity` is missing (a known FIXME). `dev.code.init` seeds it, so this only happens if the record is deleted.
- The publish panel says that adding the app to `apps=` is the owner's call, but `publishapp` adds it itself. For a control not named after its library, it adds an app ID that isn't routable.
- The code pane highlights Rust as JavaScript: the editor has no Rust mode.
- The **meta** forms can replace a description but not clear it.
- **run ▸** runs the saved body. Unsaved edits run only under **debug ⏯**.
- The session's confirmation is a name check: a command named `list`, `read`, `get`, `search`, `describe`, `lib_info`, `check`, `current`, `info`, `peers`, `libs`, `apps`, `assets`, `asset` or `lookup`, or starting with one of those plus `_`, runs without it.
- `set_timer` and `set_event_handler` register at once. A short timer really fires on this instance.
- A library made with **New library** starts on the repo's default branch (normally `master`). The sweeper never commits there, so nothing is committed until the work is on another branch. **start branch…** needs an `origin` to cut from.
- `dev.github.update`, `dev.github.remove`, `dev.code.unpublish_app` and `dev.code.move_control` have no button.
- `/dev/github.html` and `/dev/editcontrol.html` are still served but mount controls whose pages were removed, so they show nothing.
- The command reference ([dev.md](../../reference/dev.md)) is behind the store: it lacks `dev.git.after_update`, `dev.git.overlay`, `dev.git.local_only`, `dev.dev.refresh_apps`, `dev.dev.fetch_lib` and `dev.dev.activate_libs`.

## Feature checks

Setup for every check unless it says otherwise: one Newbound instance with security on, signed in as `admin`, a browser with WebGL, `git` and `zip` installed. Use a throwaway library. Automated tests live in `tests/smoke.rs` (S) and `tests/writes.rs` (W).

| ID | Steps | Expected | Test |
|---|---|---|---|
| `DEV-01` | Open `/dev/`; open a library, then a control; click **Development** | The header path follows each step; You is the signed-in person | S `app_pages_are_served` (page only) |
| `DEV-02` | Open `/dev/` as a plain user; call `dev.code.list_libraries` signed out | Sent to sign-in; the call is denied | S `dev_code_read_commands` (commands only) |
| `DEV-03` | Press Ctrl+K; type `sec`, then a word from a command body | Names first, then rows under **in content**; Enter opens the hit on its tab | *none* |
| `DEV-04` | Open `#/ctls/security/<id>/cmd/users` | The control page opens with `users` open in the code pane | *none* |
| `DEV-05` | Open Libraries | One card per library, sorted, with count, version, project and groups | *none* |
| `DEV-06` | Type `zzz` in **Find a library…** | "No libraries match. Try another name or project." | *none* |
| `DEV-07` | **New library** `Bad`, then `doctest`, then `doctest` | Error; library opens; "doctest already exists" | *none* |
| `DEV-08` | Open `security` | Description, security line, cards sorted with facet dots and the legend | *none* |
| `DEV-09` | **New control** `page` in `doctest` | The control page opens; control security reads admin only | *none* |
| `DEV-10` | **delete** a control card, click again | "really delete?", then the card is gone | *none* |
| `DEV-11` | Set a description and tags in **meta**; clear the description | Saved; "desc can't be cleared here" | *none* |
| `DEV-12` | **Write an asset** `a.txt`; **Rename**; **Delete** | Listed with size; renamed; gone | W `dev_code_asset_write_list_delete` (commands only) |
| `DEV-13` | Open **rust settings**; toggle **ffi**; save | `meta.json` has `cargo.ffi: true` | *none* |
| `DEV-14` | **Rebuild now** on a library with a Rust command | Result shown; an error shows the compiler output | *none* |
| `DEV-15` | Open **archive** before and after publishing | "no archive yet", then version and a download link | *none* |
| `DEV-16` | **delete library** on `doctest` with a control, then empty | Refused; then removed | *none* |
| `DEV-17` | **Plugins** → **Add registration** → **custom…** with one field empty | "all six fields are required" | *none* |
| `DEV-18` | Open a control without `css`; press → on the tabs | **css** says "none"; focus moves to the next tab | *none* |
| `DEV-19` | Type in the empty **css** tab; save | The facet is created; **data** can't be typed in | *none* |
| `DEV-20` | Edit **html** and **css**; label; Ctrl+S | Both saved in one go; two chips with the label | *none* |
| `DEV-21` | Open a control in two tabs; save **html** in both | Second tab shows the banner; **load theirs** adds a stash chip | *none* |
| `DEV-22` | ↩ the last chip; edit that text; ↩ an older chip touching it | Reverted as a new chip; then refused | *none* |
| `DEV-23` | Give a control a two-sentence description | First sentence shown; **Details and config** shows the rest | *none* |
| `DEV-24` | Set a control's groups to `anonymous` | "Control security: anonymous (anyone)" | *none* |
| `DEV-25` | Change a command's groups; confirm | Before/after shown; read back; applies without restart | *none* |
| `DEV-26` | **static**; click an element | **html** tab opens and flashes at that line | *none* |
| `DEV-27` | **live**; **↻ reload** | The control runs with its JS; reloads | *none* |
| `DEV-28` | Resize the preview; hide it; reload | Width and hidden state kept | *none* |
| `DEV-29` | **set a timer** every 1 minute; wait; **remove** | Runs each minute; "sure?", then gone | *none* |
| `DEV-30` | **publish** with the default identity; set identity; **publish** | "Some Dev" warning; version line; libraries listed | *none* |
| `DEV-31` | Open **scene**; add a node; save | Facet created; scene shown | *none* |
| `DEV-32` | Open **commands** on `security.security` | One row per command with language, signature, security | S `dev_code_read_commands` (`list_commands`, `read_command` only) |
| `DEV-33` | **+ new command** `bad name`, then `x` with `a: Strng`, then `x` with `a: String` | Name error; type error; created and opened | *none* |
| `DEV-34` | Break a Rust body; save | Compile error shown; reopen shows the stored text | *none* |
| `DEV-35` | Edit a body; **‹ commands** | **Save and go back**, **Discard changes**, **keep editing** | *none* |
| `DEV-36` | **delete** a command; press **Revert** | Gone; restored with body and groups | *none* |
| `DEV-37` | Open a flow command with and without WebGL | 3D editor; 2D viewer | *none* |
| `DEV-38` | Add a node; wire it; Del; undo | Each step applies and undoes | *none* |
| `DEV-39` | Save a flow in two tabs; **revert** an older entry | Conflict choices; new journal entry | *none* |
| `DEV-40` | Edit a flow without saving; **run ▸** | Result of the saved body; "ran the SAVED body" note | *none* |
| `DEV-41` | **debug ⏯**; step over to the end; try to drag a node | Steps advance; editing refused until **stop** | *none* |
| `DEV-42` | **Session**: run `dev.code.list_libraries`, then `dev.code.set_tags` | First runs at once; second asks for the typed name | *none* |
| `DEV-43` | Open **Git** with a dirty repo; click the count | "N uncommitted" chip; the file list | *none* |
| `DEV-44` | In a repo with an `origin`, on `master`: check the buttons; **start branch…** `test` | **merge → master** and **abandon…** off; branch cut and pushed | *none* |
| `DEV-45` | Turn **⟳ auto** on; change a file; **⟳ sweep now** | Committed and pushed; on `master` it's refused | *none* |
| `DEV-46` | **⇩ import from git** with a library repo URL | Cloned to `repositories/`; appears in Libraries after reload | *none* |

Only the commands behind a few of these are tested. The pages have no automated tests.
