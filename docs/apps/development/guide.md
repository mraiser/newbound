# Development

Development is where you build and change Newbound apps on this device: their pages, their commands and the libraries that hold them.

## What it's for

Every Newbound app is made of records stored on your device, and Development is the editor for those records. You can open any library and change a page's HTML, CSS and JavaScript next to a live preview. You can write commands in Rust, Python, JavaScript or TypeScript, or draw them as flows, then run and debug them. When the app is ready, you publish it so your peers can install it. It also has a git panel for the repositories on this device.

A few Newbound words appear on this page:

- A **library** is a named collection of records with its own security. An app's code lives in one or more libraries.
- A **control** is one piece of an app: a page or part of a page, plus the commands that belong to it. An app's main page is the control with the same name as its library.
- A **facet** is one part of a control: `html`, `css`, `js`, `data`, `scene` (3D) or its commands.
- A **command** is a function that pages, other commands and your peers can call.
- A **flow** is a command drawn as a graph of connected steps instead of written as text.
- A **peer** is another Newbound device connected to this one (see the **Peers** app).

Everything happens on this device. There is no build server, and no AI is needed.

## Before you start

- You need to be signed in as an admin. Anyone else is sent to the sign-in page.
- Saving a Rust command compiles it on this computer, so Rust (`cargo`) has to be installed. A Newbound built from source already has it.
- The git panel and **⇩ import from git** need `git` on this computer.
- **publish** needs the `zip` program on Linux and macOS; Windows has what it needs built in.
- The 3D flow editor and the 3D scene editor need a browser with WebGL. Without it, flows open in a read-only viewer and scenes show as text.

## How to use it

### Find a library or a control

1. Open **Development**. It starts on **Libraries**, a card for every library on this device.
2. Type in **Find a library…** to filter by name, or choose a project in **All projects**.
3. Click a library card. Its controls appear as cards. Click a control card to open it.

To return, click **Development** or the library name in the header, or press **All libraries**.

On a phone, **Git**, **Deploy** and **Session** are in the **You** menu, at its top, so Development's name keeps its room in the header.

To open any library or control directly, click **Search Newbound** in the header (or press Ctrl K, ⌘K on macOS) and type. In Development, Newbound search also lists libraries and controls under **Libraries and controls**, matching names as you type. When you type three characters or more, it also searches the text of commands, facets and assets, and lists those matches under **In the code**. Use the arrow keys and Enter, or click a row. A code match opens the control on the right tab.

### Create a library

1. In Libraries, press **New library** in the header.
2. Type a name: lowercase letters, digits and `_`, starting with a letter.
3. Press **Create library**.

The new library opens at once. When git is installed, the library gets its own git repository on this device.

### Create a control

1. Open a library and press **New control**.
2. Type a name with the same rules and press **Create control**.

The control opens on its own page. A new control is open to admins only until you change its security.

### Edit a control's page

The tabs below the control box are the facets: **html**, **css**, **js**, **data**, **scene** and **commands**. A tab that the control doesn't have says "none".

1. Click **html**, **css** or **js** and edit the text. The tab gets a dot, and the line above the editor lists the facets with unsaved changes.
2. Optionally type a short note in **label this patch**.
3. Press **Save control**, or Ctrl+S (⌘S on macOS). This saves every facet you changed.

The **data** tab is read-only. Ctrl+F in an editor opens its own search and replace.

If someone else saved the same facet after you opened it, a banner says so. **load theirs** replaces your text with theirs and keeps yours as a stash chip in the strip at the bottom. Click the stash chip to load your version again. **overwrite anyway** saves yours over theirs.

### Preview a page

The preview is on the left of the control page. It has two modes:

- **static** draws the control's HTML and CSS without running its JavaScript. Click any element in it and Development opens the **html** tab at the line that made it.
- **live** runs the whole control, JavaScript included, the way it runs in the app. **↻ reload** starts it again.

