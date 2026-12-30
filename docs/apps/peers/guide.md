# Peers

Peers shows the devices your Newbound is connected to, lets you connect new ones, and lets you check and update each one.

## What it's for

A peer is another device running Newbound: another computer of yours, a Raspberry Pi, or a friend's computer. Peers is where those connections live. You can quickly see which devices are reachable, add a new one, check that a connection is really with the device you think it is, and open what each device shares with you.

Connections go directly from device to device. No company server is involved. Each device decides for itself what the other may do, with the groups in the **Security** app.

## Before you start

- Both devices need Newbound running.
- On the same network (for example, the same home Wi-Fi), devices find each other by themselves. Across the internet, both need to be in the same Nebula network (the **Nebula** app), or you need the other device's address and port.
- Adding a connection, and anything marked as admin below, needs you to be signed in as an admin.

## How to use it

### Read the view

Each peer is an orb. Its color says how it's connected:

| Color | Means |
|---|---|
| Green | Direct connection (TCP) |
| Blue | Direct connection (UDP) |
| Yellow | Through another peer (relay) |
| Gray | Not connected |

Three dots next to a peer show how recently it answered: three dots within the last 30 seconds, two within 5 minutes, one if longer ago. The view checks every 10 seconds.

Click an orb to open that peer's panel. Click it again to close the panel. Drag the panel's left edge to make it wider or narrower. Your browser remembers the width.

If your browser can't show 3D, Peers opens in Flat instead (below).

### 3D or Flat

Peers shows your devices two ways. **3D** draws each device as an orb. **Flat** lists them in a table: the same devices, the same panel and the same actions. Switch with the **3D** and **Flat** tabs next to the title. Peers remembers your pick in this browser. You can also set it in ⚙ **Peers settings**, under **View**.

Until you pick, it's **Auto**. Peers opens in Flat in a browser that can't draw 3D, or on a Raspberry Pi or a similar small board, and says so once at the top. On any other computer it opens in 3D, and if 3D is slow there, it asks you once whether to use Flat.

In Flat, each row is one device:

| Column | Shows |
|---|---|
| Name | The device's name. With **Show details** on, its ID under it |
| Status | **Online**, **Waiting for first connection** (added, but never connected yet) or **Offline** |
| Connection | **Direct**, **Direct · UDP** or **Relay** |
| Activity | What the device has going on, in words: alerts, unread chats, a camera recording, jobs, free disk space. In 3D, these are the moons around its orb |
| Latency | How long it takes to answer |
| Last check | When it last answered |

Click a row to open that device's panel, and click it again to close it. Click a column's name to sort by it. **Find a peer** and the group list narrow the table.

Point at a row and press **⋯** for quick actions: **Chat** and **Open in Atlas** (when that app is on this device), **Update crates…**, **Restart instance…**, and turning **Stay connected** on or off. **Hard reset** stays in the panel.

Nothing draws in 3D while Flat shows, so it stays light on a slow computer. Adding `?view=list` to the address opens Flat for that visit.

### Connect a device on the same network

1. Press the **Add connection** button (the person with a plus) at the bottom left.
2. The **On this network** tab lists the Newbound devices found on your network that aren't connected yet. Other Newbound copies on this same computer are marked **This computer**.
3. Click the device. The **Connect** tab opens with its details filled in.
4. Choose a group in **Group**. The group decides what this device may do on yours.
5. Press **Add connection**.

### Connect a device that isn't on your network

1. On the other device, open Peers and press the copy button at the bottom left. It copies that device's connection info: its name, ID, public key, address and port.
2. Send that text to yourself in any way you like.
3. On your device, press **Add connection** and open the **Connect** tab.
4. Paste the text into **Connection info**. Every field fills in, including the key.
5. Choose a group and press **Add connection**.

You can also type the fields yourself. **Device ID** is required. **Public key**, **Address** and **Port** are optional, but without a key, the first device that answers with that ID is trusted. Pasting the connection info avoids that.

Leave **Keep connected** on if you want Newbound to reconnect to this device by itself.

### Check a peer

The **Info** tab of a peer's panel shows:

- **Address**, and, with **Show details** on, the **P2P port** and **Web port**. Press the arrow beside it (**Show all addresses**) to see every address the peer has.
- **Encryption**: how the connection is encrypted. **Post-quantum** is the strongest. **Legacy** means the other device runs an old version of Newbound: update Newbound on it.
- **They give you**: the groups this peer gives you, and **You give them**: the groups you give this peer. You change the second one in the **Security** app.
- **Public key**, with a copy button and a label that says how the key was confirmed, and, with **Show details** on, the **Peer ID**.

