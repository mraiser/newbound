# Applications

Applications shows the apps on this device, lets you turn them on and off, install new ones from your peers, and change this device's settings.

## What it's for

Applications is the home screen of a Newbound device. Every app you have is a tile here: click it and the app opens. It's also where you install an app a friend or another of your devices already has, and where you set this device's name, its start page and who on your network can open it.

## Before you start

- To install apps, turn them on and off, or change settings, you need to be signed in as an admin. If you aren't signed in, Applications takes you to the sign-in page.
- To see apps you could install, at least one peer needs to be connected (see the **Peers** app). Peers are the other devices and people your Newbound is connected to.

## How to use it

### Open an app

1. Open **Applications**. It's usually the first page you see.
2. Click an app's tile.

To come back, press ⌂ in the app's header.

`?` in the header opens this guide on the right, at the part about what's on screen. It's stored on this device, so it works offline. Its search looks through the guides of every app here.

The tiles work from the keyboard too: Tab moves from tile to tile, and Enter opens the app.

### See apps that aren't running, or that you could install

The two switches above the tiles add more tiles to the gallery:

- **Show inactive** shows apps that are installed here but turned off. They're gray until you hold the mouse over them.
- **Show available** shows apps that a connected peer has and this device doesn't. They have a dashed ring and a download badge.

Newbound remembers both switches for this device.

### See an app's details

Click ⋯ on any tile. For an inactive or available app, clicking the tile itself does the same. **Details** opens on the right, beside the page (on a phone, from the bottom). It shows the app's description, version and author. With **Show details** on, the ⓘ next to the app's name holds its ID and libraries, and a list of the commands it offers shows, with who may use each one.

The buttons depend on the app's state:

| The app is | Buttons |
|---|---|
| Active | **Turn off**, **Edit in Development**, **Open** |
| Inactive | **Edit in Development**, **Turn on**, **Uninstall…** |
| Available | **Install** |

**Edit in Development** opens the app in the **Development** app.

### Install an app from a peer

1. Turn on **Show available**.
2. Click the app's tile, then **Install**.
3. Wait for the progress bar. It names each library as it goes.

If the app needs a restart, Applications says "*App* is installed. Restart Newbound to load its new code, then turn it on." Otherwise the page reloads.

A newly installed app is turned off. Turn on **Show inactive** to see it, then open its details and press **Turn on**.

### Turn an app on or off

Open its details and press **Turn on** or **Turn off**. It applies at once, and the page reloads.

### Uninstall an app

Open an inactive app's details and press **Uninstall…**. To confirm, type the app's ID, then press **Uninstall *ID*** or Enter. Both work only once the ID matches. **Cancel** or Escape closes it without uninstalling. If the uninstall fails, the reason shows there.

The app's libraries stay on this device.

### Change this device's settings

Press ⚙ in the header. **Device settings** opens on the right, beside the page (on a phone, from the bottom). Press ⚙ again, or ✕, **Cancel** or Escape, to close it without saving. The address `#settings` opens it too.

- **Show details** in the header shows an ⓘ next to each setting, with a short explanation and the setting's key. Your browser remembers it, for every app.
- **Device name** is how this device appears to your other devices, for example in Peers. It can't be empty.
- **Start page** is the app that opens when you go to this device's address without naming an app.
- **Who can open this device** has three choices: **Only this computer**, **Any device on the network**, or **One specific address** (for computers with more than one network connection).
- **Port** is a number from 0 to 65535. Enter 0 to let Newbound pick a free port each time it starts.

**Secure address** gives this device an HTTPS address. Press **Turn on** and follow the steps. Once it's on, each address has **Copy** and a QR code, and you can renew it or turn it off. When you open a page by its plain address, Newbound looks up this device's secure address and offers it. Each browser remembers the answer.

Under the network settings, two lines show the exact address to use on this computer and from other devices.

The footer counts your changes. Device name and start page apply when you press **Save**. Address and port need a restart, so the button becomes **Save and restart**, with **Save only** next to it if you'd rather restart later.

During the restart, the page waits and reloads by itself when Newbound is running again. If you changed the address or port, it shows a link to the new address instead.