**hide preview** and **show preview** toggle the pane. Drag its edge to change its width, and double-click the edge to reset it. ⛶ fills the page with the preview, and Escape leaves full screen. A control with no HTML or JavaScript opens with the preview hidden.

### Undo a change

Every save is kept in the strip at the bottom of the control page, newest first. Each chip shows the patch ID, who made it, what changed, and the label. Hold the mouse over a chip to see the whole line and the time.

Press ↩ on a chip to undo it. Development applies the opposite change as a new save, so the history only grows. If the text has changed since, it refuses and tells you.

### Add or change a command

1. Click the **commands** tab, then **+ new command**.
2. Type the **Name**, **Params** (for example `selector: String, timeout_ms: Integer`), **Returns** and **Language**: **Rust**, **Python**, **JavaScript**, **TypeScript** or **Flow**.
3. Press **Create command**.

Development creates the command with a starter body and opens it: a flow opens in the flow editor, anything else in the code pane.

In the code pane you can change the body, **params**, **returns** and **imports**. Press **Save** *name*, or Ctrl+S. Development compiles the command when you save it. If it doesn't compile, the error appears above the code, and your change is still saved.

To leave the code pane, press **‹ commands**. With unsaved changes you get three choices: **Save and go back**, **Discard changes** or **keep editing**.

Each command row also has **details** (description, signature, language, tags, security), **meta** (description and tags) and **delete**. A deleted command can be restored: press **Revert** in the message that appears, or ↩ on its chip in the strip.

### Edit a flow

Click a flow command, the rows marked `flow`. With WebGL, the 3D flow editor opens.

- Click a kind under **node kinds** to add a step. If a wire is selected, the new step goes into that wire.
- Drag between an input and an output to connect them. Del removes the selected wire or step.
- **tidy** and **untangle** arrange the steps. **undo** and **redo** undo and redo the last change.
- A flow can have several cases, shown as tabs at the top. **+** adds a case and **×** deletes one.
- **save** stores the flow. If someone saved it after you opened it, choose **load theirs**, **keep mine** or **cancel**.

The panel on the right lists your unsaved changes and the saved history of this flow, with **revert** on each older version.

### Run or debug a flow

- **run ▸** asks for the arguments (if the flow has any), really runs the command and shows the result. It runs the **saved** flow. If you have unsaved changes, the result says so.
- **debug ⏯** steps through the flow as it is in the editor, unsaved changes included. Use **over**, **into**, **out**, **continue**, **pause**, **back** and **stop**, or drag the timeline. Click a step's dot to set a breakpoint. You can't edit while a debug session is open.

### Set who can use a library, a control or a command

Each has its own security, shown as a line such as "Control security: admin only". Each line lists the groups of users who may use it. See the **Security** app for groups.

1. Open the library's **change library security**, the control's **change control security**, or a command's security (click it in the command's header, or use its **meta**).
2. Type the groups, separated by commas. Leave it empty for admins only. `anonymous` means anyone, without signing in.
3. Press the button, then confirm. The confirmation shows who can reach it now and who can after the change.

A control's or command's change applies at once. A library's change is saved at once but applies after Newbound restarts.

### Run a command by hand

1. Press **Session** in the header.
2. Type the command as `lib.control.command`, and its arguments as JSON (for example `{"lib":"app"}`).
3. Press **run ▸**, or Enter in the arguments box.

Commands whose names begin with a read word (`list`, `read`, `get`, `search` and a few others) run at once. Any other command asks you to type its name first, because it may change data. Each call stays in the notebook as a cell with its output and time. **run again ▸** repeats it. **wipe** clears the notebook.

### Make a command run on a timer or an event

1. In the control box, press **timers/events**.
2. Press **set a timer** or **set a handler**.
3. For a timer: give it a name, choose the command, the first delay and, if it repeats, the interval. For a handler: give it a name, the app and the event name, and the command.
4. Press **set timer** or **set handler**.

It works at once, without a restart, so a timer with a short interval really runs. **edit** changes one, **remove** deletes one.

### Publish an app

Publishing creates an app from the control. Your peers can then install it from **Applications**.

