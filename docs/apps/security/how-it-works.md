# How Security works

Security is the `security` library's app, served at `/security/`. It edits two things: the `security` flag in `config.properties`, and the user records in `users/`. The access check itself, `check_auth`, runs on every command call and every record read or write.

Commands are listed in [security.md](../../reference/security.md).

## Parts

| Part | What it is |
|---|---|
| `security.security` control | The page: the switch, the two tables and the **Edit user** drawer, on the kit (`app:header`, `app.ui`) |
| `security.security.users` | Every user record, without passwords |
| `security.security.groups` | Every group any user has, plus `anonymous` |
| `security.security.setuser` | Creates or updates a user |
| `security.security.deleteuser` | Removes a user and ends that user's sessions |
| `security.security.test_delete_user` | Regression for ending a deleted user's sessions |
| `security.security.current_user` | The signed-in user of this session, without the password |
| `security.security.init` | Loads the users and starts the session sweeper |
| `app.settings` | Reads and writes the `security` flag |

## Who reaches what

`check_auth(lib, id, session, write)` decides each call:

1. With `security` off, everything is allowed.
2. A library that isn't loaded is denied.
3. It takes the library's `readers` and the record's `readers` (or `writers` for a write). A record without that field gets an empty list. A record that doesn't exist uses the library's list.
4. If both lists contain `anonymous`, it's allowed.
5. If the session's user is in `admin`, it's allowed.
6. If one of the user's groups is in both lists, it's allowed.
7. Otherwise it's denied.

So an empty `readers` list means admins only, and a command is open to a group only when both the command and its library list that group.

A connected device is a user whose ID is its UUID. Requests that arrive over the peer link run as that user, with that user's groups.

## The page

- The switch reads `app.settings` and writes the whole settings object back with `security` flipped. `app.settings` saves it to `config.properties` and reruns `init_globals`, so it applies at once.
- The list is `security.users`. An ID of exactly 36 characters is shown under **Connected devices**, anything else under **People**.
- **Add user** calls `setuser(name, name, "", [], null, null, null)`. An empty password on a new record gets a random `secure_id()`.
- **Save** calls `setuser(id, displayname, password, groups, null, null, null)`. An empty password keeps the stored one. `null` for `keepalive`, `address` and `port` leaves a device's connection settings alone.
- The page reads the signed-in user's ID from `security.current_user` when it loads.
- **Save** asks to confirm first when it takes `admin` away from the signed-in account or from the last admin. After taking it from the signed-in account the page goes to `/app/login.html`, because group changes apply to live sessions at once.
- **Delete** opens the kit's inline confirm (`ui.confirmDelete`): type the ID (a device: its display name), then it calls `deleteuser(id)`. It refuses nothing. The words above the confirm add a sentence for the signed-in account and for the last admin. The last admin is the only non-device user in the `admin` group.
- After deleting the signed-in account the page asks `current_user` again. When the session is no longer that user, it goes to `/app/login.html`.
- The built-in group list and descriptions (`admin`, `update`, `status`, `anonymous`) are in the page's JS. A new group exists only in the open drawer until **Save** writes it to a user. Opening the drawer starts with no new groups, so closing it without saving (Cancel, ✕ or Escape) drops the group: the next one doesn't list it, and **New group** takes the name again.
- `status` is for reading counts. An app's moon command for Peers lists it in `readers`, as `app.app.alerts_moon` does.
- A row is a row of the kit's table (`ui.table`; on phones, its list): `click`, Enter and Space open the drawer. Enter in **Add user** and **New group** does the same as the plus button.
- Cancel, ✕ and Escape close the drawer (`ui.drawer`). Nothing is sent.
- The ⓘ next to **New password** is an `app.ui` info button, visible with **Show details** on. It names `users/<id>.properties`, with **Copy**. A device's drawer has no password field, so no ⓘ.
- A failed `app.settings`, `security.groups` or `security.users` reply shows the kit's error state (`ui.state`) in place, with Try again and the reply in its ⓘ. A failed switch change flips back with the reason under it (`ui.sw`). A failed `setuser` on **Save** shows the reason in the drawer, which stays open; the page's copy of the user is left as it was, so the list shows what's stored. A failed **Add user** shows it under the field, the name stays in the box and nothing opens. A failed `deleteuser`, or an answer starting `ERROR:`, shows under the delete confirm. No `alert()` is left.
- A bad or existing name shows under its field through `ui.fieldError` (`role=alert`). The next `input` event clears it.