To be sure a connection is with the right device, compare the public key here with the key that device shows for itself. If they match, press **Mark verified**. If you no longer trust the key, press **Forget key**: its connections close, and the next contact counts as a first contact again.

**Stay connected** turns automatic reconnection on or off for this peer.

### Open what a peer shares

The **Dashboard** tab shows the tiles the peer shares, for example a **Call** tile or a camera. Everyone who opens this peer sees the same dashboard, because the peer stores it.

If you're an admin on that peer, you can change its dashboard:

- ⋯ → **Add control…** lists the tiles its apps offer. Pick one to add it.
- **Edit** lets you remove tiles. Each removal asks you to confirm.

### Update your peers

When you have a newer version of a library that a peer also has, you can send it the update.

- For one peer: its panel lists the libraries you can update, each with a checkbox. Untick any you want to leave; the button says how many go, for example **Update 2**.
- For several peers: press **Update all** (the upload button) at the bottom left. It lists every connected peer with the libraries that are older than yours, each with a checkbox. Tick the peers you want and press **Update 1 peer** (it counts them).

Each library says **Updated** when it's done, or shows an error with **Retry**. When your copy of a library and the peer's were published by different people (a **different publisher**), it starts unticked and says in plain words whose copy the peer has and whose would replace it. Ticking it asks once, "Replace the Mac's Automations (Alex's) with Marc's v6?": **Yes, include it** or **Keep it out**. The summary names anything left out. With **Show details** on, its ⓘ shows the publishers' device IDs and keys.

If you're an admin on a peer, its **Info** tab also has **Platform** (with **Show details** on), where you can update its flowlang and ndata versions (**Update crates**), reinstall it (**Hard reset…**) or restart it. Each one asks you to confirm.

## Features

The view

- `PEERS-01` Each peer is an orb whose color shows the connection: green for TCP, blue for UDP, yellow for relay, gray for not connected.
- `PEERS-02` Three dots show how recently a peer answered: three within 30 seconds, two within 5 minutes, one if longer ago, none when it's not connected.
- `PEERS-03` Clicking an orb opens that peer's panel. Clicking it again closes the panel.
- `PEERS-04` Without 3D support, or with `?view=list` in the address, Peers opens in Flat: a table of the devices with their status, connection, activity, latency and last check.
- `PEERS-05` 3D and Flat check the peers every 10 seconds.
- `PEERS-06` Dragging the panel's left edge changes its width, between 360 pixels and 90% of the window. The browser remembers it.
- `PEERS-34` The **3D** and **Flat** tabs switch the view. The pick is kept in this browser, and the toast after it has **Undo**.
- `PEERS-35` Until you pick, **Auto** opens Flat without 3D support or on a small ARM board, and says so once (**Try 3D** where 3D can draw); anywhere else it opens 3D, and asks once (**Use Flat** / **Keep 3D**) when 3D draws under 24 frames a second in its first seconds.
- `PEERS-36` Flat is a table: Name (with its ID under it when **Show details** is on), Status, Connection, Activity, Latency and Last check. Name, Status and Latency sort; **Find a peer** and the group list narrow it. Clicking a row opens the same panel an orb opens.
- `PEERS-37` A row's **⋯** has **Chat** and **Open in Atlas** (when those apps are on this device), **Update crates…** and **Restart instance…** (each asks first), and **Turn on** or **Turn off Stay connected**. An offline row has only Stay connected.
- `PEERS-38` ⚙ **Peers settings** → **View** sets Auto, 3D or Flat: the same choice as the tabs.
- `PEERS-39` Nothing draws in 3D while Flat shows.

This device

- `PEERS-07` The bottom left shows this device's name, ID, P2P port and HTTP port.
- `PEERS-08` The copy button copies this device's connection info and says "Connection info copied." If the key isn't ready yet, it says to restart Newbound to include it.

Adding a connection

- `PEERS-09` The **On this network** tab lists Newbound devices seen on the network in the last 30 seconds that aren't connected yet. Copies on this computer are marked **This computer**.
- `PEERS-10` Clicking a device in **On this network** fills in the **Manual** tab.
- `PEERS-11` Pasting connection info fills every field. Text that isn't connection info shows an error.
- `PEERS-12` **Add connection** refuses a device ID that isn't in the form 8-4-4-4-12, a key that isn't 64 hex digits, and this device's own ID.
- `PEERS-13` With no key given, a warning explains that the first device to answer with that ID is trusted.
- `PEERS-14` **Add connection** saves the device as a user in the group chosen on that tab, with **Keep connected** as set, and connects to it.