1. Open the control. For a routable app, its name has to be the same as its library's.
2. Press **publish**.
3. If it says you're publishing as "Some Dev", type your name and organization and press **set identity**. Publishing signs the libraries with this name.
4. Check the fields (**name**, **desc**, **img**, **index**, **libraries**, **price**, **forsale**). The line next to the button shows the next version number.
5. Press **publish**. The libraries it packaged again (those that changed since the last publish) are listed below.

### Manage a library

Open a library. The bar under its name has:

- **meta**: the description and tags. Tags are for sorting, not security.
- **assets**: the library's files, served at `/app/asset/<lib>/<name>`. Open, **Rename** or **Delete** a file, or write a new one under **Write an asset**.
- **rust settings**: the crate settings for Rust commands. Check the **ffi** box to build the library so its commands reload without a restart.
- **rebuild**: **Rebuild now** compiles the library's commands again from what is stored.
- **archive**: the last published version, with a download link.
- **delete library**: only works when the library has no controls left.

Deleting a control or a library, and other delete buttons in Libraries, ask "really delete?" first: click again within a few seconds to confirm.

### Work with git

Press **Git** in the header. Each repository on this device has one row with its branch and state: uncommitted changes, commits to push, commits that master doesn't have yet, and whether master moved.

The normal way to work: press **start branch…**, make changes, and let the sweeper commit and push them every five minutes (when **⟳ auto** is on for that repository). When the work is good, press **merge → master**. When it isn't, press **abandon…** and start the next branch. **update from master** brings new commits from master into your branch.

**more ▾** has the rest: **status**, **store**, **log**, **diff**, **commit…**, **commit unit…**, **untrack generated**, **publish**, **push**, **checkout…**, **fetch**, **edit** and **remove**.

### Install a library from git

1. Press **Git** in the header, then **⇩ import from git**.
2. Paste the repository's URL and press **import**.
3. Wait while Newbound downloads and builds it, then reload the page.

Some libraries need one restart before their commands work. The message says so.

### Plugins (advanced)

A plugin is a control that adds itself to another app's page. **Plugins** in Libraries lists the plugin registrations on this device. **Add registration** offers the installed plugins that aren't registered yet, or **custom…** for one you type by hand. Changes apply when the page loads again.

AI features, such as a chat on the control page or in the session, come only from the optional Agent add-on, which uses these plugin slots. Without it, Development works the same, with no AI.

## Features

Getting around

- `DEV-01` Development opens on **Libraries**. The header shows **Development**, then the library and the control, and clicking **Development** or the library returns there. **You**, at the right, is the signed-in person's menu.
- `DEV-02` Only admins can open Development. Anyone else is sent to the sign-in page, and almost every Development command refuses them.
- `DEV-03` In Development, **Newbound search** (Ctrl K or ⌘K) also matches library and control names, and from three characters also searches commands, facets and assets. A code match opens its control on the right tab or command.
- `DEV-04` An address ending in `#/ctls/<lib>/<control id>` opens that control, and `/cmd/<name>` or `/facet/<name>` after it opens that command or facet. **Edit** in Applications uses it.

Libraries

- `DEV-05` Each library card shows its name, number of controls, version, project and, unless it's open to everyone, its security groups ("admin" when only admins can use it).
- `DEV-06` **Find a library…** and **All projects** filter the cards. With no match, it says "No libraries match. Try another name or project."
- `DEV-07` **New library** accepts lowercase letters, digits and `_`, starting with a letter, refuses a name that exists, and opens the new library.
- `DEV-08` An open library shows its description, its security line and its controls as cards, sorted by name. Each card shows the groups, the description and six dots for its facets, explained in a legend below.
- `DEV-09` **New control** uses the same name rules, refuses a name the library already has, and opens the new control on its page, admins only.
- `DEV-10` **delete** on a control card asks "really delete?" and deletes the control with its commands, timers, event handlers and save history. It refuses the main control of a published app.
- `DEV-11` **meta** on a library, a control or a command saves its description and tags. A description can be replaced but not cleared here.
- `DEV-12` **assets** lists the library's files with their sizes, and offers **Rename**, **Delete** and **Write an asset** (from text, or from a file path on the server).
- `DEV-13` **rust settings** shows and saves the library's project (`root` in `meta.json`), crate types, **ffi** switch and dependencies.
- `DEV-14` **rebuild** compiles the library's commands again and shows the result, or the compiler's error.
- `DEV-15` **archive** shows the last published version and its author, with a download link, or says there's no archive yet.
- `DEV-16` **delete library** asks "really delete?" and refuses while the library has any controls.
- `DEV-17` **Plugins** lists the registrations with **Edit** and **Remove**, and **Add registration** offers the installed plugins that aren't registered yet. Changes apply on the next page load.

