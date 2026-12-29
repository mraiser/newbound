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

Each row shows the name with the ID under it, and the groups. The **Name · ID** header sorts by either. Click a row to change it, or reach it with Tab and press Enter or Space. To see only the members of one group, choose it in **Filter by group**.

### Add a person

1. Type a username under **Add user**. Use lowercase letters, digits and `_` only.
2. Press the plus button or Enter.
3. **Edit user** opens on the right. Type a password in **New password**, choose the groups, and press **Save**.

A new user gets a random password until you set one.

### Change a user or a device

Click a row. It opens on the right, beside the list:

- **Display name** is the name shown in lists.
- **New password** sets a new password. Leave it empty to keep the current one. The current password is never shown in the browser. With **Show details** on, the ⓘ next to **New password** names the file it's kept in, with Copy. (Devices have no password field.)
- **Groups** lists the built-in groups first, each with a short explanation, then every other group in use.
- **New group** creates a group and checks its box when you press its plus button or Enter. The group is kept when you press **Save**. Close it without saving and the group is gone.

Press **Save** to apply, or press **Cancel**, ✕ or the Escape key to close without saving. If a save fails, the reason shows above **Delete** and what you typed stays, so you can fix it and press **Save** again.

### Delete a user or a device

Open it and press **Delete**. What it removes shows above a box: type the user's ID (for a device, its name) and press **Delete** again, or press **Cancel**. A deleted person can no longer sign in, and is signed out everywhere at once. A deleted device loses the access its groups gave it, and its connections are closed. This can't be undone.

Nothing is refused, but the words above that box warn you in two cases:

- **Your own account.** It says you're deleting the account you're signed in with. After it's deleted you're signed out and land on the sign-in page.
- **The last admin.** It says nobody will be able to sign in to manage this device, and that getting an admin back needs access to this machine's files.

The user named `admin` is deleted like any other, with the same warnings.

**Save** gives the same warnings when you untick `admin` on your own account or on the last admin.

### Having no admin

Security lets you remove every admin. What happens next depends on how you did it.

- **You deleted the last admin.** Nobody can sign in as an admin until Newbound restarts. If the user `admin` was among the deleted, the next start creates it again, in the `admin` group, with a new random password in `users/admin.properties`. So deleting never leaves a device without an admin for longer than one restart, unless `admin` still exists without the group (next point).
- **You unticked `admin` on the user `admin` and saved**, and no other person is in the `admin` group. This is the only way to have no admin on purpose, and it lasts across restarts: the user `admin` still exists, so nothing recreates it.

Even then, when Newbound starts on a computer with a screen (not `headless=true`), it opens a window signed in as the user `admin`. That window has the groups `admin` has. If you unticked `admin` there, the window is signed in but can't manage the device.

To get an admin back you need the Newbound folder on that computer:

1. Stop Newbound.
2. Either delete `users/admin.properties`, or open it and set the line `groups=admin`.
3. Start Newbound. If you deleted the file, the new password is in the new `users/admin.properties`.

To change how a device connects (its address, port or key), use the **Peers** app.

### Help

`?` in the title bar opens **Security help** on the right. For now it says the documentation is a work in progress: each app's guide will show there once it ships with the app and opens offline.

## The groups

| Group | Means |
|---|---|
| `admin` | Full access to everything on this device |
| `update` | Can download library updates from this device |
| `status` | Can see counts about this device in Peers, such as alerts waiting. Never what they are |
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
- `SEC-05` Each row shows the display name with the ID under it, and the groups, or "no groups". The list sorts by name or by ID.
- `SEC-06` **Filter by group** shows only that group's members, and the counts read like "2 of 5". Filtering by `anonymous` also shows users with no groups.
- `SEC-07` An empty part says "No people yet. Add one above.", "No devices yet. Pair one in the Peers app." or, when filtered, "None in this group."
- `SEC-22` With the keyboard, Enter or Space opens a row, and Enter in **Add user** or **New group** adds the name.

Adding and editing

- `SEC-08` **Add user** accepts lowercase letters, digits and `_` only, and refuses a name that already exists.
- `SEC-09` A new user gets a random password, and **Edit user** opens for it.
- `SEC-10` **New password** left empty keeps the current password. The current password is never sent to the browser.
- `SEC-11` **Groups** always lists `admin`, `update`, `status` and `anonymous` first, with an explanation of each.
- `SEC-12` **New group** accepts lowercase letters, digits and `_`, refuses an existing group, and checks the new group's box. Closing **Edit user** without saving drops the group.
- `SEC-13` A device opens as **Edit device**, without a password field, and with a note that its connection settings are in Peers.
- `SEC-14` **Save** applies the name, password and groups, and the list updates.
- `SEC-23` With **Show details** on, the ⓘ next to **New password** says that the current password is never shown, and names the user's password file with a **Copy** button.
- `SEC-25` **Cancel**, ✕ or the Escape key closes **Edit user** without saving.
- `SEC-26` Clicking a row opens **Edit user** (or **Edit device**) with the display name, the ID and the user's groups checked.

Errors

- `SEC-24` If Security can't read the settings, the groups or the users, it says so in their place, with **Try again**. A switch that can't change flips back and says why under it. A failed **Save** says why in **Edit user**, which stays open, and the list still shows what's stored; a failed **Add user** says why under the field, and the name stays in the box. A failed delete says why under its box.
- `SEC-27` An error under **Add user** or **New group** is read aloud by screen readers, and it disappears when you type again.

Deleting

- `SEC-15` **Delete** asks you to type the user's ID (a device's name) to confirm, and says it can't be undone.
- `SEC-16` Nothing is refused, `admin` included. The words above the confirm say so when you delete the account you're signed in with, and when you delete the last person in the `admin` group.
- `SEC-20` **Save** asks you to confirm when it takes `admin` away from your own account or from the last admin.
- `SEC-21` A deleted user is signed out everywhere at once. If you delete your own account, you land on the sign-in page.

Help

- `SEC-28` `?` opens **Security help** on the right; `?` again, ✕ or Escape closes it. The address `#help` opens it.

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
- Nothing stops you from deleting or demoting the last admin. The page warns; a direct `deleteuser` or `setuser` call doesn't (the warning is in `deleteuser`'s description).
- A person is the last admin when no other person is in the `admin` group. Devices in the `admin` group don't count.
- A group exists only while at least one user has it. Remove it from every user and it's gone (except the built-in ones).
- There's no way to sign out every session of one user from here, short of deleting the user.

## If something goes wrong

| What you see | What to do |
|---|---|
| You don't know the admin password | Open `users/admin.properties` in the Newbound folder on that computer. |
| Nobody can sign in as an admin | See **Having no admin** above: fix or delete `users/admin.properties` on that computer and restart. |
| A user can't open an app | Give them a group the app lists, or `admin`. |
| A device can't do something on yours | Open it under **Connected devices** and give it the group it needs. |
| "User names use lowercase letters, digits and _ only." | Remove capitals, spaces and other characters from the name. |
| The user list is gone | Security is off. Turn the switch on. |
| "The list didn't load" or a red message | Security couldn't read or change something. The message gives the reason. Press **Try again**, or reload the page. |
| A change to a user wasn't saved | Open the user again to check. If it's unchanged, sign in again and retry: your session may have ended. |