## Sessions and sign-in

- Signing in is `app.login` on `/app/login.html`. A session lives in memory under `system.sessions`.
- `security.init` checks sessions every 5 s and removes those idle longer than `sessiontimeoutmillis`, firing `app SESSION_EXPIRE` for each.
- With `basicauth=true` in `config.properties`, valid HTTP Basic credentials count as a signed-in session without a cookie. It's off unless set.
- A session holds its own handle to the user record, and `check_auth` reads the groups from that handle. So `setuser` changes a signed-in user's groups at once, and `deleteuser` has to end the sessions itself.

## Deleting a user

`deleteuser(id)` calls `remove_user` in `security.init`, which:

1. removes the user from `system.users` and deletes `users/<id>.properties`;
2. removes every session in `system.sessions` whose `username` is that user, and the user's entry in `system.basic_sessions` (`end_sessions`);
3. fires `app SESSION_EXPIRE` for each removed session, as the sweeper does. `peer.service.session_expire` closes a deleted device's connections on that event.

Sessions that never expire are kept. Only `admin_session` makes those, for `newbound mcp` and the desktop window build.

It answers `OK`, `Not found` for an ID that isn't on record, or a text starting `ERROR:` when the file couldn't be deleted.

`newbound mcp` is its own process with its own users and sessions. A `deleteuser` call there deletes the file, but the running server keeps the user and its sessions in memory until it restarts.

## Having no admin

