# How Newbound works

This page explains the idea that ties Newbound together, how the parts fit, and what you can build with it. Read it before the per-app pages in [`docs/apps/`](apps/README.md) and the command reference in [`docs/reference/`](reference/README.md). Those pages describe each piece. This one describes the whole.

The first part is plain English. The second part is for technical readers and names the real files and commands. The third part lists what you can do with Newbound beyond what its screens show.

## 1. What Newbound is

Newbound is software you run on your own computers. Each copy is called an **instance**. An instance serves its own web pages, runs its own commands, keeps its own data, and talks directly to other instances you trust (your **peers**). It works offline, and it works with no AI at all.

Marc, who wrote Newbound, puts it this way: **Newbound plus the Agent is a knowledge graph with behaviors and agency.** Newbound on its own is the graph and its behaviors. The optional Agent (see [The Agent overlay](#the-agent-overlay)) adds the agency. Marc uses "knowledge graph" loosely here. He doesn't mean the AI-industry term with its specific formats and tools. He means this:

- Everything is a connected record. The `data/` folder holds every library, every screen, every command, every note and every file of an instance as structured records that refer to each other. It's the backbone of the graph, and it's easy to move through: a library lists its controls, a control lists its commands, a command names the commands it calls, a page names the controls it mounts.
- Behaviors are part of the graph. A command (a function Newbound can run) is a record next to everything else. So what an instance can *do* is as visible and as linked as what it *knows*. In Marc's words, "the commands are context, just like the memory facets are". (A memory facet is a set of notes attached to a control.)
- What is running adds to it. Connected peers, running timers and installed apps add more lists and links on top of the store. Marc calls them "vectors off of vectors". Following them is how you move through the graph.

### Focus pulls related things in

When you focus on one thing in Newbound, the things related to it come toward you, "almost like gravity". Focus on a command, and its control, the commands it calls, the pages that use it and its notes are the nearest neighbors. Things further away in the graph stay further away.

This works the same way for a person and for an AI model:

- **For a person**, it's visual. The Atlas app draws the whole instance as a 3D map and can show only the neighborhood of one focus. A 3D interface for Newbound, still in design, is built around the same idea: the focused object is in the center and related things orbit it.
- **For an AI model**, it's procedural. The descriptions, links and behaviors around the focus are exactly what a model needs in its context. Newbound can collect them by following links, with no guesswork and no model call.

Today the graph and the focus query exist (Atlas, see below). The step that hands a focus's neighborhood to a model as context isn't built yet. It's listed under [Ideas this suggests](#ideas-this-suggests-not-decided).

### A shared frame of reference

When two people talk, they build a shared frame of reference, and the conversation rests on it. Newbound gives a person and an AI model a shared frame of reference: the parts of the graph they have both focused on. The person sees those parts on screen. The model gets the same parts as context. Both are looking at the same thing, so they can work on it together.

Marc calls this a recent realization, but it's the direction Newbound has been moving for a long time: toward a system that understands what it holds, acts on it, and can be held to account for what it does.

## 2. How it works

### The store: `data/`

Everything an instance is made of lives in `data/<library>/`. A record is a JSON file. Its folder path comes from its ID (`data/app/iplz/rq18/2e9d/8b80/iplzrq182e9d8b80fz2c9`), and its larger parts sit next to it as attachment files (`….html`, `….css`, `….js`, `….memory`). The path comes from the ID whatever kind of ID it is. Most records get a generated unique ID, and some apps use a hash of the content as the ID (the Agent stores each chat message this way). Every record carries `readers` and `writers` lists, which the access check reads.

| Thing | What it is | Where |
|---|---|---|
| Library | A named set of controls and assets, with a description and access lists | `data/<lib>/`, `data/<lib>/meta.json`, the `controls` record |
| Control | The building block: a piece of UI, its commands, and anything else attached to it | One record per control |
| Command | A function in Rust, Python, JavaScript or TypeScript, or a Flow diagram. It has typed parameters, a return type, a description and access groups | A command record that points to an implementation record per language |
| Facet | A named part of a control: `html`, `css`, `js`, `memory` (notes), `plugin` (where it mounts in other apps), `atlas` (nodes it adds to the map), `scene` (a 3D shape, kept as JSON on the record) | Attachment files, or a key on the control record |
| Timer | Runs one of the control's commands on a schedule | The control's `timer` list |
| Event handler | Runs one of the control's commands when an event fires | The control's `event` list |
| Asset | A plain file: an image, a font, a script | `data/<lib>/_ASSETS/` |
| App bundle | A published app: its `app.properties` and its web shell | `data/<lib>/_APPS/<app>/` |

This structured layout is how Newbound uses the store by default. flowlang's `DataStore` underneath can also be used on its own. Data that belongs to one instance and its users usually goes in the `runtime` library.

Edits go through the `dev.code` commands, which journal each change to a control in a `_patches` record next to it, so the change can be traced and reverted. Editing the files by hand skips the journal and the checks, so don't.

The core repo holds four libraries: `app` (Applications and the browser runtime), `dev` (Development), `peer` (Peers) and `security` (Security). Every other app (Peerchat, Calls, Files, Camera, Nebula, Atlas, Automations, Agent) is one or more libraries installed into the same store.

### Running commands with flowlang and ndata

Two crates do the work underneath. Their READMEs are accurate and go deeper than this page.

- **[ndata](https://crates.io/crates/ndata)** holds all live data as JSON-like objects and arrays on one shared heap. Every command, every language and every thread passes the same handles.
- **[flowlang](https://crates.io/crates/flowlang)** runs commands. A Flow command is a diagram: data moves along wires, and each step fires when its inputs are ready. A Flow step can call a command in any supported language. Python and JavaScript commands need their build features (`python_runtime`, `javascript_runtime`) and keep their state between calls. A library marked as FFI builds its Rust commands into a dynamic library of their own, and a recompile swaps it in without a restart. Java commands are deprecated and will be removed.

Every command returns the same shape: `{"status": "ok", "data": …}` (or `"msg"` for a string), or `{"status": "err", "msg": …}`. A command declared `FLAT` returns its own object as is.

### One instance from start to finish

`newbound` (`src/main.rs`) loads the store, registers every command, and starts:

- the **timer loop** and the **event loop** (flowlang's `appserver`), which run the commands that timers and event handlers name;
- the **web server** on `http_port` (default 8080), with HTTPS on the same port when **Settings → Secure address** is on;
- the **peer service**, which keeps encrypted links to peers.

Then it opens your desktop browser at the default app, already signed in as `admin` (a build with the `webview` feature opens its own window instead). With `headless=true` in `config.properties` it skips that step, which is what a server or a Raspberry Pi in a cupboard wants.

### The web server

Every instance is a web server. For a request to `/<app>/<path>`, `app.service` (`newbound_core/src/app/service/init.rs`) tries, in order:

1. a file under `html/` (the instance's own static site);
2. a file under `runtime/<app>/html/`;
3. a file under `runtime/<app>/src/html/<app>/` (where publishing puts an app's pages);
4. a command named `<path>` on the app's boot control (`ctlid` in its `app.properties`), so `/app/apps` runs `app.app.apps`;
5. `html/404.html`.

With no `html/index.html`, `/` redirects to `/<default_app>/index.html`. `default_app` is one setting for the whole instance (the **Start page** in Applications → Settings, `app` by default).

A command's answer goes back as JSON. A command that returns `File` or `InputStream` sends the file or the bytes. A `FLAT` command that sets `nn_http` writes the whole HTTP response itself (status, headers, body), which is how Files speaks WebDAV and Automations receives webhooks. Every request also hands the command its context as `nn_` parameters, such as `nn_path`, `nn_params`, `nn_headers`, `nn_session` and `nn_sessionid`.

`/app/exec?lib=…&id=…&args=…` runs any command by its ID, after the same access check. `/app/asset/<lib>/<path>` serves a library's assets.

### Publishing an app

An app is a library with a boot control and an `app.properties`. **publish** in Development calls `dev.editcontrol.publishapp`, which:

1. writes `app.properties` to `runtime/<app>/` and `data/<lib>/_APPS/<app>/`;
2. if the app has no page yet, creates `runtime/<app>/src/html/<app>/index.html`, `index.css` and `index.js` from the templates in `runtime/dev/src/html/dev/`, then copies the app's `runtime/<app>/src/` into the bundle;
3. packages each of the app's libraries that changed as a zip with a signature under `runtime/dev/libraries/`, which is what other devices download when they install the app from you;
4. adds the app to `apps` in `config.properties`.

The page it makes is a shell and nothing more. The CSS only sets `body { margin: 0 }`. The JS only calls `activateControls(document)` when the page is ready. The HTML loads jQuery and `../app/asset/app/api.js`, and its `<body>` mounts the boot control:

```html
<body class='data-control' data-control='{"lib":"[LIB]", "id":"[CTL]"}'>
```

Everything you see on the page comes from controls. Publishing again keeps an existing `index.html`, so a hand-edited shell stays.

### The browser contract in `api.js`

`data/app/_ASSETS/api.js` is the whole browser side of Newbound. Every page loads it. It mounts controls, calls commands, keeps the websocket open and delivers events.

**Mounting a control.** `activateControls(el)` finds every `.data-control` element and calls `installControl(el, lib, id, cb, data)` for each. That:

1. resolves a control name to its ID;
2. fetches the control's generated command callers (below) and reads the control record;
3. calls `build()`, which wraps the control's `css` in a `<style>`, adds its `html`, and runs its `js` together with the callers inside one object, `el.api`;
4. mounts any `.data-control` elements inside it, then calls `api.ready()`;
5. runs the plugin pass (below).

So a control's `js` facet starts like this, and a control can mount other controls the same way a page does:

```js
var me = this;                          // this control's api
var ME = document.getElementById(me.UUID);
me.ready = function() { /* the control is on the page */ };
installControl(ME.querySelector('.slot'), 'mylib', 'myctl', function(api) {}, {some: 'data'});
```

**Calling commands.** `app.app.jsapi` (`newbound_core/src/app/app/jsapi.rs`) writes one JavaScript function per command on a control, served at `/app/jsapi/js/<lib>/<ctl>.js`. A command `foo(a, b)` becomes:

```js
send_foo(a, b, function(result) { /* result.status, result.data or result.msg */ }, peer);
```

The last argument is optional. Give a peer's UUID and the same call runs on that peer instead. Parameters the server fills in, such as `nn_sessionid`, still take a place in the list: pass `null`. To call a command on another control, use `invokeCommand(lib, ctl, cmd, args, cb)`.

**The websocket.** Every caller ends in `json(cmd, vars, cb)`. When the page's websocket is open, `json()` sends one frame:

```text
cmd {"pid":"<random id>","bot":"<lib>","cmd":"<command>","params":{…, "sessionid":"…"}}
```

The answer comes back with the same `pid`. When the socket isn't open, the same call goes over HTTP as `GET <cmd>?sessionid=…&…`. After a drop (a server restart, a laptop waking up) the page reconnects by itself, with waits from 1 s up to 30 s, and fires an `nb-socket` event on `document` so the page can catch up.

**Events.** A command calls `fire_event(app, event, data)` on the server. A page calls `subscribe_event(app, event, cb)`, which sends a `sub` frame, and from then on gets every matching event over its websocket. Peerchat, Calls and the alerts bell all update this way. Today only admin sessions can subscribe to events. Two things are planned but not built: security groups that decide who may subscribe to each event, and apps on different devices subscribing to each other's events in the browser. They wait because they need great care while the platform is still changing fast.

**Other devices.** A path that starts with `../peer/remote/<uuid>/` runs on that peer. `json()` turns it into a `peer` field on the frame, and over HTTP `peer.remote` forwards it. The peer runs the command under the groups it has given your device.

**Other people's screens.** There's no direct path from one browser to another. To change what someone else sees, you run a command on their device, and that command fires an event their open page subscribes to. Peerchat does exactly this: sending a message calls `peer.service.exec(peer, "peerchat", "receive", …)` on the other device, `receive` fires `peerchat` / `MESSAGE` there, and the Peerchat page open on that device shows the message. Calls works the same way.

An admin has more ways. Any command can run on a peer, and that includes `dev.code.evaluate_rust`, which runs Rust code the admin writes. On that machine the admin is then effectively local and can reach the pages open there in several ways. One of them is the `WSCB` hook in `api.js`: a page can define a `WSCB` function (or a control a `wscb` function) that gets the websocket messages no command reply or event subscription claims.

### The plugin pass

A control can add itself to another app's page without that app knowing about it. The control declares where it goes in its `plugin` facet (`{target_lib, target_ctl, selector}`), `dev.code.set_plugin` registers it in `runtime/dev/plugins.json`, and after any control mounts, `api.js` mounts every plugin aimed at it: into the element that matches `selector`, or into a hidden element when there's no selector. The Agent and Calls both use this. Changes apply on the next page load.

### Look and feel

The shared parts of the interface are controls in the `app` library, so any app can mount them:

| Control | What it gives a page |
|---|---|
| `app.ui` | Installs itself as `document.body.ui`: popups, menus, confirm and prompt dialogs, snackbars, tooltips, sliders, the **Show details** switch and the ⓘ buttons, and the one phone breakpoint (760 px) |
| `app.header` | The shared app header: ⌂, title, tabs, alerts bell, ? docs, ⚙ settings, **Show details**, search |
| `app.home` | The ⌂ link back to all apps; on a new device it also makes the `runtime` library the first time an admin opens a page |
| `app.tokens` | The shared design tokens (colors and base styles) that controls build on |
| `app.alerts` | Pop-ups, sounds and system notifications for alerts any app raises |

A new app takes its look from `app.tokens`, `app.header` and `app.ui` together: every app page links `app.tokens` and `app.ui` and uses the shared header. The rules for using them are in [`docs/design/DESIGN.md`](design/DESIGN.md).

### 3D controls with the `scene` facet

A control can also be a 3D object. Its `scene` facet is a JSON description of its shape (nodes, mounts, state, bindings). `app.scenehost` owns a 3D canvas. A page calls `addControl(lib, ctl, data)` for each object it wants in the scene. The host mounts that control, reads its `scene` facet for the shape, and runs the behaviors its `js` facet defines: `animate` once when it's added, `render` every frame, and `click` on a tap. So the shape is data, the behavior is code on the same control, and the page decides how many to show.

Controls with a `scene` facet today include the Peers orbs (`peer.peer`, `peer.peer_model`), the Atlas map (`atlas.field`, hosted in `app.scenehost`) and the 3D Flow editor's nodes (`dev.flownode`, `dev.flowtoken`). `app.webgl` checks whether the device has WebGL. Atlas shows an outline instead of the map when it doesn't. `dev.code.read_control_scene` and `write_control_scene` edit the facet.

### Timers and events on the server

A timer runs a command on a schedule. An event handler runs a command when an event fires: a login (`security` / `LOGIN`), a websocket opening, a peer update, or anything an app fires itself. Both live on a control, load at startup, and are set with `dev.code.set_timer` and `dev.code.set_event_handler`. `app.app.timeron` and `app.app.eventon` add them at runtime only.

### Peers

A peer is another Newbound instance. To this instance it's a user in the `security` library whose ID is the peer's UUID. `peer.service` keeps a link to each peer open over TCP, UDP, or a relay through a third peer, and encrypts it. The Peers panel shows the method each link uses. A command you run on a peer runs there as your device's user, with the groups that peer gave it. Details: [Peers, how it works](apps/peers/how-it-works.md).

### Security

With security on, one check guards every command call and every record read or write. It compares the groups of the session's user with two lists: the library's `readers`, and the command's `readers` (or the record's `writers` for a write). `admin` may do everything. `anonymous` on both the library and the command opens it to everyone. Any other group gets in when both lists name it. An empty list means admins only. Sessions are a `sessionid` cookie. Details: [Security, how it works](apps/security/how-it-works.md).

### Atlas shows the graph

Atlas is a separate app ([`mraiser/newbound_atlas`](https://github.com/mraiser/newbound_atlas)) that draws the graph described in part 1. It builds its index from the store and never writes the index back into it:

- `atlas.index(lib)` scans each library's records into nodes and links (`contains`, `calls`, `mounts`, `uses`, `plugs`, `fires`) under `runtime/atlas/`.
- `atlas.graph(focus, depth, kinds)` returns the whole graph, or only the nodes within `depth` links of `focus`. That's the focus query.
- `atlas.node(addr)` returns one node with its links and live detail, such as a command's parameters and source.
- Any control with an `atlas` facet can add its own nodes. The Agent adds its memory claims and plan items this way.
- `atlas.peer_graph` reads a peer's graph over the peer link.

All Atlas commands are admin only today. Details: [Atlas, how it works](https://github.com/mraiser/newbound_atlas/blob/master/docs/how-it-works.md).

### MCP and the command line

- `newbound mcp` speaks the Model Context Protocol over stdin and stdout. Every command of every loaded library is a tool named `<lib>-<ctl>-<cmd>` (`dev-code-read_command`). It runs as the local `admin`, so it's for the owner of the machine. The repo's `.mcp.json` attaches it to Claude Code.
- `newbound exec <lib> <ctl> <cmd> '<json>'` runs one command and prints its result.
- `newbound rebuild` regenerates the Rust from the store, and `newbound recompile [lib]` builds the library crates.

### The Agent overlay

The Agent (`mraiser/newbound-agent`) is optional. It's the "agency" in Marc's description. It adds a chat that calls Newbound commands as tools, plus memory (`kb` libraries of `memory` facets) and a plan board. Its chat today sends the model the memory index and a memory pack as context. It doesn't send the focus neighborhood from Atlas yet. Without the Agent, Newbound builds and runs the same, and nothing in the core libraries calls it.

## 3. What you can do with it

Each item below works on current `master` or in an app that installs on it.

| You can | How |
|---|---|
| Serve a website | Put files in `html/` and the instance serves them. An `html/index.html` replaces the redirect at `/`. Commands on an app's boot control answer at `/<app>/<command>`. |
| Answer any HTTP protocol | A `FLAT` command with `nn_http` writes the whole response. Files uses this for WebDAV, so a share mounts as a network drive. Automations uses it for webhooks. |
| Build your own app | Make a library, add controls, write commands in Rust, Python, JavaScript, TypeScript or Flow, and press **publish**. The page and the `send_<command>()` callers are generated. |
| Reuse a control | Any page can mount any control with `data-control` or `installControl`, including controls from other libraries. |
| Add to another app's page | A plugin control appears inside another app's page, and that app doesn't change. |
| Run things on a schedule or when something happens | Timers and event handlers on any control. Automations adds a form for schedules, events, webhooks, scripts, HTTP calls and MCP servers. |
| Run a command on another device | `send_foo(…, cb, uuid)` from a page, `/peer/remote/<uuid>/<lib>/<cmd>` over HTTP, or `peer.service.exec` from a command, on any peer that allows it. |
| Update another person's screen | Run a command on their device that fires an event their page listens to. Peerchat and Calls work this way. An admin can also run code on that device and reach its open pages from there. |
| Share apps between devices | Publish on one device. Your peers install the app from **Applications → Available**. |
| Build in 3D | Give a control a `scene` facet and host it in `app.scenehost`. |
| See and search everything | Atlas maps this instance and any peer that lets you in. `dev.code.find` and `dev.search` search the store. |
| Work with an AI tool | Claude Code, or any MCP client, reads and changes the store and runs commands through `newbound mcp`. The optional Agent does the same from inside Newbound. |
| Script it | `newbound exec` runs any command from a shell script or a cron job. |
| Run it on your own hardware | The same code builds and runs on Linux, macOS, Windows and Raspberry Pi. Prebuilt bundles exist for Linux (x86-64 and arm64) and macOS (arm64), plus a Docker image ([`packaging/BUNDLE.md`](../packaging/BUNDLE.md)). With `headless=true` it runs as a server with no browser. |

## Ideas this suggests (not decided)

These ideas follow from the model above. None of them is planned or scheduled, and launch scope is frozen.

- **A focus → context pack command.** Given a focus (or the last few), a size budget and the signed-in user, return the focus, its nearest neighbors ranked by link and distance (each with the reason it's included), the commands you can run on it, and recent changes. The same answer goes to a person's screen and to a model's context. It would build on `atlas.graph`, `atlas.node` and `atlas.history`, and only show what that user may see.
- **A "what Newbound can do" tour in Applications**, built from part 3 of this page.
- **Read access to Atlas for users who aren't admins**, limited to what each user may already see.
- **A default app per user**, next to today's one setting for the whole instance.
- **The 3D interface as its own app over the same `api.js` contract.** It would be a normal app that a person can set as their start page. Controls that have a `scene` facet appear in it as 3D objects. Controls that don't appear as their normal 2D page on a flat panel. A 2D/3D switch sits in the header, and a device without WebGL gets the 2D interface.
