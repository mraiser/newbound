# How Peers works

Peers is the `peer` library's app, served at `/peer/`. A peer is a user record in the `security` library whose ID is the other device's UUID. The `peer.service` side keeps links to those users open (TCP, UDP or a relay through a third peer), encrypts them, and forwards requests over them. The page draws that state, adds and checks connections, and runs updates on other devices through `/peer/remote/<uuid>/<lib>/<cmd>`.

Commands are listed in [peer.md](../../reference/peer.md). A few newer ones (`peer_key`, `connect_back`, `connection_status`) aren't in the reference yet.

## Parts

| Control | What it is |
|---|---|
| `peer.peer` | The page: data feed, local device box, **Add Connection**, **Update Peers**, the 3D / Flat switch and the Flat table (`ui.table`). Its scene facet is the 3D view, run in the page by the stock player, mounted only while 3D shows |
| `peer.peer_model` | One orb: physics, tint and label |
| `peer.headsup` | The panel for one peer: **Info** and **Dashboard** tabs |
| `peer.peer_select` | A peer picker other apps embed |
| `peer.service` | The link layer: listeners, connections, discovery, maintenance |

`document.body.peerstatus(p)` is the one place a peer's state is decided, so the orb tint, the panel dots and the list agree:

| Kind | When | Color |
|---|---|---|
| `tcp` | `p.tcp` | `#54c069` |
| `udp` | `p.udp`, no TCP | `#5186c2` |
| `relay` | `p.relay` or `p.connected`, no direct link | `#d0b443` |
| `down` | otherwise | `#9e9e9e` |

Dots: 3 if `last_contact` is within 30 s, 2 within 5 min, 1 otherwise, 0 when `down`. The page rereads `peer.peers` every 10 s.

Help (`?`) is the kit's help panel (`ui.help`), reading this guide and this page from the `peer` library's `_ASSETS/help/`, where they're copies of `docs/apps/peers/`. Peers mounts it with `onOpen`, which closes a peer's panel and the moon settings first, and moves its right plate clear of the panel with the kit's `--beside-edge`.

## Adding a connection

1. **LAN** reads `peer.discovery`: entries heard in the last 30 s, minus existing peers and this device. Loopback addresses are other instances on this computer and get the **this machine** chip.
2. **Add Connection** checks the form, then calls `security.setuser` with the UUID as the user ID, a random password, the chosen group, `keepalive`, `address` and `port`.
3. `peer.peer_key` stores the key: `action=set` with a typed or pasted key, or `action=lookup` to ask peers you already trust.
4. `peer.udp_connect(ipaddr, port)` dials.

Where a peer's public key comes from, best first: typed or pasted (`key_source=offline`), reported by a trusted peer (`vouched`, with `key_voucher`), or accepted from the device on first contact (`tofu`). **Mark verified** sets `verified`. **Forget key** removes the key and closes the peer's connections. When a trusted peer reports a different key, the record gets `key_conflict`.

**Copy my connection info** puts `{name, uuid, publickey, address, port}` as JSON on the clipboard, using the first IPv4 address and the P2P port. Pasting that JSON into **Connection info** fills the form. Nothing is saved until **Add Connection**.

## Keeping links up

`peer.service.maintenance` runs in a loop:

- Pings every connected user and kills links with no answer for two poll periods.
- For a `keepalive` peer with no live link, connects over TCP.
- Upgrades relay to UDP and UDP to TCP where it can.
- Keeps at most one relay per peer, through the lowest-latency peer that qualifies, and drops it once a direct link exists.
- For relay-only `keepalive` peers, tries every advertised address over UDP and TCP and asks the far end over the relay to dial back at the same moment. Attempts back off 1, 2, 4 … 30 minutes.
- When both ends open duplicate direct links at once, both keep the same one, ranked by `link_key`.

LAN discovery broadcasts to `255.255.255.255:5770` every 10 s. One instance per computer holds port 5770. Other instances on the same computer register with it and read the list from it.

## Encryption

The panel reads `peer.service.connection_status` for this peer and labels each live connection:

| Label | Means |
|---|---|
| **Post-quantum** | ChaCha20-Poly1305 with keys from hybrid X25519 + ML-KEM-1024 (`aead3`) |
| **Classical** | ChaCha20-Poly1305 with keys from X25519 (`aead2`) |
| **Upgrading…** | The key exchange is in progress |
| **Legacy** | AES-256 under a static X25519 key, no message authentication |

If a minimum cipher is set for the peer (`min_cipher`), the panel shows it, and links below it are refused.

## Remote commands