Nothing refuses to delete or demote the last admin (decided 2026-12-26: warn, don't prevent).

- `load_users` creates `users/admin.properties` with `groups=admin` and a random password whenever that file is missing at start. So a deleted `admin` comes back at the next start.
- Nothing repairs a `users/admin.properties` that exists without `admin` in its `groups`. Unticking `admin` on the user `admin`, with no other admin, is therefore the only state without an admin that survives a restart.
- At start, unless `headless=true`, Newbound opens a browser window with a session for the user `admin` (`app.service.init`; the `webview` build does the same in its own window). The session carries the `admin` user's record, so it has that user's groups. Without the `admin` group it's signed in but not an admin.
- Recovery needs the files: delete `users/admin.properties`, or set `groups=admin` in it, and restart.

## Data

| What | Where |
|---|---|
| Users and devices | `users/<id>.properties`: `displayname`, `password`, `groups`, `id`, and for devices `keepalive`, `address`, `port`, `p2pport`, `publickey`, `key_source` |
| The first admin | `users/admin.properties`, created on first start with `displayname=System Administrator`, `groups=admin` and a random password |
| Security on or off | `security=on` or `off` in `config.properties` (default `on`) |
| Session timeout | `sessiontimeoutmillis` in `config.properties` (`900000`, 15 minutes, in `config.properties_example`) |
| Sessions | Memory only |

Passwords are stored as given, in plain text. `users`, `setuser` and `current_user` strip the password from what they return, so it never reaches a browser.

## Security of this app

- Every `security` command has empty readers: admins only.
- Names, IDs and groups are escaped before they go into the page's HTML.
- No user is protected from deletion, on the page or in `deleteuser`. The page warns for the signed-in account and the last admin; `deleteuser`'s description carries the same warning.

## Limits and edge cases

- Passwords aren't hashed.
- A user saved with no groups reads back from its `.properties` file as one empty-string group. The page treats that as no groups.
- Groups are derived from users, so a group nobody has disappears from **Filter by group**.

## Feature checks

Setup for every check unless it says otherwise: one Newbound instance with security on, signed in as `admin`. Automated tests live in `tests/smoke.rs` (S), `tests/writes.rs` (W), `tests/session_expiry.rs` (X), `tests/basic_auth.rs` (B), `tests/websocket.rs` (WS) and the browser tasks in `tools/kitmove/apps/security.mjs` (K, run with `python3 tools/kitmove/kitmove.py run security`). The full map, with the code behind each feature, is `tools/kitmove/ledgers/security.md`.

| ID | Steps | Expected | Test |
|---|---|---|---|
| `SEC-01` | Open Security | **Security is on** with its sentence | K `page`, `power` |
| `SEC-02` | Turn the switch off; open `/app/settings` in a private window | The list is hidden; the private window gets the settings without signing in | K `power` |
| `SEC-03` | Turn the switch on again | Applies at once; the private window is denied | K `power` |
| `SEC-04` | Add a person; connect a peer | Each appears in its own part with a count | K `page`, `devices` |
| `SEC-05` | Look at a user with no groups | "no groups" | K `page`, `filter` |
| `SEC-06` | Filter by `admin`, then by `anonymous` | Only admins, "1 of 3"-style counts; then users with no groups too | K `filter` |
| `SEC-07` | Filter by a group nobody in **People** has | "None in this group." | K `page`, `filter`; partly: the empty **People** text is not checked |
| `SEC-08` | Add `Bob`, then `bob` twice | Error for `Bob`; `bob` added; "That user already exists." | K `keyboard`, `add-user` |
| `SEC-09` | Add `carol` | **Edit user** opens; `users/carol.properties` has a random password | W `admin_creates_and_deletes_a_user`; K `add-user` |
| `SEC-10` | Open `carol`; save with **New password** empty | Stored password unchanged; `security/users` has no password field | K `open-user`, `edit-save` |
| `SEC-11` | Open any user | `admin`, `update`, `status`, `anonymous` listed first, in that order, with descriptions | K `open-user` |
| `SEC-12` | **New group** `Team`, then `team`, then `team` again | Error; added and checked; "That group already exists." Close without saving: the next drawer doesn't list `team`, and **New group** takes it again | K `edit-save`, `new-group-dropped` |
| `SEC-13` | Open a connected device | **Edit device**, no password field, the Peers note | K `devices` |
| `SEC-14` | Change `carol`'s name and groups; **Save** | The row shows the new name and groups | K `edit-save`; a refused save: K `save-fails` |
| `SEC-15` | **Delete** `carol` | The type-the-name confirm; after it, `users/carol.properties` is gone | W `admin_creates_and_deletes_a_user`; K `delete` |
| `SEC-16` | With a second admin `boss`, sign in as `boss`. **Delete** `admin` and confirm. Then press **Delete** on `boss` | `admin` is deleted with the plain words. For `boss` the words above the confirm name the account you're signed in with and the last admin | W `the_last_admin_can_delete_their_own_account` (server only); K `delete-self` |
| `SEC-17` | Call an admin-only command signed out, and as a plain user | Denied both times | S `admin_only_commands_are_denied_to_anonymous_and_plain_users`, W `only_admin_manages_users`, `records_obey_their_reader_groups`, WS `socket_commands_obey_permissions`; K `signed-out` |
| `SEC-18` | Sign in; stay idle past the timeout | The session is gone | X `idle_sessions_expire_and_active_ones_survive` |
| `SEC-19` | Start a fresh instance | `users/admin.properties` exists with a random password | *none*: by hand. The test sandboxes bring their own admin user, so no task sees a first start |
| `SEC-20` | As the last admin, open your own account, untick `admin`, **Save** | **Remove admin access?** with both warnings; **Cancel** changes nothing | K `admin-loss` |
| `SEC-21` | Sign in as a second admin in another browser; delete that user here | The other browser is denied on its next request. Deleting your own account lands on the sign-in page | W `deleting_a_user_ends_their_sessions`, `the_last_admin_can_delete_their_own_account`; `security.test_delete_user`; K `delete`, `delete-self` |
| `SEC-22` | Tab to a row; press Enter, close, press Space. Type a name in **Add user** and press Enter; do the same in **New group** | **Edit user** opens both times; the name is added | K `keyboard`, `edit-save` |
| `SEC-23` | Turn **Show details** on; open a person; press the ⓘ next to **New password** | The note about the current password, `users/<id>.properties` and **Copy** | K `open-user`; partly: the file name and **Copy** are not checked |
| `SEC-24` | Make `security.users` fail; open Security. Save a display name with a tab in it. Make `security.setuser` fail; **Add user** | The message each time (in place of the list, in the drawer, under the field); the list keeps what's stored; the name stays in **Add user** | K `states`, `save-fails`; partly: a failed settings, groups or switch is not checked |
| `SEC-25` | Change the display name; press ✕. Open again; press Escape; again, Cancel | It closes; the name is unchanged | K `open-user` |
| `SEC-26` | Click a person; click a connected device | **Edit user** or **Edit device** with the name, the ID and the groups checked | K `open-user`, `devices` |
| `SEC-27` | Add `Bob`, then type one more letter | The error is announced, then disappears | K `keyboard`, `add-user` |
| `SEC-28` | Press `?`; press it again; open it and press ✕; open `/security/index.html#help` | Security help opens on the right with this guide, at the part for this page, and closes | K `help-panel` |
