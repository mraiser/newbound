# Rolling back an app after a kit move

A kit move ends with the app published again. If the published version turns
out wrong, every device must get the last good version back. Two facts decide
how:

1. **Publish deletes the previous package.** `dev.editcontrol.publishapp`
   removes `runtime/dev/libraries/<lib>_<v-1>.zip` when it writes
   `<lib>_<v>.zip`. The last good package exists only if someone keeps it
   before the move's publish.
2. **Peers only take a higher version.** A device on the bad version `v` is
   offered an update only when the library's version is above `v`. So a
   rollback is the old content published as a **new** version, `v+1`. Never
   the old package under its old number, and never a `git revert` that also
   takes `meta.json` back: Publish then counts up from the old number, lands
   on `v` again, and the devices that took the bad version are never offered
   the fix.

`python3 tools/kitmove/rollback.py drill` proves both on sandboxes, with two
peers inside a private network (see "Tried on a sandbox" below).

## Before the move's publish: keep the last good version

On the device that publishes the app (the same device and author as every
earlier publish of it, or peers flag the update as "different publisher"):

1. Check that the published package matches the store:
   `dev.dev.publish_state` with `libs` = the app's `libraries` line must say
   `clean` for each library.
2. Copy the package for each library of the app:
   `runtime/dev/libraries/<lib>_<v>.zip`, `<lib>.json` and `<lib>.hash`,
   into a folder of its own outside the repo (`<app>-v<v>/`).
3. Write down the commit that holds that version of the store:
   `git rev-parse HEAD` in the repo that holds `data/<lib>` (this repo for
   the core apps, the app's own repo for a side app), into
   `commit.txt` in the same folder.

## If the published move is wrong: roll back

1. On a branch from the default branch, revert the move's content but keep
   the version files where they are now:

   ```bash
   git revert --no-commit <the move's commit or merge>
   git checkout <the bad publish's commit> -- data/<lib>/meta.json data/<lib>/version.txt
   git commit -m "Roll back <app> to the content of <good commit>"
   ```

   For a merge commit, add `-m 1` to `git revert`. Nothing is edited by hand:
   both steps are git restoring files from commits.
2. The pull request goes through the usual review and merge of the repo
   it belongs to.
3. Pull it onto the publishing device, then **Publish** the app. The
   version goes from `v` to `v+1`.
4. Check before telling every device:
   - `dev.dev.publish_state` says `clean`;
   - the new package matches the kept one file for file, except
     `meta.json`, `version.txt` and the app's `version=` line
     (`rollback.py` has the comparison: `files()` against `zip_files()`);
   - on one test peer: Peers → Update all offers `<lib> v(v+1)`,
     and after it the app is the good one.
5. Then Update all everywhere else.

The kit itself (`app.ui`, `app:header`, the tokens) lives in the `app`
library: a broken kit change rolls back the same way, for `app`.

## Tried on a sandbox (2026-12-28)

`rollback.py drill`, two paired sandboxes A and B inside `unshare -rn`, a test
app `kmroll` published from A and installed on B:

| Pass | Good | Bad (B took it) | After the rollback on A | B after |
|---|---|---|---|---|
| plain `git revert` | v2 | v3, page "broken move" | v3 again (meta.json went back to 2) | not offered: stays on v3, "broken move" |
| revert, keep the version files | v2 | v3, page "broken move" | v4 | offered, takes v4, "good page"; its library matches the kept v2 package file for file |

Publish deleted `kmroll_2.zip` in both passes, so the kept copy was the only
one left.
