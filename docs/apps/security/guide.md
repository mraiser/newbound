# Security

Security decides who can use this device: the people who sign in, the other Newbound devices connected to it, and what each of them may do.

## What it's for

Every Newbound device is its own server, so it controls who gets in by itself. Security is where you set that up. You turn sign-in on or off, add the people who use this device, and put people and devices into groups. The groups decide which apps and commands each of them can reach.

Your other devices and your friends' devices appear here too, once you connect them in Peers. Giving a device a group here is how you decide what it may do on yours.

## Before you start

- You need to be signed in as an admin.
- The first time Newbound starts, it creates the user `admin` with a random password. You find that password in `users/admin.properties` in the Newbound folder.

## How to use it

### Turn security on or off

The switch at the top shows whether security is on.

- **On** (the default): everyone has to sign in, and each user reaches only what their groups allow.
- **Off**: anyone who can reach this device can use every app and command without signing in. Use this only on a device that nobody else can reach.

The change applies at once. You can only manage users while security is on.

### Find a user or a device

The list has two parts:

- **People**: accounts that sign in to this device. The ID is the username they sign in with.
- **Connected devices**: other Newbound devices connected in the **Peers** app. Their ID is the device's ID.

Each row shows the name, the ID and the groups. To see only the members of one group, choose it in **Filter by group**.

### Add a person

1. Type a username under **Add user**. Use lowercase letters, digits and `_` only.
2. Press the plus button or Enter.
3. The **Edit user** dialog opens. Type a password in **New password**, choose the groups, and press **Save**.

A new user gets a random password until you set one.

### Change a user or a device

Click a row. In the dialog:

- **Display name** is the name shown in lists.
- **New password** sets a new password. Leave it empty to keep the current one. The current password is never shown in the browser. With **Show details** on, the ⓘ next to **New password** names the file it's kept in, with Copy. (Devices have no password field.)
- **Groups** lists the built-in groups first, each with a short explanation, then every other group in use.
- **New group** creates a group and checks its box. It's kept when you press **Save**.

Press **Save** to apply, or ✕ to close without saving.

### Delete a user or a device

Open it and press **Delete**, then confirm. A deleted person can no longer sign in. A deleted device loses the access its groups gave it. This can't be undone. The `admin` user can't be deleted.

To change how a device connects (its address, port or key), use the **Peers** app.

## The groups

| Group | Means |
|---|---|
| `admin` | Full access to everything on this device |
| `update` | Can download library updates from this device |
| `anonymous` | What everyone can reach, even without signing in |
| Any other | Reaches the commands and apps that list this group |

A user with no groups can still reach everything that's open to `anonymous`.

## Features

The switch

- `SEC-01` The switch shows **Security is on** or **Security is off**, with a sentence explaining what that means.
- `SEC-02` With security off, anyone who can reach the device can use every app and command without signing in, and the user list is hidden.
- `SEC-03` Turning the switch on or off applies at once.

The list

- `SEC-04` Users are split into **People** and **Connected devices**, each with a count.
- `SEC-05` Each row shows the display name, the ID and the groups, or "no groups".
- `SEC-06` **Filter by group** shows only that group's members, and the counts read like "2 of 5". Filtering by `anonymous` also shows users with no groups.
- `SEC-07` An empty part says "No people yet. Add one above.", "No devices yet. Pair one in the Peers app." or, when filtered, "None in this group."

Adding and editing

- `SEC-08` **Add user** accepts lowercase letters, digits and `_` only, and refuses a name that already exists.
- `SEC-09` A new user gets a random password, and the **Edit user** dialog opens for it.
- `SEC-10` **New password** left empty keeps the current password. The current password is never sent to the browser.
- `SEC-11` **Groups** always lists `admin`, `update` and `anonymous` first, with an explanation of each.
- `SEC-12` **New group** accepts lowercase letters, digits and `_`, refuses an existing group, and checks the new group's box.
- `SEC-13` A device opens as **Edit device**, without a password field, and with a note that its connection settings are in Peers.
- `SEC-14` **Save** applies the name, password and groups, and the list updates.

Deleting

- `SEC-15` **Delete** asks you to confirm and says it can't be undone.
- `SEC-16` Deleting `admin` is refused with "You can't delete the admin user".

Signing in

- `SEC-17` With security on, a request without a signed-in session gets only what `anonymous` allows. The Newbound pages send you to the sign-in page.
- `SEC-18` A session ends after it has been idle for the time in `sessiontimeoutmillis` (15 minutes in the example config).
- `SEC-19` On first start, Newbound creates `admin` with a random password in `users/admin.properties`.

## Your data

- Users and devices are saved on this device, one file each, in the `users` folder of Newbound: `users/<id>.properties`.
- **Passwords are stored in those files as plain text.** Anyone who can read the Newbound folder can read them. Keep that folder private to your own account on the computer.
- Nothing in Security is sent to other devices.

## What it doesn't do yet

- Passwords aren't hashed. They're plain text in `users/<id>.properties`.
- Only this page stops you from deleting `admin`. The server command itself doesn't check.
- If **Save** fails, the dialog closes without an error message.
- A group exists only while at least one user has it. Remove it from every user and it's gone (except the built-in ones).
- There's no way to sign out every session of one user from here.

## If something goes wrong

| What you see | What to do |
|---|---|
| You don't know the admin password | Open `users/admin.properties` in the Newbound folder on that computer. |
| A user can't open an app | Give them a group the app lists, or `admin`. |
| A device can't do something on yours | Open it under **Connected devices** and give it the group it needs. |
| "User names use lowercase letters, digits and _ only." | Remove capitals, spaces and other characters from the name. |
| The user list is gone | Security is off. Turn the switch on. |
| A change to a user wasn't saved | Open the user again to check. If it's unchanged, sign in again and retry: your session may have ended. |