A control

- `DEV-18` The tabs are **html**, **css**, **js**, **data**, **scene** and **commands**. A missing facet says "none", and the commands tab shows the number of commands. The arrow keys move between tabs.
- `DEV-19` **html**, **css** and **js** are editable, and an empty one is created when you save it. **data** is read-only.
- `DEV-20` A changed tab gets a dot. **Save control** (or Ctrl+S / ⌘S) saves every changed facet, with the optional **label this patch**.
- `DEV-21` If a facet changed on the server since you opened it, a banner offers **load theirs** (your text is kept as a stash chip) or **overwrite anyway**.
- `DEV-22` The strip at the bottom lists every save to the control, newest first. ↩ undoes one as a new save, and refuses when the text has changed since.
- `DEV-23` The control box shows the first sentence of the description. **Details and config** shows the rest and the tags, with a "Config key" table when the description lists config keys.
- `DEV-24` The security of the library, the control and each command is shown separately, as the groups or "admin only", with "(anyone)" for `anonymous` and a ⚠ when the stored label and the real setting disagree.
- `DEV-25` Changing security asks you to confirm with the groups before and after. A control or command change applies at once and is read back. A library change applies after a restart.
- `DEV-26` **static** preview draws the HTML and CSS, and clicking an element opens the **html** tab at its line.
- `DEV-27` **live** preview runs the whole control, JavaScript included, and **↻ reload** restarts it.
- `DEV-28` **hide preview** / **show preview**, the width and the preview mode are remembered by this browser. ⛶ fills the page, and Escape leaves full screen.
- `DEV-29` **timers/events** lists the control's timers and event handlers. **set timer** and **set handler** create or replace one by name and take effect at once. **remove** asks "sure?" first.
- `DEV-30` **publish** shows the identity it signs with and asks you to set yours while it's the default "Some Dev". It shows the next version, and after **publish** lists the libraries it packaged.
- `DEV-31` **scene** opens the 3D scene editor with **play ▸**, **+ node…**, undo, redo, diagnostics and save. Without WebGL it shows the scene as read-only text.

Commands

- `DEV-32` **commands** lists each command with its language, parameters, return type, security and description, and **details**, **meta** and **delete** buttons.
- `DEV-33` **+ new command** checks the name and the parameters, creates the command with a starter body in **Rust**, **Python**, **JavaScript**, **TypeScript** or **Flow**, and opens it.
- `DEV-34` The code pane edits the body, **params**, **returns** and **imports**. Saving compiles the command and shows any compile error, while keeping the change.
- `DEV-35` Leaving the code pane with unsaved changes offers **Save and go back**, **Discard changes** or **keep editing**.
- `DEV-36` **delete** on a command asks you to confirm, then shows a message with **Revert**. Its chip in the strip can restore it too.

Flows

- `DEV-37` A flow command opens in the 3D flow editor, or in a read-only 2D viewer when the browser has no WebGL.
- `DEV-38` In the flow editor you add steps from **node kinds**, wire inputs to outputs, delete with Del, add and delete cases, and use **undo**, **redo**, **tidy** and **untangle**.
- `DEV-39` **save** stores the flow, and a conflict offers **load theirs**, **keep mine** or **cancel**. The history panel offers **revert** to an older version, as a new save.
- `DEV-40` **run ▸** asks for the arguments, really runs the saved flow, shows the result, and says when unsaved changes weren't included.
- `DEV-41` **debug ⏯** steps through the flow as edited, with step over, into, out, back, continue, pause, stop, a timeline and breakpoints. Editing is locked until you stop.