`/peer/remote/<uuid>/<lib>/<cmd>` (`peer.remote`) forwards the request to the peer's `peer.local`, which runs it there as a local request under the groups that peer gives your device. The panel uses it for the peer's libraries, current user, dashboard, engine versions and updates.

The panel shows admin-only parts (**Add Control**, **Edit**, **Platform**) when the peer's `security.current_user` for your device includes `admin`. The peer enforces the same rule on every call.

## Dashboard

A peer's dashboard is the record `controls_shared` in that peer's `runtime` library. The tiles its apps offer are in `controls_available`. Adding or removing a tile rereads `controls_shared` first, then writes it back. If it changed in between, the write is skipped and the panel says so. A missing `controls_shared` (`NOT FOUND`) is an empty dashboard, not an error.

## Updates

**Update All** (one peer) and **Update Selected Peers** (several) compare this device's `app.libs` with the peer's and offer every library where this device has a higher version.

- Each library needs a package here (`dev.lib_info`). Without one, it's marked **not packaged here** and never sent.
- When both copies have an author and author key and they differ, the library starts unselected with a warning.
- The run calls, on the peer: `dev.fetch_lib` (or `dev.install_lib` on older peers) for each library, then `dev.activate_libs` once, then `dev.update_crates` if the engine versions differ, then `dev.compile_rust`. The peer downloads each package from this device.
- A command that panics can still answer `status: ok` with `{status: "err", msg}` inside. The page treats both forms as failures.

**Platform** in the panel calls the same `dev.update_crates`, `dev.hard_reset` and `dev.restart_instance` on the peer that Applications calls locally.

## Data

| What | Where |
|---|---|
| Peers (group, address, port, `keepalive`, key, `key_source`) | `users/<uuid>.properties` in the Newbound folder |
| LAN discovery list | Memory only, refreshed every 10 s |
| Panel width | Browser local storage, `peer.headsup.width` |
| 3D or Flat, and whether it asked or said so once | Browser local storage, `peer.view` (`3d` or `flat`; none means Auto), `peer.view.asked`, `peer.view.told` |
| Flat's sort order | Browser local storage, `nb-table-sort:peer.flat` |
| A peer's dashboard | `controls_shared` in that peer's `runtime` library |

## Security

- Every `peer` command used by the page has empty readers, which means admins only.
- What a peer may do on your device is set by the groups on its user record, in the **Security** app. What you may do on a peer is set by that peer.
- Peer names, discovery names, library names and error texts come from other devices and are always shown as text, never as HTML.
- A LAN discovery entry is unauthenticated. Adding it without a key trusts the first device that answers with that ID.

## Limits and edge cases

- ⋮ → **Control Settings** and ⋮ → **Restart Services** exist in the panel's HTML but have no handler.
- The panel floats over the right side of the 3D view, so orbs under it can't be clicked until the view is dragged.
- Updates only push this device's newer libraries to a peer.
- The author check is a warning only. The older author gate is disabled in the code.

## Feature checks

Setup for every check unless it says otherwise: two Newbound instances, A and B, on the same LAN, both signed in as admin, B added on A in the `admin` group. Automated tests live in `newbound_core` unit tests (U, in `src/peer`).

