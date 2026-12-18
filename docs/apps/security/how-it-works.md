# How Security works

Security is the `security` library's app, served at `/security/`. It edits two things: the `security` flag in `config.properties`, and the user records in `users/`. The access check itself, `check_auth`, runs on every command call and every record read or write.

Commands are listed in [security.md](../../reference/security.md).

## Parts

| Part | What it is |
|---|---|
| `security.security` control | The page: the switch, the two lists and the edit dialog |
| `security.security.users` | Every user record, without passwords |
| `security.security.groups` | Every group any user has, plus `anonymous` |
| `security.security.setuser` | Creates or updates a user |
| `security.security.deleteuser` | Removes a user |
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
- **Delete** asks to confirm, then calls `deleteuser(id)`. The page refuses `admin` before calling.
- The built-in group list and descriptions (`admin`, `update`, `anonymous`) are in the page's JS. A new group exists only in the dialog until **Save** writes it to a user.

## Sessions and sign-in

- Signing in is `app.login` on `/app/login.html`. A session lives in memory under `system.sessions`.
- `security.init` checks sessions every 5 s and removes those idle longer than `sessiontimeoutmillis`, firing `app SESSION_EXPIRE` for each.
- With `basicauth=true` in `config.properties`, valid HTTP Basic credentials count as a signed-in session without a cookie. It's off unless set.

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
- The `admin` user is protected only by the page. `deleteuser` itself doesn't refuse it.

## Limits and edge cases

- Passwords aren't hashed.
- **Save** doesn't check the reply. A failed save closes the dialog with no message.
- A user saved with no groups reads back from its `.properties` file as one empty-string group. The page treats that as no groups.
- Groups are derived from users, so a group nobody has disappears from **Filter by group**.

## Feature checks

Setup for every check unless it says otherwise: one Newbound instance with security on, signed in as `admin`. Automated tests live in `tests/smoke.rs` (S), `tests/writes.rs` (W), `tests/session_expiry.rs` (X), `tests/basic_auth.rs` (B) and `tests/websocket.rs` (WS).

| ID | Steps | Expected | Test |
|---|---|---|---|
| `SEC-01` | Open Security | **Security is on** with its sentence | *none* |
| `SEC-02` | Turn the switch off; open `/app/settings` in a private window | The list is hidden; the private window gets the settings without signing in | *none* |
| `SEC-03` | Turn the switch on again | Applies at once; the private window is denied | *none* |
| `SEC-04` | Add a person; connect a peer | Each appears in its own part with a count | *none* |
| `SEC-05` | Look at a user with no groups | "no groups" | *none* |
| `SEC-06` | Filter by `admin`, then by `anonymous` | Only admins, "1 of 3"-style counts; then users with no groups too | *none* |
| `SEC-07` | Filter by a group nobody in **People** has | "None in this group." | *none* |
| `SEC-08` | Add `Bob`, then `bob` twice | Error for `Bob`; `bob` added; "That user already exists." | *none* |
| `SEC-09` | Add `carol` | **Edit user** opens; `users/carol.properties` has a random password | W `admin_creates_and_deletes_a_user` |
| `SEC-10` | Open `carol`; save with **New password** empty | Stored password unchanged; `security/users` has no password field | *none* |
| `SEC-11` | Open any user | `admin`, `update`, `anonymous` listed first with descriptions | *none* |
| `SEC-12` | **New group** `Team`, then `team`, then `team` again | Error; added and checked; "That group already exists." | *none* |
| `SEC-13` | Open a connected device | **Edit device**, no password field, the Peers note | *none* |
| `SEC-14` | Change `carol`'s name and groups; **Save** | The row shows the new name and groups | *none* |
| `SEC-15` | **Delete** `carol` | Confirmation; after it, `users/carol.properties` is gone | W `admin_creates_and_deletes_a_user` |
| `SEC-16` | **Delete** `admin` | "You can't delete the admin user" | *none* |
| `SEC-17` | Call an admin-only command signed out, and as a plain user | Denied both times | S `admin_only_commands_are_denied_to_anonymous_and_plain_users`, W `only_admin_manages_users`, `records_obey_their_reader_groups`, WS `socket_commands_obey_permissions` |
| `SEC-18` | Sign in; stay idle past the timeout | The session is gone | X `idle_sessions_expire_and_active_ones_survive` |
| `SEC-19` | Start a fresh instance | `users/admin.properties` exists with a random password | *none* |

The access rules are well covered by tests. The page itself has none.
