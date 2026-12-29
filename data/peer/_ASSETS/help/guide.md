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

If your browser can't show 3D, Peers shows a plain list instead, with the same dots, the connection type and the time of the last check. You can also ask for the list by adding `?view=list` to the address.

### Connect a device on the same network

1. Press the **Add connection** button (the person with a plus) at the bottom left.
2. The **LAN** tab lists the Newbound devices found on your network that aren't connected yet. Other Newbound copies on this same computer are marked **this machine**.
3. Click the device. The **Connect** tab opens with its details filled in.
4. Choose a group in **Select Group**. The group decides what this device may do on yours.
5. Press **Add Connection**.

### Connect a device that isn't on your network

1. On the other device, open Peers and press the copy button at the bottom left. It copies that device's connection info: its name, ID, public key, address and port.
2. Send that text to yourself in any way you like.
3. On your device, press **Add connection** and open the **Connect** tab.
4. Paste the text into **Connection info**. Every field fills in, including the key.
5. Choose a group and press **Add Connection**.

You can also type the fields yourself. **Device UUID** is required. **Public Key**, **IP Address** and **Port Number** are optional, but without a key, the first device that answers with that ID is trusted. Pasting the connection info avoids that.

Leave **Keep Connection Alive** on if you want Newbound to reconnect to this device by itself.

### Check a peer

The **Info** tab of a peer's panel shows:

- **IP Address**, and the **P2P Port** and **HTTP Port**. Press ⋯ (**Show all addresses**) to see every address the peer has.
- **Encryption**: how the connection is encrypted. **Post-quantum** is the strongest. **Legacy** means the other device runs an old version of Newbound: update Newbound on it.
- The groups this peer gives you (key icon) and the groups you give this peer (lock icon). You change the second one in the **Security** app.
- **Peer ID** and **Public Key**, with copy buttons, and a label that says how the key was confirmed.

To be sure a connection is with the right device, compare the public key here with the key that device shows for itself. If they match, press **Mark verified**. If you no longer trust the key, press **Forget key**: its connections close, and the next contact counts as a first contact again.

**Stay connected** turns automatic reconnection on or off for this peer.

### Open what a peer shares

The **Dashboard** tab shows the tiles the peer shares, for example a **Call** tile or a camera. Everyone who opens this peer sees the same dashboard, because the peer stores it.

If you're an admin on that peer, you can change its dashboard:

- ⋮ → **Add Control** lists the tiles its apps offer. Pick one to add it.
- **Edit** lets you remove tiles. Each removal asks you to confirm.

### Update your peers

When you have a newer version of a library that a peer also has, you can send it the update.

- For one peer: its panel lists the libraries you can update, with **Update All**.
- For several peers: press **Update peers** (the upload button) at the bottom left. It lists every connected peer with the libraries that are older than yours. Choose the ones you want and press **Update Selected Peers**.

Each library shows ✓ when it's done, or an error with **Retry**. If a library was written by a different author on each side, it starts unselected with a warning. Click it to include it.

If you're an admin on a peer, its **Info** tab also has **Platform**, where you can update its flowlang and ndata versions, reinstall it (**Hard Reset**) or restart it. Each one asks you to confirm.

## Features

The view

- `PEERS-01` Each peer is an orb whose color shows the connection: green for TCP, blue for UDP, yellow for relay, gray for not connected.
- `PEERS-02` Three dots show how recently a peer answered: three within 30 seconds, two within 5 minutes, one if longer ago, none when it's not connected.
- `PEERS-03` Clicking an orb opens that peer's panel. Clicking it again closes the panel.
- `PEERS-04` Without 3D support, or with `?view=list` in the address, Peers shows a list with the dots, the connection type and the last check.
- `PEERS-05` The view and the list check the peers every 10 seconds.
- `PEERS-06` Dragging the panel's left edge changes its width, between 360 pixels and 90% of the window. The browser remembers it.

This device

- `PEERS-07` The bottom left shows this device's name, ID, P2P port and HTTP port.
- `PEERS-08` The copy button copies this device's connection info and says "Connection info copied." If the key isn't ready yet, it says to restart Newbound to include it.

Adding a connection