| ID | Steps | Expected | Test |
|---|---|---|---|
| `PEERS-01` | Look at B's orb on A; stop B | Green (or blue/yellow by link), then gray | *none* |
| `PEERS-02` | Watch B's dots after B stops | 3 dots, then 2 after 30 s, 1 after 5 min | *none* |
| `PEERS-03` | Click B's orb twice | Panel opens, then closes | *none* |
| `PEERS-04` | Open `/peer/index.html?view=list` | Flat: the table with status, connection, activity, latency and last check | `tools/kitmove/apps/peers_app.mjs` › flat-table |
| `PEERS-05` | Stop B; wait 10 s | The view updates without a reload | *none* |
| `PEERS-06` | Drag the panel edge; reload | Width kept, within 360 px and 90% | *none* |
| `PEERS-07` | Look at the bottom left on A | A's name, ID, P2P port, HTTP port | *none* |
| `PEERS-08` | Press the copy button | "Connection info copied."; the clipboard has the JSON | *none* |
| `PEERS-09` | Start a third instance C on the LAN; open **LAN** on A | C is listed; B isn't; a copy on A's computer shows **this machine** | *none* |
| `PEERS-10` | Click C in **LAN** | **Connect** opens with C's name, UUID, IP and port | *none* |
| `PEERS-11` | Paste C's copied info; then paste `hello` | All fields fill; then the error message | *none* |
| `PEERS-12` | Try a short UUID, a 10-digit key, A's own UUID | Each is refused with its message | *none* |
| `PEERS-13` | Leave **Public Key** empty | The first-contact warning shows | *none* |
| `PEERS-14` | Add C | `users/<C>.properties` has the group and keepalive; C connects | *none* |
| `PEERS-15` | Open B's **Info** | IP, all addresses, both ports | *none* |
| `PEERS-16` | Open B's **Info** with both on current Newbound | **Post-quantum** | U `aead3_keys_agree_from_both_ends`, `cipher_floor_names_and_gate` |
| `PEERS-17` | Open B's **Info** | Key icon shows `admin`; lock shows B's group on A | *none* |
| `PEERS-18` | Add C with a pasted key; open C's **Info** | **Entered by hand**; copy buttons copy the full ID and key | *none* |
| `PEERS-19` | **Mark verified**, then **Forget key** on B | Confirm each; **Verified**, then **No key yet** and B's links close | *none* |
| `PEERS-20` | Turn off **Stay connected** for B; restart A | A doesn't reconnect to B by itself | *none* |
| `PEERS-21` | Give A a newer version of a library B has; open B's panel | The library is listed with **Update All** | *none* |
| `PEERS-22` | Open B's **Info** as admin on B | **Platform** with three buttons; each asks to confirm | *none* |
| `PEERS-23` | Add a **Call** tile to B's dashboard; open B's panel from a third instance | Same tile there | *none* |
| `PEERS-24` | Open a peer with no tiles | "*name* hasn't shared any controls yet." | *none* |
| `PEERS-25` | ⋮ → **Add Control**; then **Edit** and remove it | Tile added; removal asks to confirm | *none* |
| `PEERS-26` | Change B's dashboard from another device while editing on A; remove a tile on A | "The dashboard changed. Refreshed it; try again." | *none* |
| `PEERS-27` | ⋮ → **Refresh** | The panel reloads | *none* |
| `PEERS-28` | Open **Update peers** with B behind | B listed with its libraries; **Update Selected Peers** updates them | *none* |
| `PEERS-29` | Make a library newer on A without a package | **not packaged here**; never sent | *none* |
| `PEERS-30` | Give the two copies different publishers; open the peer's panel and Update all | Starts unticked, names both publishers; ticking asks; **Yes, include it** includes it | `tools/kitmove/apps/peers_app.mjs` › update-choose, `peers.mjs` › update-different-author |
| `PEERS-31` | Run an update with one failing library | ✓ on the others; the error with **Retry** on the failing one | *none* |
| `PEERS-32` | Open **Update peers** with everything current | "All connected peers are up to date" | *none* |
| `PEERS-33` | Press `?`; press it again; open it and press Escape; press the `?` key twice; open a peer's panel and press the `?` key; switch to Half-Light and open it; open `/peer/index.html#help` | Peers help opens on the right with this guide, the right plate 12 px from it in both looks, and closes; the peer's panel closes when help opens | `tools/kitmove/apps/peers_app.mjs` › help |
| `PEERS-34` | Press **Flat**, reload; press **3D**; press **Flat** and then **Undo** in the toast | Flat after the reload; 3D; back to 3D | `tools/kitmove/apps/peers_app.mjs` › flat-switch |
| `PEERS-35` | In a fresh browser: open Peers in a browser without WebGL; with WebGL, make 3D draw under 24 frames a second | Flat with "Showing Flat: this browser can’t draw 3D."; 3D with "3D is slow on this device", **Use Flat** and **Keep 3D**, asked once | `tools/kitmove/apps/peers_app.mjs` › flat-auto, flat-slow |
| `PEERS-36` | In Flat: sort by Name and Latency; type a name in **Find a peer**; type nonsense; pick a group; click a row; turn on **Show details** | Sorted; one row; "No peer matches."; that group's peers; the peer's panel; the ID under each name | `tools/kitmove/apps/peers_app.mjs` › flat-table |
| `PEERS-37` | Press a row's **⋯**; turn Stay connected off and on; open an offline row's **⋯** | The quick actions; a toast each time and the record changed; only Stay connected | `tools/kitmove/apps/peers_app.mjs` › flat-menu |
| `PEERS-38` | ⚙ → **View** → Flat, then Auto | Flat; Auto's own choice, with its reason under the list | `tools/kitmove/apps/peers_app.mjs` › flat-switch |
| `PEERS-39` | Switch to Flat; count animation frames for a second | None | `tools/kitmove/apps/peers_app.mjs` › flat-switch |

The link layer has good unit tests (framing, encryption rounds, connection selection, address filtering). The page and the panel have none. The table above is the list for a browser test.