Session

- `DEV-42` **Session** runs `lib.control.command` with JSON arguments and keeps each call as a cell. Commands whose names begin with a read word run at once, and others ask you to type the name. This browser keeps the last 40 cells.

Git

- `DEV-43` **Git** lists each repository on this device with its branch and state. Clicking a commit count lists those commits.
- `DEV-44` **start branch…** asks for the new branch's name, **merge → master** and **abandon…** ask you to confirm, and **update from master** runs at once. Each is disabled when it doesn't apply.
- `DEV-45` **⟳ auto** turns automatic commits on or off for a repository. The sweeper fetches every repository every five minutes and commits and pushes branches that have it on, never master or main. **⟳ sweep now** runs it at once.
- `DEV-46` **+ register repo** adds a repository by name and path. **⇩ import from git** turns a repository URL into a library on this device.

## Your data

- Everything you build is stored on this device, in the Newbound folder: each library in `data/<lib>/`. When git is installed, a library made with **New library** or **⇩ import from git** is a git repository in `repositories/<lib>/`, and `data/<lib>` links to it.
- The save history of each control stays on this device. It isn't in git, and deleting a control deletes it.
- Your git repositories go only where their `origin` points. The sweeper pushes branches of repositories with **⟳ auto** on. Nothing else is uploaded.
- **⇩ import from git** downloads from the URL you paste.
- When you publish, the libraries are packaged on this device. Peers in your `update` or `admin` groups can download them, for example to install the app from **Applications**.
- This browser remembers the preview settings and the session notebook.

## What it doesn't do yet

- There are no buttons to update or remove a library imported from git, to unpublish an app, or to move a control to another library. Each exists only as a command (`dev.github.update`, `dev.github.remove`, `dev.code.unpublish_app`, `dev.code.move_control`).
- A description can't be cleared from **meta**, only replaced.
- Rust code in the code pane is colored as JavaScript.
- **publish** needs the `zip` program on Linux and macOS. Without it, publishing stops with a clear error and changes nothing.
- A library's security change applies only after a restart.
- **run ▸** runs the saved flow, not the one in the editor. Use **debug ⏯** to try unsaved changes.
- The session decides from a command's name whether to ask first. A command whose name starts with `get_` or `list_` runs at once, even if it changes data.
- Timers and event handlers really run as soon as you save them.

## If something goes wrong

| What you see | What to do |
|---|---|
| Development sends you to the sign-in page | Sign in as a user in the `admin` group. |
| "lowercase letters, digits and _ only, starting with a letter" | Remove capitals, spaces and other characters from the name. |
| A save banner says the facet changed on the server | Press **load theirs** to see their version (yours stays as a stash chip), or **overwrite anyway**. |
| ↩ says it can't revert cleanly | The text changed after that save. Edit it by hand instead. |
| A command saves but shows a compile error | Your change is stored. Fix the error and save again. |
| **delete library** fails | Delete the library's controls first. |
| A control can't be deleted or moved | It's the main control of a published app. Unpublish it first with `dev.code.unpublish_app`. |
| Publishing says the identity is missing or "Some Dev" | Type your name in the identity form and press **set identity**. |
| Publishing fails with a `zip` error | Install the `zip` program on this computer. |
| A library's new security has no effect | Restart Newbound. |
| **static** says there's nothing to render | The control has no HTML. Choose **live** to run its JavaScript. |
| The flow or scene editor shows text, not 3D | The browser has no WebGL. Try another browser. |
| **start branch…** is disabled | Finish the merge or resolve the conflicts first. Hold the mouse over the button to see why. |
| A new library doesn't appear in Libraries | Reload the page. |