- `PEERS-09` The **LAN** tab lists Newbound devices seen on the network in the last 30 seconds that aren't connected yet. Copies on this computer are marked **this machine**.
- `PEERS-10` Clicking a device in **LAN** fills in the **Connect** tab.
- `PEERS-11` Pasting connection info fills every field. Text that isn't connection info shows an error.
- `PEERS-12` **Add Connection** refuses a device ID that isn't in the form 8-4-4-4-12, a key that isn't 64 hex digits, and this device's own ID.
- `PEERS-13` With no key given, a warning explains that the first device to answer with that ID is trusted.
- `PEERS-14` **Add Connection** saves the device as a user in the chosen group, with **Keep Connection Alive** as set, and connects to it.

A peer's panel

- `PEERS-15` **Info** shows the peer's IP address, all its known addresses, its P2P port and its HTTP port.
- `PEERS-16` **Encryption** shows each connection's encryption: **Post-quantum**, **Classical**, **Upgrading…** or **Legacy**, with a note for legacy.
- `PEERS-17` **Info** shows the groups the peer gives you and the groups you give the peer.
- `PEERS-18` **Peer ID** and **Public Key** have copy buttons. The key's label is **Verified**, **Entered by hand**, **Vouched by** a peer, **Unverified**, **No key yet** or **Key conflict**.
- `PEERS-19` **Mark verified** and **Forget key** each ask you to confirm. Forgetting a key closes the peer's connections.
- `PEERS-20` **Stay connected** turns automatic reconnection on or off.
- `PEERS-21` When you have newer versions of the peer's libraries, the panel lists them with **Update All** and **Cancel**.
- `PEERS-22` An admin on the peer sees **Platform**, with **Update Crates**, **Hard Reset** and **Restart Instance**. Each asks to confirm.

Dashboard

- `PEERS-23` **Dashboard** shows the tiles the peer shares, the same for everyone who opens it.
- `PEERS-24` A peer with no tiles shows "*name* hasn't shared any controls yet."
- `PEERS-25` An admin on the peer can add tiles with ⋮ → **Add Control** and remove them with **Edit**, after confirming.
- `PEERS-26` If the dashboard changed on the peer while you edited, Peers says "The dashboard changed. Refreshed it; try again."
- `PEERS-27` ⋮ → **Refresh** reloads the panel.

Updating peers

- `PEERS-28` **Update peers** lists each connected peer with the libraries and engine versions that are older than yours, and **Update Selected Peers** sends the chosen ones.
- `PEERS-29` A library this device has no package for is marked **not packaged here** and isn't sent.
- `PEERS-30` A library by a different author starts unselected with a warning. Clicking it includes it.
- `PEERS-31` Each library shows ✓ or an error with **Retry**, and each peer ends with a summary such as "All updated" or "Nothing to update".
- `PEERS-32` With nothing to update, the dialog says "All connected peers are up to date".

## Your data

- Connections go directly between your devices. No outside server is involved.
- Each peer is saved on this device as a user record in the `users` folder of Newbound, with its group, address, port, keep-alive setting and public key.
- The panel width is saved in this browser.
- Copying your connection info puts your device's name, ID, public key, address and port on the clipboard. None of it is secret, but share it only with the person you want to connect with.

## What it doesn't do yet

- ⋮ → **Control Settings** and ⋮ → **Restart Services** do nothing yet.
- The panel covers the right side of the view. To click an orb under it, drag the view first.
- **LAN** only finds devices on the same local network.
- Updates go one way: you send your newer libraries to a peer. A peer's newer libraries aren't offered to you here.
- A different author is a warning, not a block.

## If something goes wrong

| What you see | What to do |
|---|---|
| A peer stays gray | Turn on **Stay connected** in its panel. Check that it's running and on the same network, or in the same Nebula network. |
| The device isn't in the **LAN** tab | It's on another network, or it hasn't announced itself in the last 30 seconds. Use the copy button on that device and paste the text in **Connect**. |
| **Key conflict** | Another peer reports a different key for this device. Compare the key on the device itself, then press **Mark verified** or **Forget key**. |
| "Copied, but without a public key" | Restart Newbound, then copy again. |
| **Encryption** says **Legacy** | Update Newbound on that peer. The connection upgrades by itself. |
| The 3D view is empty | Add `?view=list` to the address to use the list. |
| No **Add Control**, **Edit** or **Platform** | You're not an admin on that peer. Its owner sets your groups in their **Security** app. |
| "not packaged here" | Publish that library from the **Development** app on this device, then try again. |