A peer's panel

- `PEERS-15` **Info** shows the peer's address and all its known addresses; with **Show details**, its P2P port and its web port.
- `PEERS-16` **Encryption** shows each connection's encryption: **Post-quantum**, **Classical**, **Upgrading…** or **Legacy**, with a note for legacy.
- `PEERS-17` **Info** shows the groups the peer gives you and the groups you give the peer.
- `PEERS-18` **Peer ID** (with **Show details**) and **Public key** have copy buttons. The key's label is **Verified**, **Entered by hand**, **Vouched by** a peer, **Unverified**, **No key yet** or **Key conflict**.
- `PEERS-19` **Mark verified** and **Forget key** each ask you to confirm. Forgetting a key closes the peer's connections.
- `PEERS-20` **Stay connected** turns automatic reconnection on or off.
- `PEERS-21` When you have newer versions of the peer's libraries, the panel lists them, each with a checkbox, and a button that counts what it will update (**Update 2**), with **Hide**.
- `PEERS-22` An admin on the peer sees **Platform** with **Show details** on, with **Update crates**, **Hard reset…** and **Restart instance**. Each asks to confirm.

Dashboard

- `PEERS-23` **Dashboard** shows the tiles the peer shares, the same for everyone who opens it.
- `PEERS-24` A peer with no tiles shows "*name* hasn't shared any controls yet."
- `PEERS-25` An admin on the peer can add tiles with ⋯ → **Add control…** and remove them with **Edit**, after confirming.
- `PEERS-26` If the dashboard changed on the peer while you edited, Peers says "The dashboard changed. Refreshed it; try again."
- `PEERS-27` ⋯ → **Refresh** reloads the panel.

Updating peers

- `PEERS-28` **Update all** lists each connected peer with the libraries and engine versions that are older than yours, each with a checkbox, and **Update 1 peer** (it counts the ticked peers) sends the ticked ones.
- `PEERS-29` A library this device has no package for is marked **not packaged here** and isn't sent.
- `PEERS-30` A library from a different publisher starts unticked and says whose copy the peer has and whose would replace it, by name (a device that isn't a peer by the first 8 characters of its ID). Ticking it asks once, in place, before it's included; the publishers' IDs and keys are in its ⓘ.
- `PEERS-31` Each library says **Updated** or shows an error with **Retry**, and each peer ends with a summary such as "2 updated. Left out: automations." It never says everything was updated when one was left out.
- `PEERS-32` With nothing to update, the dialog says "All connected peers are up to date".

Help

- `PEERS-33` `?` opens **Peers help** on the right, with this guide, and the buttons at the top right move clear of it. `?` again, ✕ or Escape closes it; so does the `?` key when you aren't typing. Opening it closes a peer's panel. The address `#help` opens it.

## Your data

- Connections go directly between your devices. No outside server is involved.
- Each peer is saved on this device as a user record in the `users` folder of Newbound, with its group, address, port, keep-alive setting and public key.
- The panel width is saved in this browser.
- Copying your connection info puts your device's name, ID, public key, address and port on the clipboard. None of it is secret, but share it only with the person you want to connect with.

## What it doesn't do yet

- The panel covers the right side of the view. To click an orb under it, drag the view first.
- **On this network** only finds devices on the same local network.
- Updates go one way: you send your newer libraries to a peer. A peer's newer libraries aren't offered to you here.
- A different publisher is a question, not a block: you can still include the update.

## If something goes wrong

| What you see | What to do |
|---|---|
| A peer stays gray | Turn on **Stay connected** in its panel. Check that it's running and on the same network, or in the same Nebula network. |
| The device isn't in the **LAN** tab | It's on another network, or it hasn't announced itself in the last 30 seconds. Use the copy button on that device and paste the text in **Connect**. |
| **Key conflict** | Another peer reports a different key for this device. Compare the key on the device itself, then press **Mark verified** or **Forget key**. |
| "Copied, but without a public key" | Restart Newbound, then copy again. |
| **Encryption** says **Legacy** | Update Newbound on that peer. The connection upgrades by itself. |
| The 3D view is empty, or slow | Press the **Flat** tab. |
| No **Add Control**, **Edit** or **Platform** | You're not an admin on that peer. Its owner sets your groups in their **Security** app. |
| "not packaged here" | Publish that library from the **Development** app on this device, then try again. |