### Choose which alerts you get

The first time you open Applications in a browser, a banner asks whether to turn on alerts. **Turn on** asks the browser's permission. **Not now** puts the banner away in this browser.

Alerts have their own settings, under the bell. In Device settings, **Open alert settings** takes you there. **Alert settings** shows whether this browser can show notifications, with a **Notifications** switch and **Test**. If the browser blocks them, it shows the steps to unblock them in Chrome, Edge, Firefox and Safari.

- **Alert me about** has one switch for each kind of alert your installed apps send. These switches apply to every browser on this device.
- **Sound** (**Chime**, **Soft** or **No sound**) and the volume apply only to this browser.

### Update the platform engine (advanced)

**Advanced · Platform engine** appears at the bottom of Device settings when the Development app is active. It shows the versions of flowlang (which runs Newbound's code) and ndata (which stores its data).

1. Type the new version numbers.
2. Press **Update and rebuild**, then **Start rebuild**.
3. Wait. A checklist shows each step, and **Show build log** shows the details. It takes several minutes. You can close Device settings in the meantime.
4. When it's done, press **Restart now** if it asks you to.

The versions aren't saved by **Save**. Only **Update and rebuild** changes them.

### Reinstall Newbound (advanced)

**Reinstall…** under **Reinstall Newbound (hard reset)** downloads a fresh copy of Newbound from GitHub and replaces the platform code and the built-in apps with it. Your own libraries are kept. Changes you made to the built-in apps are lost. To confirm, you type the device name.

## Features

The grid

- `APPS-01` The grid shows every app installed on this device, sorted by name, each with its icon and name.
- `APPS-02` Clicking an active app's tile opens the app.
- `APPS-03` **Show inactive** adds the installed apps that are turned off, shown in gray. The color comes back when you hold the mouse over one.
- `APPS-04` **Show available** adds the apps that a connected peer has and this device doesn't, with a dashed ring and a download badge.
- `APPS-05` The **Show inactive** and **Show available** switches are remembered for this device, in every browser.
- `APPS-06` Clicking ⋯ on a tile opens its details. Clicking an inactive or available tile opens its details too.
- `APPS-36` Without a session, Applications sends you to the sign-in page.
- `APPS-37` ⌂ in an app's header goes back to Applications.
- `APPS-45` `?` opens this guide on the right, beside the page, and closes it. The address `#help` opens it too.
- `APPS-41` Tab reaches each tile on the grid in order. Enter opens an active app.
- `APPS-42` On first load, Applications makes sure the `runtime` library exists, so the switches have somewhere to be saved.

App details

- `APPS-07` The details show the app's icon, version, author and description. With **Show details** on, the ⓘ by its name holds its ID and libraries, and a list of its commands shows with their permissions and parameters.
- `APPS-08` An active app has **Open**, **Edit in Development** and **Turn off**.
- `APPS-09` An inactive app has **Edit in Development**, **Turn on** and **Uninstall…**.
- `APPS-10` **Edit in Development** opens the app's control in Development.
- `APPS-11` **Turn on** and **Turn off** apply at once and reload the page.
- `APPS-12` **Uninstall…** removes the app from this device once you confirm. Its libraries stay.
- `APPS-44` To confirm an uninstall, you type the app's ID. **Uninstall *ID*** and Enter work only when it matches. Escape or **Cancel** closes without uninstalling. A failure shows the reason.
- `APPS-13` **Install** gets each library this device doesn't have from the peer that offers the app, and sets up the libraries it already has. A progress bar names each step.
- `APPS-14` When an install needs a restart, Applications asks you to restart Newbound and then activate the app. Otherwise the page reloads. Either way the new app is installed but turned off.
- `APPS-15` When an install fails, Applications says "Could not install *App*:" and the reason, and the buttons appear again.

Settings

- `APPS-16` ⚙ opens **Device settings**. ⚙, ✕, **Cancel** or Escape closes it without saving.
- `APPS-43` Pressing ⚙ while Device settings is open closes it.
- `APPS-17` **Show details** shows an ⓘ by each setting, with a short explanation and the setting's key. Each browser remembers it.
- `APPS-18` An empty **Device name** shows "Give the device a name." and **Save** can't be pressed.
- `APPS-19` **Start page** lists the active apps. Going to the device's address without an app name opens the chosen one.
- `APPS-20` **Who can open this device** offers **Only this computer**, **Any device on the network** and **One specific address**. A specific address must be an IPv4 address.
- `APPS-21` **Port** accepts 0 to 65535. With 0, a note says Newbound picks a new port at start.
- `APPS-22` Device settings shows the address to use on this computer and from other devices, and updates it as you type.
- `APPS-23` If you're on another device and choose **Only this computer**, a warning says you won't be able to open it from there after the restart.
- `APPS-24` The footer counts your changes and says when a restart is needed. Then the button reads **Save and restart**, with **Save only** beside it.
- `APPS-25` After **Save and restart**, the page reloads by itself when Newbound is running again, or links to the new address if it changed.
- `APPS-26` If the settings are saved but the restart fails, the footer says so and the button becomes **Restart now**.
- `APPS-38` **Secure address**: turn it on, follow its steps, see each address with **Copy** and a QR code, renew it, turn it off.
- `APPS-39` A page opened by its plain address looks up this device's secure address and offers it. Each browser remembers the answer.

Alerts

- `APPS-40` On the first visit in a browser, a banner offers to turn on alerts. **Not now** puts it away in this browser.
- `APPS-27` **Alert settings** shows whether notifications are on, off, blocked or not available in this browser, with the **Notifications** switch, **Test** or **Check again**.
- `APPS-28` When the browser blocks notifications, Alert settings shows the steps to unblock them, with a tab for Chrome, Edge, Firefox and Safari.
- `APPS-29` **Alert me about** has one switch per kind of alert from the installed apps. A switch applies to every browser on this device.
- `APPS-30` **Sound** and volume apply to this browser only. The play button plays the chosen sound.
- `APPS-31` The address `/app/index.html#settings-alerts` opens Alert settings.

Advanced

- `APPS-32` **Advanced · Platform engine** shows the flowlang and ndata versions. It appears only when the Development app is active.
- `APPS-33` **Update and rebuild** asks for confirmation, then shows a checklist and a build log until the rebuild ends. It says whether a restart is needed.
- `APPS-34` After **Reinstall…**, you can press **Reinstall now** only once you've typed the device name.
- `APPS-35` Only one rebuild or reinstall runs at a time.

## Your data

- Applications only talks to your own peers, with two exceptions in **Advanced**: the engine update downloads code from crates.io, and **Reinstall…** downloads Newbound from GitHub.
- To list available apps, Applications asks each connected peer which apps it has. Installing one copies its libraries from that peer.
- Device name, start page, address, port and the list of active apps are saved in `config.properties` in the Newbound folder.
- **Show details**, the alert sound and the volume are saved in this browser.

## What it doesn't do yet

- There's no update button. If a peer has a newer version of an app you already have, Applications doesn't show it.
- **Uninstall…** doesn't remove the app's libraries.
- An active app can't be uninstalled directly: turn it off first.
- An install uses the first connected peer that offered the app.
- A newly installed app is turned off, so with **Show inactive** off it disappears from the gallery after the install.
- **Reinstall…** also updates the Rust tools on the whole computer (`rustup update`).

## If something goes wrong

| What you see | What to do |
|---|---|
| An app is missing from the gallery, for example right after you installed it | Turn on **Show inactive**. If it's on another device, turn on **Show available**. |
| "no connected peer offers library …" | The peer that has the app is offline. Connect it in Peers, then try again. |
| "its libraries are on this device, but none of them carries the app" | The peer's copy of the library doesn't include the app. Ask the peer's owner to publish it from Development. |
| **Save** can't be pressed | A field has a red message under it, or nothing has changed. |
| You can't open Newbound after changing the address or port | On the computer it runs on, open the address Device settings showed. With port 0, the new port is `http_port` in `config.properties`. |
| Alert settings says **Blocked** | Follow the steps there for your browser, then press **Check again**. |
| Alert settings says **Not available** on this address | Browsers only allow notifications on `localhost` or HTTPS. Open Newbound at an address that starts with `http://localhost`. |
