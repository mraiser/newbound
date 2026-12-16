# Newbound "Shelf & Bench" — Frontend Design Specification

> **Read with [`DESIGN.md`](DESIGN.md).** This is the base spec, written for the Dev app in July 2026. `DESIGN.md` extends it to every app and changes it in nine listed places; where they disagree, `DESIGN.md` wins.

**Version 1.5 · July 2026 · Status: concept approved, clickable mockup exists, M0–M3 implemented, owner's gap review folded in (Part IX)**

This document specifies a complete redesign of the Newbound IDE frontend. It is written to be self-contained: a designer or AI with no prior exposure to Newbound and no access to its source code should be able to read this document and design or implement the frontend correctly. Part I explains the platform; everything after it is the design.

A clickable mockup of this concept exists ("Newbound Bench — IDE concept v1"). Where this document and the mockup disagree, this document wins.

---

## Part I — The platform you are designing for

### 1.1 What Newbound is

Newbound is a self-contained web application platform written in Rust. It is simultaneously:

- **A runtime** — a server binary that hosts and executes apps.
- **An IDE** — apps are created and edited in the browser, served by that same runtime. There is no separate build/deploy step from the author's point of view.
- **An app format** — apps are structured bundles of metadata and code that the runtime understands natively.
- **A P2P network layer** — Newbound instances can connect to each other as peers and invoke each other's commands remotely. (The flagship app uses this to have rented cloud GPU workers join the main site as peers and pick up jobs.)

The flagship proof-of-scale app is **OneShotLoRA**, an ML SaaS (users upload media, the system trains a LoRA model on rented GPUs, ~15–25 minutes end to end). It spans five Newbound libraries and ~286 commands. The IDE you are designing must comfortably navigate a system of that size.

### 1.2 The object model — this is the entire hierarchy

Newbound has **no folders and no arbitrary nesting**. The full containment hierarchy is exactly two levels deep:

```
Library
├── Assets        (images, fonts, static files)
└── Controls
    ├── HTML      (the control's markup, with {{mustache}} template slots)
    ├── CSS       (the control's styles)
    ├── JS        (the control's client-side behavior)
    ├── JSON Data (inline default/config data for the control)
    ├── 3D        (three-dimensional scene components, currently THREE.js-based)
    └── Commands  (callable functions — the control's verbs)
```

Definitions:

- **Library** — the top-level unit of code organization, distribution, and permissioning. A library has an id (e.g. `gudrun`), a version number, an author signature, and reader/writer permission lists. Libraries can be published/sold in an app-store model.
- **Control** — a component that lives in a library. A control typically renders as a piece of UI (its HTML+CSS+JS), but a control can also be logic-only (only commands, no UI facets). We call the six kinds of content a control can carry its **facets**.
- **Command** — a named, typed, callable function attached to a control. A command declares its parameters (name + type), its return type, its permission groups, and its implementation language: **rust**, **js**, **python**, or **flow** (see 1.4). Commands are the universal unit of logic: they are called from a control's JS, from other commands, from other controls, remotely over P2P, and by AI agents.
- **Asset** — a static file belonging to a library.
- **Application** — a thin descriptor (name, icon, description, index control, price/publishing metadata) that points at a library's controls to form an installable/sellable app.

There is nothing else. Every piece of a Newbound system is one of these, and any UI that implies deeper nesting misrepresents the platform.

### 1.3 The storage model — and the two forbidden edits

On disk, all of this maps to a **flat key/value store** in a `data/` directory. Object IDs are opaque generated strings (e.g. `stskpj183421d8115xd3f`), sharded into subdirectories by ID prefix. A command's metadata lives in a JSON record; its body lives in a sibling file (`<id>.rs`, `<id>.js`, `.py`). The runtime **generates** compilable source trees (`src/`, `runtime/`) from these records and rebuilds itself.

Two hard constraints follow, and they shape this entire design:

1. **Never edit files in `data/` directly.** The flat store has internal invariants (hashes, signatures, cross-references). Hand-editing almost always corrupts the environment.
2. **Never edit the generated source in `src/`/`runtime/`.** It is regenerated from `data/`, so hand edits are silently lost.

**Consequence:** the *only* legitimate write path is through the platform's own commands. The IDE frontend must therefore be a pure client of a command API (Part VI) — it never touches disk paths, and it never shows disk paths to the user. File paths, shard directories, and generated IDs are implementation details that must not appear anywhere in the UI.

### 1.4 flowlang

Newbound includes a visual dataflow language, **flowlang**, directly inspired by **Prograph CPX** (a 1990s commercial visual language). A flow command is a graph, not text: operations are boxes with input terminals on their top edge and output terminals on their bottom edge; data flows downward along wires. Branching is **case-based**, faithfully Prograph: a constant node with an input acts as a *matcher*, condition rules on operations (`next` / `terminate` / `fail` / `finish`) fire on match or mismatch, and `next` falls through to the case's chained *next case* — there is no dedicated branch node. The IDE must include a first-class graphical editor for flow commands (§4.3).

### 1.5 The current frontend, and the replacement rules

The current IDE frontend works but predates this design. It uses jQuery throughout, CodeMirror for code editing, and THREE.js for 3D. The rules for the new frontend:

- **The new frontend must be built out of Newbound controls itself** — it is a Newbound app, dogfooding the platform (see Part VII). It must be editable *with itself*.
- **Third-party libraries are avoided wherever possible.** Where one genuinely must be used (a code editor, a 3D engine), it is wrapped in a Newbound library that exposes Newbound-native touchpoints (commands and control facets), so no other control ever talks to the third-party API directly. Concretely: CodeMirror and THREE.js get wrapper libraries; jQuery is dropped entirely (vanilla DOM).
- **Humans and AI agents must share one write path.** The platform ships an `agent` library whose commands let an LLM read, patch, create, and invoke commands. The new IDE's editors call *the same commands*. There is no privileged internal API for the UI. This is a load-bearing architectural decision: it gives every edit — human or agent — the same history, the same conflict handling, and the same permission checks.

### 1.6 Who this IDE is for

Two audiences, explicitly:

1. **"Vibe coders"** — less-technical builders who think in terms of what they want, not in terms of file systems and build tools. Design lineage: HyperCard (everything is a card you can flip over and edit), Jupyter (poke at live code, outputs stay put), no-code/low-code tools (task- and dataflow-oriented).
2. **AI agents** — LLMs building and modifying apps through the command API. The UI and the agent API are two skins over the same verbs, so improving one improves the other.

A traditional file-tree IDE serves neither audience. That is the premise of this design.

---

## Part II — Design principles

Every screen decision below derives from five principles. When extending the design, check new ideas against these.

**P1 — The structure is the navigation.** Newbound is two levels deep, so the IDE's navigation is two levels deep: Library ▸ Control. There is no file tree, no folder pane, no path bar. The breadcrumb never grows a third segment (a command opens *within* its control's context). This is presented to users as a feature, not a limitation — the UI copy says so: *"two levels. that's the whole tree."*

**P2 — Edit where it runs (in-situ).** The primary editing surface is the *running control itself*, not a text buffer. You point at the rendered thing; the IDE opens the source that produced it. The pointer replaces the file tree as the way you find code.

**P3 — One door for humans and agents.** Every save is a patch applied through the public command API (`patch_control_ui`, `patch_command_body`, …). The IDE gets undo, history, attribution ("you" vs "agent"), and conflict detection for free, and an agent's edit is indistinguishable in kind from a human's.

**P4 — Self-hosted, so ruthlessly simple.** The IDE is built from Newbound controls with no framework. This is a real constraint on design ambition: every component in this spec must be buildable with plain HTML/CSS/JS. The component inventory (Part VII) is deliberately small.

**P5 — Progressive disclosure.** A beginner sees cards, live previews, and forms. Code, graphs, and JSON are one click deeper, always in context. Nothing requires understanding the storage model, the build system, or Rust to get started.

**Non-goals** (things this IDE deliberately is not): a file manager; a general-purpose text editor; a git client; a terminal. It also does not expose: disk paths, generated IDs, shard directories, or the `data/`↔`runtime/` mirror. Nor does it include bug fixes to legacy library UIs (notably the `security` library's plaintext-password field in Edit User) — those are separate tickets against the legacy IDE, not part of the `bench` build.

---

## Part III — The concept: Shelf & Bench

The organizing metaphor, in one sentence: **libraries are shelves of cards; you pull a card onto the bench and edit it where it runs.**

- A **Library** renders as a **stack of cards** on the Shelf.
- A **Control** renders as a **card** — paper-white, physical, liftable.
- The **Bench** is the workspace where one card sits *live and running*, with its six facets attached as tabs.
- The **Flow editor** is a full-screen canvas for a single flow command.
- Two **drawers** slide over any screen: the **Session** (a notebook over your commands, bottom) and the **Agent** (an LLM collaborator, right).

### 3.1 Screen inventory

| Surface | Purpose | Route depth |
|---|---|---|
| Shelf | Browse libraries; fan out a library's controls | Level 0–1 |
| Bench | Edit one control in place, across all facets | Level 2 |
| Flow editor | Edit one flow command as a graph | Level 2 (within control context) |
| Session drawer | Run commands interactively, notebook-style | Overlay, any screen |
| Agent drawer | Converse with the agent; review/apply its patches | Overlay, any screen |
| Jump | Global search over libraries/controls/commands | Popover, any screen |

### 3.2 The frame (persistent chrome)

A single 52px top bar is the only persistent chrome:

- **Wordmark** (left): `⬡ newbound`, geometric letterspaced type. Click → Shelf.
- **Breadcrumb**: mono type. States: `shelf` → `gudrun ▸ job_card` → `gudrun ▸ job_card ▸ get_status` (the third element is a *command context suffix*, styled as part of the control segment — visually it never reads as a third navigation level). A persistent faint caption follows it: `· two levels. that's the whole tree`.
- **Jump** (right): search input, `⌕ jump to anything…`. See §4.6.
- **Drawer toggles**: `▤ session` and `✦ agent` buttons; lit (amber border) when their drawer is open.
- **`?`** — reopens the intro/help overlay.

No left sidebar. No tab strip of open files. One card on the bench at a time (deliberate: focus, and honesty about the editing model — you are editing *the* control, not a buffer copy).

### 3.3 First-run overlay

On first launch, a dismissible overlay states the concept and the four things to try (click the live card; open a flow; apply an agent patch; run a session cell). It is the one place the design explains itself in prose; everywhere else the structure must carry the meaning.

---

## Part IV — Screen-by-screen specification

### 4.1 The Shelf

**Layout.** Centered column, max-width ~980px. Header: title "The shelf" + one explanatory sentence. Below it, library stacks in a responsive card grid (200px min column), grouped under uppercase mono section labels. Grouping is semantic and truthful — e.g. "platform" (the runtime's own libraries) vs. an app's libraries ("oneshotlora — the worked example"). Grouping data comes from library metadata, not folders.

**Stack (library card) anatomy.** Dark panel card with two offset "stacked paper" edges peeking above its top border (pure CSS pseudo-elements) to read as a pile of cards. Contents: library name (mono, 14px), a one-line stat row (`5 controls · 21 commands · v61` — real numbers from the API), a 1–2 line description. Hover: lift 2px, border lightens. Selected: amber border.

**Fan (control listing).** Clicking a stack fans its controls out below the grid (the shelf scrolls to it). Header: library name (amber, mono) + caption. Controls render as **paper cards** — warm white (`--paper`) on the dark ground, the first appearance of the figure/ground rule (§5.1): *content is paper; tool chrome is graphite.* Card anatomy:

- Control name (mono, semibold).
- 1–2 line description.
- **Facet dots**: six 8px dots in fixed order (html · css · js · data · 3d · commands), each either its facet hue (present) or blank paper-grey (absent). This lets a user scan a library and instantly see which controls are UI, which are logic-only (only the magenta commands dot lit), which have 3D, etc.
- A trailing **ghost card** `+ new control` (dashed border) — creation lives where creation happens, not in a menu. It invokes the same `add_control` command the agent uses.

**Interactions.**

| Action | Result |
|---|---|
| Click stack | Fan opens/updates below; stack marked selected |
| Click control card | Bench opens with that control |
| Click ghost card | New-control flow (name prompt → `add_control` → Bench, empty) |
| Click wordmark / breadcrumb `shelf` | Return here, fan state preserved |

**Empty states.** A new library's fan shows only the ghost card plus one line of copy. A brand-new instance's shelf shows the platform group plus a "create your first library" stack-shaped ghost.

### 4.2 The Bench

The heart of the IDE. **Layout:** two columns over a full-width footer.

```
┌────────────────────┬──────────────────────────────────┐
│  LEFT (400px)      │  RIGHT (fluid)                   │
│  ● live preview    │  [html][css][js][data][3d][cmds] │
│                    │  ┌────────────────────────────┐  │
│  ┌──────────────┐  │  │                            │  │
│  │  THE CONTROL │  │  │   editor pane (per facet)  │  │
│  │  (running)   │  │  │                            │  │
│  └──────────────┘  │  └────────────────────────────┘  │
│  in-situ hint copy │                                  │
├────────────────────┴──────────────────────────────────┤
│  patches:  (p29 agent·css) (p28 you·html) (p27 …)     │
└───────────────────────────────────────────────────────┘
```

#### 4.2.1 Live preview (left column)

- Caption row: `● live preview` (pulsing green dot) + `lib ▸ control` in faint mono.
- The control renders **for real** inside a framed, sandboxed container — not a screenshot, not a static approximation. It runs its actual HTML/CSS/JS with its JSON Data facet supplying default/sample values for template slots. It sits on the dark panel as a paper card with a real drop shadow: the object being made, lit on the workbench.
- Below: a permanent two-line hint: *"**In-situ editing:** this is the control, running. Click any element on it and the bench opens the source that produced it — the pointer replaces the file tree."*

**Sandboxing (decided):** the preview mounts the control in a **shadow-root** with a whitelisted `cmd()` bridge injected on that shadow's realm — chosen over an iframe for zero postMessage plumbing and direct DOM access (the in-situ pick overlay reads real DOM, not a serialized snapshot). Scope of this isolation, stated honestly: **styles and DOM structure are scoped; JS execution is not** — the previewed control's JS runs in the IDE's realm and can reach past the shadow boundary, patch globals, or block the event loop. Acceptable for v1 (previewed controls are the user's own local code); revisit with an iframe if untrusted controls are ever previewed. Command calls made by the previewed control (e.g. a status poll) execute for real against the runtime through the bridge, so the preview is *live*; destructive commands should be interceptable (out of scope for v1; note in the preview caption if calls are stubbed).

#### 4.2.2 In-situ picking — the signature interaction

- **Hover** over any element in the preview: amber outline (2px, offset 2px) plus a small amber tag above it naming the source: `html · .jc-title`, `css · .jc-fill`, `js · render_eta()`. The tag teaches the mapping before the user ever clicks.
- **Click**: the right side switches to the mapped facet (its chip flashes amber twice), the mapped source lines get a highlight bar (amber left edge, warm translucent fill), and the editor scrolls them to center.
- Mapping granularity: an element maps to the HTML lines that produced it; *visual* properties (the progress bar's fill) may map to CSS rules instead; *behavioral* text (a live ETA string) may map to the JS function that writes it. The renderer must annotate rendered DOM with source spans to enable this (e.g. `nb-src` attributes emitted at template-render time — an implementation requirement on the runtime's renderer, and a prerequisite for this whole interaction).
- Escape or clicking empty editor space clears the highlight.

This interaction is the design's thesis statement. If an implementer builds only one thing well, it is this.

#### 4.2.3 Facet chips

Six tabs, fixed order, each with its hue dot: `html` `css` `js` `data` `3d` `commands`. Styling: mono lowercase, folder-tab shape (rounded top corners, open bottom edge merging into the editor panel). The commands chip shows a count badge. Facets the control doesn't carry yet still render (dimmer) — clicking one offers to create that facet, because absence of a facet is a normal, visible state (cf. facet dots on the shelf), not an error.

#### 4.2.4 Editor panes, per facet

All code panes share: dark inset panel, line numbers in a fixed gutter (faint, tabular), 12.5px mono, generous 1.75 line-height, syntax tinting drawn from the facet hues (tags coral, selectors/attributes sky, strings soft green, keywords violet). Code editing itself is provided by the wrapped CodeMirror library (Part VII) configured to match these tokens exactly — the wrapper, not CodeMirror's defaults, owns the theme.

- **html** — the control's template, `{{slot}}` expressions visible. Declarative command bindings (e.g. `nb-cmd="cancel_job"` on a button) are first-class syntax and should be token-highlighted distinctly.
- **css** — the control's stylesheet. Edits reflect in the live preview immediately on save (§4.2.5).
- **js** — the control's client behavior. The pane surfaces the platform idiom in the sample code: `cmd("lib/ctl/command", {args})` is how JS calls commands.
- **data** — the JSON Data facet. v1: JSON text pane with a one-line note ("the card's defaults"). v2: auto-generated form view (key → typed input) with JSON as the "advanced" toggle — this facet is the least-technical user's main lever, so the form view matters.
- **3d** — Phase 2 (see §4.7). v1 shows a styled placeholder: an animated CSS-3D **exploded view** of the control (its base card with translucent html/css/js layers hovering above it, each labeled and hue-coded) plus copy: *"The control as a physical object. Pull a layer toward you to edit it… The 3D control editor and behaviour editor slot in here, driven by the same patch commands as everything else."* The placeholder does double duty as a teaser and as a statement of the physical-context design direction.
- **commands** — not a code pane; a **table of the control's verbs**. One row per command: name (mono) · type badge (flow/rust/js/python, hue-coded) · signature `(jobid: String) → Object` · permission-group chips · an `open ▸` action. Flow commands open the Flow editor (§4.3); text-language commands open a code pane *in place of the table* with a back affordance (the breadcrumb gains the command-context suffix either way). Row for creating a new command at the bottom (same ghost pattern as the shelf).

#### 4.2.5 Saving: everything is a patch

There is no Save button in the traditional sense. Committing an edit (⌘S / an inline "apply" affordance on the dirty pane) sends the change as a **patch** through the command API (§6.2) and, on success:

1. The live preview re-renders (regeneration is part of the command's contract).
2. A **patch chip** appends to the timeline (below).
3. A toast confirms with the real pipeline stages: `patch_control_ui → applied · regenerated · live`.

On a `stale_base` conflict (someone — likely the agent — patched the same facet since you loaded it): non-blocking banner in the pane: "This facet changed under you (p31 · agent). Review theirs / rebase mine." v1 may simply reload-and-reapply with the user confirming; the UI contract is that a conflict is *surfaced*, never silently lost.

#### 4.2.6 Patch timeline (bench footer)

A single horizontal strip, always visible on the Bench: `patches:` followed by reverse-chronological chips. Chip anatomy: facet hue dot · author (`you` in sky, `agent` in magenta) · patch id (`p29`) · facet · short label ("brand amber + radius"). New chips slide in with an amber border that fades. Right-aligned caption, permanently: *"every save is a patch through `patch_control_ui` — you and the agent use the same door."*

Interactions (v1.5+): hover → full diff tooltip; click → diff view; revert action per chip (applies the inverse patch as a *new* patch — history is append-only).

### 4.3 The Flow editor

Full-screen, three columns: **palette (170px) · canvas (fluid) · inspector (290px)**.

**Canvas.** Dotted-grid dark ground (26px dot pitch). Sticky header: `← job_card` back button + `gudrun ▸ job_card ▸ get_status (flowlang)` title. The graph reads **top to bottom** — Prograph semantics, restated here for implementers who've never seen it:

- **Entry bar** (pill, dark): `⌘ params — jobid`. One output terminal per declared parameter. The command's *signature* is the graph's top edge.
- **Operation nodes** (paper-white rounded rects — content is paper, per the figure/ground rule): a title line (`▤ fillmore.queue.read` — note commands from *other libraries* are called by qualified name) and a faint subtitle stating the data transform (`jobid → job`). Input **terminals** (small circles) sit on the node's top edge; output terminals on its bottom edge.
- **Wires**: bezier curves, faint grey, 1.8px; each carries a mono label with name and type (`job : Object`). The active/hot path may render amber.
- **Constant/matcher nodes** (pill shape): `◇` with no inputs emits its literal; **with an input it matches** — the operation succeeds iff the input equals the literal.
- **Condition flags**: any operation may carry `⚑ next | terminate | fail | finish`, firing on match or mismatch. This is flowlang's entire control flow: `next` falls through to the case's **next case** (rendered as case tabs on the canvas), `terminate` aborts the flow, `finish` ends a loop iteration. There is no dedicated branch node — branching = matcher + condition + next case.
- **Local sub-flows** (`▣`): a nested case inside a node; double-click drills in, with case breadcrumbs to climb back out.
- **Exit bar** (pill, dark): `⌘ return — status`. All branches reconverge here; a flow command has one typed return.

**Palette.** Vertical list of placeable node kinds with glyphs: `▤ command call · ⚙ primitive · ▣ local sub-flow · ◇ constant/matcher · ⌘ params/return`, plus the affordance rule: *"Drag a node onto a wire to splice it in."* (Splicing — dropping a node on an existing wire to interpose it — is the primary insertion gesture; free placement + manual wiring is the secondary one.) The palette must mirror flowlang's actual node vocabulary; if flowlang gains node kinds, the palette follows the language, never the reverse.

**Inspector.** Empty state: *"Select a node. Command-call nodes link straight to the command they invoke — the graph is the code, not a picture of it."* Selected state: node name, kind badge, description, and a key/value table (for a command-call node: lib, ctl, type; for a constant: its type). For command-call nodes, an **open ▸** action jumps to that command on its own control's bench — this is how cross-library navigation happens *from use to definition*, replacing "go to file."

**Semantics note.** The editor edits flowlang's native graph representation through the command API (a flow command's body *is* the graph). It is not a diagramming tool annotating text code; there is no text form the user is being protected from. Wire format, verified against the flowlang crate's interpreter: a **Case** is `{input, output, cmds, cons, nextcase}`; operations are `primitive | command | local | constant`; connections reference `[cmdIndex, terminalName]` with `-1` meaning the case's input bar and `-2` its output bar; terminal nodes carry Prograph's `list`/`loop` iteration annotations. Full documentation lives with the implementation (`docs/flowlang-format.md` in the bench workspace).

**Authoritative references (from the platform owner):** flowlang's format and execution semantics are defined by the flowlang crate — `mraiser/flow` on GitHub, `src/code.rs`; an example flow command record lives in that repo under `data/testflow/…/*.flow`. The in-browser `flow-interpreter` JS is a partial implementation and is **not** authoritative.

**v2:** live data tokens — running the command from the flow editor (or from a session cell) animates values flowing down the wires, Prograph-style. This is the single highest-value debugging feature for the target audience; design the wire/terminal geometry so tokens have somewhere to sit.

### 4.4 The Session drawer

Slides up from the bottom (~280px, rounded top corners), over any screen. Header: `▤ session` + caption *"a notebook over your commands — every cell is a call, outputs stay put."*

**Cell anatomy.** Bordered rows, Jupyter lineage made explicit:

- Input line: `[n]` gutter index (amber) + the call in mono with semantic tinting — `agent.code.list_controls lib="gudrun"` (library.control in sky, args in green). A `run ▸` button on unexecuted cells; after running it becomes a timing stamp (`ran · 41ms`).
- Output block: the return value, pretty-printed, keys hue-tinted, monospace, horizontally scrollable, *persistent* — outputs stay put as the transcript grows.

Footer caption: *"Anything you can wire into a flow, you can poke at here first — prototype in the session, promote to a command."* **Promote** is a real v1.5 feature: a cell action that wraps the call (or a selected run of cells) into a new flow command via `upsert_command` — the notebook-to-program bridge that makes the session a prototyping surface rather than a console.

The session is scoped to the user, persists across screens and visits, and is itself powered by `invoke_command` — the drawer is a thin skin over the same API everything else uses.

### 4.5 The Agent drawer

Slides in from the right (400px), over any screen. Header: `✦ agent` + caption *"edits through the same commands the IDE uses."*

**Conversation.** Chat bubbles: user right-aligned (dark panel), agent left-aligned with a mono eyebrow naming the responding machinery (`agent · llm`). The agent's prose names its target precisely (`gudrun ▸ job_card`) and states *what will change* before any change happens.

**Patch cards** — the centerpiece. When the agent proposes an edit it renders as a card, not prose:

- Header: facet dot + `patch · css · gudrun ▸ job_card`.
- **Unified diff** on near-black: context lines faint, deletions red-tinted `-`, additions green-tinted `+`.
- **The underlying call, shown honestly** in faint mono: `agent : patch_control_ui { lib:"gudrun", ctl:"job_card", part:"css", base:"9c41f2", ops:[replace ×2] }`. This line is doing rhetorical work: it proves the agent has no secret door.
- Actions: **Apply patch** (amber, primary) / **Dismiss** (quiet).

**On Apply:** the patch goes through the same pipeline as a human save (§4.2.5): live preview updates *visibly*, timeline gains `p29 · agent · css`, the card's button becomes `Applied · p29 ✓` (disabled), and the bench navigates to the patched facet with the changed lines marked. The user should *see the card change* the moment they click — that closed loop is the trust-building moment of the whole product.

Agent-authored patches are visually identical to human ones everywhere except the author tag. Provenance is metadata, not a caste system.

### 4.6 Jump (global search)

Popover under the top-bar input. Searches libraries, controls, and commands by name (backed by `search_commands` / `list_*`). Result rows: kind badge (lib/ctl/cmd, hue-coded) · name (mono) · faint context path (`gudrun ▸ job_card`). Enter/click navigates: lib → shelf with fan open; ctl → bench; cmd → bench with the command open (flow or code). Keyboard: `⌘K` focuses; arrows + enter navigate. Jump is the *only* global search; there is no project-wide text search in v1 (commands are searchable by name and description through the API; full-text body search is a v2 API addition).

### 4.7 Deferred surfaces (design intent locked, build later)

- **3D control editor / behaviour editor (Phase 2).** Direction (committed): the control as a physical object in space; its facets as literal layers you pull toward you to edit; behaviour edited in physical context. Powered by `patch_control_3d` when it lands. The wrapped THREE.js library is the substrate. The 4.2.4 exploded-view placeholder is the visual seed.
- **Asset manager.** Per-library asset grid (upload, preview, reference-copy). Slots into the shelf's fan as a seventh "assets" card group.
- **Data-facet form view** (§4.2.4 v2).
- **Diff/history browser.** The patch timeline, expanded to a full screen with filtering by author/facet/date and revert.
- **App/publishing surface.** Library metadata editing (name, icon, description, price, readers/writers) — currently `app.properties`/`meta.json` territory; must become a form, never raw JSON.
- **Multi-user presence.** The patch model (hashes + append-only journal) is deliberately concurrency-ready; presence indicators and shared benches are v3.

---

## Part V — Visual design system

### 5.1 The one rule that governs everything

**Content is paper; the tool is graphite.** The thing being made (a control card, a flow operation node, output data) renders warm paper-white. The tool around it (chrome, panels, editors, drawers) renders dark warm-grey graphite. The user's eye always knows what is *theirs* and what is *the bench*. Never put tool chrome on paper; never render the user's control dark.

The single amber accent means exactly one thing: *interaction* — selection, focus, primary action, "you are here." It is never decorative. Facet hues are identity, not interaction: they appear in dots, badges, syntax tinting, and diff/patch attribution, always the same six mappings.

### 5.2 Color tokens

| Token | Hex | Use |
|---|---|---|
| `--ground` | `#171A1E` | page background |
| `--panel` | `#1F242A` | bars, cards, drawers |
| `--panel-2` | `#262C33` | editor panes, nested surfaces |
| `--panel-3` | `#2D343C` | hover/raised states |
| `--line` | `#333B44` | borders |
| `--text` | `#D8DEE6` | primary text on dark |
| `--text-dim` | `#8A94A0` | secondary text |
| `--text-faint` | `#5C6672` | captions, line numbers |
| `--accent` | `#F0A63C` | amber — interaction only (see 5.1) |
| `--paper` | `#F6F4EE` | content ground (cards, nodes) |
| `--paper-edge` | `#D9D2C4` | borders on paper |
| `--ink` | `#2A2620` | text on paper |
| `--ink-dim` | `#7A7264` | secondary text on paper |

Facet hues (identity): html `#E2725B` coral · css `#56A3D9` sky · js `#EAD16C` straw · data `#A78BDA` violet · 3d `#62BD8C` green · commands `#D96BA0` magenta. Semantic (state, separate from accent): good `#4FAE6E` · danger `#C15A5A` (destructive actions only, see §5.6) · agent-attribution uses the commands magenta · human-attribution uses the css sky.

All neutrals carry a slight warm/cool bias (nothing is pure grey); the dark theme is the committed single theme of the product — the paper/graphite contrast *is* the light/dark story.

### 5.3 Typography

Three roles, system-stack based (self-hosting: no webfont dependency):

| Role | Stack | Use |
|---|---|---|
| Display | Futura, Avenir Next, URW Gothic, Century Gothic, Trebuchet MS | wordmark, screen titles; letterspaced (`.03–.22em`), weight 500, never bold |
| UI/body | system-ui | descriptions, copy, buttons |
| Mono | ui-monospace, SF Mono, Cascadia Code, Menlo, Consolas | **all structural labels** (names, breadcrumbs, chips, captions-as-labels), all code, all data |

The signature typographic move: **everything that names a platform object is mono; everything that explains is sans.** Uppercase mono labels get `letter-spacing: .14em` at 10px. Numbers in stat rows use `tabular-nums`. Body copy maxes ~62ch.

### 5.4 Shape, depth, motion

- Radii: 10px panels/cards · 8–9px chips/buttons · 4px (default) on the demo control itself · pills for bars/badges.
- Paper cards get real shadows (`0 6px 22px rgba(0,0,0,.45)`); graphite panels get borders, not shadows. Drawers get the heaviest shadow (they float above everything).
- Motion is functional and ≤350ms: drawer slides 250ms, hover lifts 120ms, patch-application transitions 350ms. Two permitted ambient animations only: the live-preview pulse dot and the exploded-view float. Everything respects `prefers-reduced-motion` (drawers snap, ambient animation stops).
- Focus: 2px amber outline, offset 2px, on `:focus-visible` everywhere. All interactive elements are real `<button>`/`<input>` elements.
- Truncation: mono name cells use `text-overflow: ellipsis` + native `title` tooltip on hover so the full string is always reachable; body copy wraps at ~62ch and is never silently truncated.
- Native form-control chrome is banned: no `<select>`, no `<input type="date">` / `type="color"`. Use the `dropdown` control in §7.1 (and equivalent bench controls as they land). Plain `<input type="text">` and `<button>` are fine — their default chrome is already themable via the tokens in §5.2.

### 5.5 Voice

UI copy is part of the design system. Rules: lowercase mono for labels; sentence case for prose; the platform explains its own architecture in captions at the point where the architecture is visible (the breadcrumb caption, the timeline caption, the drawer subtitles). Never apologize, never say "please wait," name the actual mechanism (`patch_control_ui → applied · regenerated · live`). The copy treats the user as smart and the system as legible.

### 5.6 Destructive actions

Destructive actions get their own component rule so they never quietly sit beside constructive ones — the failure mode the legacy IDE hit with adjacent `DELETE LIBRARY` / `DELETE THIS CONTROL` buttons.

- **Classification.** Every action in §6.1 is classified once: **safe** (read/list/invoke/patch/revert), **destructive-reversible** (dismiss an agent patch card, remove a session cell), **destructive-irreversible** (`delete_command`, delete_control, delete_library). Only irreversible actions trigger this rule.
- **Style.** Irreversible actions render as **outlined red** (`--danger`) with no fill, mono label. Never amber (amber is interaction, not warning). Never adjacent to a primary CTA — placed in a distinct region of the surface (e.g. a control card's `⋯` overflow menu, not next to the `open ▸` affordance).
- **Confirmation (inline, not modal).** Clicking the danger button swaps it in place for a text input reading `type "job_card" to delete`; Enter with an exact name match commits, Escape aborts and restores the button. This preserves the design's no-modal ethos while forcing an intentional physical action.
- **Revert is safe.** Reverting a patch applies its inverse as a new patch (§4.2.6) — history is preserved, so revert is a constructive action styled normally, not a destructive one.

### 5.7 Accessibility contract

The IDE targets WCAG AA on both paper and graphite grounds. Concrete requirements every control implementation must meet:

- **Semantic HTML first.** Every interactive is a real `<button>`, `<input>`, or `<a>`. No `<div onclick>`. No custom focus behavior that breaks tab order.
- **Focus.** 2px amber ring on `:focus-visible` everywhere (see §5.4); never `outline: none` without a replacement.
- **Drawers.** The session and agent drawers are **non-modal** panels: `role="dialog"` *without* `aria-modal`, **no focus trap** — the bench behind them must stay interactive (the §4.5 flow depends on it: apply a patch, watch the live preview change). Escape closes; focus returns to the invoking toggle on close. `aria-modal="true"` + focus trap is reserved for truly blocking overlays (the first-run intro qualifies).
- **Color is never sole information.** Facet dots and hue chips carry an `aria-label` naming the facet ("html present", "css absent"). Diff attribution ("you" / "agent") is a visible text token in addition to its color.
- **Glyphs.** Decorative glyphs (⬡ ▤ ✦ ⌘ ⟂ ◇ ↻) get `aria-hidden="true"`; the mono text label beside them carries the meaning.
- **Live regions.** Toasts use `aria-live="polite"`; the conflict banner uses `aria-live="assertive"`; the patch timeline appends in a polite live region so screen-reader users hear "patch p29 by agent on css" without polling.
- **Reduced motion.** `prefers-reduced-motion: reduce` collapses drawer slides to snap-in, stops the pulse dot and exploded-view float, and disables the chip flash on facet switch.
- **Keyboard.** Every action reachable by keyboard. Global: `⌘K` jump, Escape closes overlays. Bench: `⌘S` save (patch), `⌘1..6` switch facet chip. Shelf: arrow keys move between cards, Enter opens.

---

## Part VI — The command API (the contract the UI is built on)

The IDE is a pure client of commands in the `agent` library (so named because it was built for AI agents; the IDE uses it too — that's P3). Implementers of the frontend code against this surface and nothing else.

### 6.1 Existing commands (already in the platform)

Discovery & reading: `list_libraries()` · `list_controls(lib)` · `list_commands(lib, ctl)` · `read_command(lib, ctl, cmd)` · `describe_command(…)` · `search_commands(query)` · `control_query(…)`.
Writing: `add_library(name)` · `add_control(lib, name)` · `upsert_command(lib, ctl, name, type, params, returntype, body)` · `patch_command_body(lib, ctl, cmd, patch)` · `delete_command(…)`. (Owner's caveat: the `dev` library's control-editing commands — `save_control` / `save_command` — may not be fully debugged. Validate them on a disposable instance (§7.5) before the UI relies on them.)
Execution: `invoke_command(lib, ctl, cmd, args)` (powers the Session, the live preview's bridge, and flow test-runs) · `evaluate_rust(code)` (compiler-backed scratchpad).
LLM: `ask_llm` · `chat_llm` · `tool_loop` · `list_tools` (power the Agent drawer).

**Naming — `cmd()` in bench source.** The shorthand `cmd("lib/ctl/command", {args})` seen throughout §4 is bench's client-side JS helper. It lowers to the platform's existing `send_<command>()` bridge (unchanged); it is a naming convention for readability inside `bench` sources, not a new bridge. Existing (non-bench) apps continue to use `send_<command>()` directly and are unaffected.

### 6.2 New commands this design requires

> **Status (owner review, 2026-07-24): open proposal, not blessed.** The owner
> agrees the functionality belongs in the `agent` library (next to
> `patch_command`), but has not committed to a single command, to this
> contract, or to the name `patch_control_ui` — the shape below is bench's
> proposal, to be settled with him before implementation. Mentions of
> `patch_control_ui` elsewhere in this spec are the proposal's working name.
> See §6.3 for the revised hosting decision.
>
> **Scope widened by the owner's completeness review (Part IX):** the agent
> API must also cover assets CRUD (G-1), library settings (G-3), security
> groups on lib/ctl/cmd (G-4), publish (G-6), events/timers (G-7), and
> description fields (G-8) — the co-design with the owner is over this whole
> surface, not just facet-patching.

**`read_control_ui(lib, ctl, part)`** → `{ source: String, hash: String }`
`part ∈ html | css | js | data` (later `3d`). The hash is a content hash of the current source, used as the concurrency token.

**`patch_control_ui(lib, ctl, part, base, ops)`** → `{ ok: true, patch_id: "p29", hash: String }`
- `base`: the hash the editor loaded (from `read_control_ui`).
- `ops`: an array of anchored operations, each `{ op: replace | insert_before | insert_after | append | delete, anchor: String, content?: String }` where `anchor` is an exact unique substring of the current source (agents are good at exact-match anchoring; the UI's editors can synthesize anchors from selections). An op whose anchor is absent or ambiguous fails the whole patch atomically.
- On success the runtime **applies, regenerates the affected source, and records the patch** in an append-only per-control journal `{ patch_id, author, part, ops, inverse_ops, timestamp, label }` — the journal is what the timeline renders, and `inverse_ops` is what revert applies (as a new patch).
- Error cases: `{ error: "stale_base", current_hash }` (conflict — see §4.2.5) · `{ error: "bad_anchor", op_index }` · permission errors per the library's writer list.

**Storage semantics (from the platform owner):** a control's facets are fields under the record's `data` field configured as **`attachmentkeynames`** — the field holds a key whose content is stored as a separate file next to the data record. The implementation must go through the platform's DataStore API (never raw filesystem paths) and must handle the control-exists-but-facet-absent case (e.g. patching `css` when the record has no `css` field yet: create the attachment field properly rather than failing).

Priority order (from the product owner): `html/css/js` first; `data` next; `3d` with the Phase-2 3D editors. A `read_control_patches(lib, ctl, limit)` accessor rounds out the set for the timeline.

**Design invariant worth restating:** the IDE's own save path calls `patch_control_ui`. If the IDE can do something to a control that an agent cannot do through the API, that is a bug in this design.

### 6.3 Where new commands live — reload topology (from the platform owner)

The runtime has three reload zones, and they dictate where new backend code can be developed safely:

- **`newbound_core` libraries** (dev, app, peer, security) are compiled into the main binary — changing them requires a rebuild and restart.
- **`agent`** is a hot-reloadable FFI (dylib) crate, but it cannot hot-swap its own code while its commands are executing the edit — doing so crashes the runtime.
- **`scratch`** is a hot-reloadable FFI crate with auto-reload that nothing else depends on; reloading it does not trigger a reload of `agent`.

**Revised after owner review (2026-07-24) — the scratch-then-promote plan is dropped.** The owner's rule is **no production code in the `scratch` library**, and the existing scratch `patch_control_ui` turned out to be his own mid-flight prototype ("a hint at the direction", not a base to build on). The plan is now:

1. **Co-design first.** Whether this is one command or several, and what it is named, are open questions to settle with the owner before any implementation (§6.2 status note).
2. **Develop in the `agent` library on a disposable instance** (the two-instance setup, §7.5) — safe because the instance being edited is not the one doing the editing. Install/build there with the owner's recipe (CONTRACT §2.3): `newbound rebuild` → `cargo build --release --features=serde_support,python_runtime` in the crate dir → run the platform the same way.
3. **Promotion into the live instance's `agent` library** (next to `patch_command`) remains the owner's restart-boundary call.

Note this affects only *writing new* backend commands — *calling* existing `newbound_core`-hosted commands (e.g. the `dev` library's `save_control` / `save_command`) at runtime is unaffected.

**The existing `patch_control_ui` in `scratch` must not be used or copied** (owner's directive, reaffirmed 2026-07-24: a temporary prototype in the wrong library). Inspection confirms why: it hardcodes its target control, invents a nonexistent path scheme, and writes into the data folder with raw filesystem calls — bypassing the DataStore and every §1.3 invariant. Treat it only as a hint of intended direction.

---

## Part VII — Implementation architecture

### 7.1 The new frontend is a Newbound app

One new library — working name **`bench`** — containing roughly these controls (each with its own html/css/js facets, each editable *by* the bench itself once bootstrapped). All bench controls mount via the platform's standard `data-control='lib:ctl:{json}'` pattern; nothing about mounting is bespoke to bench.

| Control | Responsibility |
|---|---|
| `frame` | top bar, breadcrumb, drawer toggles, routing |
| `shelf` | library stacks, grouping, fan |
| `card` | the reusable paper control-card (shelf fan + anywhere a control is shown) |
| `workbench` | bench layout, facet chips, pane switching, patch timeline |
| `preview` | sandboxed live control renderer + in-situ pick overlay |
| `editor` | code pane — the CodeMirror wrapper's Newbound face |
| `floweditor` | flow canvas, palette, inspector |
| `session` | session drawer + cells |
| `agentdrawer` | conversation, patch cards |
| `jump` | global search popover |
| `toast` | status toasts |
| `dropdown` | custom-styled dropdown replacing native `<select>` (see §5.4) |

### 7.2 Third-party wrapping

- **`nb_codemirror`** library: wraps **CodeMirror 6** (chosen over CM5 (EOL) and Monaco (heavier, drags in VS-Code assumptions); owner-approved). Exposes a control whose JS offers mount/getValue/setValue/highlightLines/theming via Newbound-native touchpoints. No other control imports CodeMirror. Owner's directive on wrappers, verbatim intent: the wrapper exists to *minimize thrash* from an external dependency — keep it minimal, do not over-engineer it. A library's vendored assets are referenced only by that library's own code.
- **`nb_three`** library: wraps THREE.js the same way, for the 3D facet and Phase-2 editors.
- **No jQuery.** The bench library is vanilla DOM throughout.

### 7.3 Bootstrapping

Chicken-and-egg resolution: build `bench` v1 *using the current IDE* (or using agent commands driven by an AI — which doubles as the API's first real test). Once `bench` can edit a control's html/css/js through `patch_control_ui`, switch to editing `bench` *with* `bench`. From that point the old IDE is legacy.

### 7.4 Build order

| Phase | Ships | Why this order |
|---|---|---|
| 1 | `read_control_ui` + `patch_control_ui` (html/css/js) → `preview` + in-situ pick → `workbench` + `editor` → `shelf` | The signature interaction and the API it rides on; self-hosting becomes possible at the end of this phase |
| 1.5 | patch timeline + journal, jump, toasts, conflict banner | Trust & navigation |
| 2 | `floweditor`, `session` (+ promote-to-command), `agentdrawer` | The three surfaces that share `invoke_command` |
| 3 | data-facet form view, asset manager, history browser, publishing surface | Breadth |
| 4 | 3D control & behaviour editors, `patch_control_3d`, live data tokens in flows | The physical-context frontier |

### 7.5 Development environment facts (verified with the platform owner)

- **Start the runtime:** `cargo run --release --features=serde_support,python_runtime` (or `cargo build --release` with the same features, then `target/release/newbound`). On startup it opens a logged-in session in the browser.
- **Session id:** in that browser tab's developer console, evaluate `sessionid` — that value authenticates API command calls.
- **Ports:** after first run, the HTTP port is in `newbound/config.properties`; the P2P port is in `runtime/peer/botd.properties`.
- **CORS:** the server responds `Access-Control-Allow-Origin: *`, so a dev harness served from its own origin can call the command API directly — no proxy needed.
- **Disposable second instance:** copy the newbound folder and delete its `runtime/` directory; on startup it generates a fresh identity and new port numbers. All write-path testing happens on such an instance, never the primary one.

---

## Part VIII — Acceptance criteria

A build of this design is correct when:

1. A user can go from a blank instance to a rendered, styled, behaving control without ever seeing a file path, a folder, a generated ID, or a build step.
2. Clicking any element of a running control opens the exact source that produced it within one second, with the produced lines highlighted.
3. Every mutation in the system — human or agent — appears in the patch timeline with author, facet, and label, and any patch can be reverted without losing history.
4. The agent drawer can propose a patch, and applying it visibly changes the live preview using the *same command* a human save uses (verifiable in a network/command log).
5. A flow command is fully creatable and editable without a text representation ever appearing.
6. The IDE can edit its own controls (self-hosting), and doing so feels identical to editing any other control.
7. Nothing in the UI is reachable only via a third-party library's own idioms — every CodeMirror/THREE.js touchpoint goes through the wrapper libraries.
8. The whole UI is operable by keyboard, honors `prefers-reduced-motion`, and maintains WCAG AA contrast on both paper and graphite grounds.

---

## Part IX — Owner's completeness review (2026-07-24): the eight gaps

The platform owner reviewed the working M0–M3 build and named eight things the
bench is missing. Each is listed with the verified platform mechanism behind it
and its disposition. Scoping note from the owner: **if bench replaces the
Development app** (it does — that is §7.1's premise), the Users/Peers and
Security *apps* are less urgent — but lib/ctl/cmd security groups must still be
editable, and the agent API must grow calls for all of this **in addition to
facet-patching** (which reframes the §6.2 co-design: it is an API surface, not
one command).

**G-1 · Assets (full CRUD).** Libraries carry assets in `data/<lib>/_ASSETS/`
(images, js, css…), served via `app/asset`/`app/assets`; uploads arrive as
multipart POST (CONTRACT §1.2). Bench has no asset surface at all. Needs:
per-library asset browser with upload/replace/rename/delete, and matching
agent-API calls. (Was already Phase-3 "asset manager" in §7.4 — pulled forward.)

**G-2 · Library categories are a bench invention.** `shelf.js` hardcodes three
strata ("hot-reload apps — ffi dylibs" for `root==id`, "oneshotlora — ml
backends" for `root=="cmd"`, else "libraries") — labels derived from this
machine's contents, not from any platform concept. The owner's question "why
stratify?" stands: the platform has no category field. Disposition: drop the
invented labels; group by the `root` value verbatim (pure metadata) or not at
all — settle with the owner.

**G-3 · Library settings (Rust/FFI/crate).** The legacy "Configure Library
Settings" surface edits `data/<lib>/meta.json` via
`dev.libsettings.get_library_config` / `save_library_config`: `root`,
`cargo.crate_types`, `cargo.dependencies` (+ `ffi`). These are Rust settings —
meaningless for a no-Rust library, but the UI must still handle a user adding
Rust to one. Bench needs the settings panel (invoke via `app/exec` by id — the
`libsettings` commands are not in the `dev` app's designated-control list).

**G-4 · Security groups.** Libraries, controls, and commands each carry a
`groups` field — a comma-delimited list of security groups (e.g. `"update"`;
verified in the control fixture). Logging in as admin hides it, but enforcement
is fully granular. Bench must surface and edit `groups` at all three levels
(plus record-level `readers`/`writers`, which the FLAT read already exposes).
The full **Security app** (users/groups admin) is out of bench-v1 scope per the
owner's own scoping note — recorded as future work, not forgotten.

**G-5 · Peers/Users.** Newbound is P2P; peers are users whose userid is a
UUID (the `peer` app: discovery/info/local/peers/remote). Same scoping: out of
bench-v1, future app-replacement work. The bench should at least not *hide*
the concept (e.g. authorship shows UUIDs — render them as peers, not garbage).

**G-6 · Publish.** Publishing a control makes it an app (or increments the app
version) and makes the library available to peers in the `update` or `admin`
group. Mechanism verified: `dev.editcontrol.publishapp` +
`get_publish_context`; the result is `data/<lib>/_APPS/<lib>/app.properties`
(version, hash, signature, vendor/author UUIDs, key). Connects to the owner's
earlier rule: a control named after its library + `config.properties` `apps=`
entry is what exposes it over HTTP. Bench needs a publish affordance;
(§7.4 Phase-3 "publishing surface" — pulled forward) and an agent-API call.

**G-7 · Events / Timers.** A control can bind commands to be auto-invoked on a
named event or on a schedule. The legacy editor manages these as control-record
components (the dev lib's `editevent`/`edittimer` controls; the main editor's
`add_component` handles `timer` items) and the `app` lib exposes the runtime
switches `eventon/eventoff/events/timeron/timeroff`. Bench needs
timer/event surfaces on the workbench; exact record shape to be pinned in
CONTRACT when built.

**G-8 · Description fields.** `desc` exists on libraries, controls, and
commands (and command params) — and **every missing description degrades
MCP/agent usability**, since agents discover the platform through them. Bench
must make `desc` first-class and visibly encouraged everywhere it edits
anything (our save adapter already passes `desc` through; the UI never offers
to edit it).

---

## Appendix A — Glossary

| Term | Meaning |
|---|---|
| **Library** | Top-level unit of code, distribution, permissioning. Holds assets + controls. |
| **Control** | A component in a library; carries up to six facets. |
| **Facet** | One of a control's six content kinds: html, css, js, json data, 3d, commands. (Term coined by this design.) |
| **Command** | Typed callable function on a control; implemented in rust, js, python, or flow. |
| **flowlang** | Newbound's Prograph-inspired visual dataflow language. |
| **Asset** | Static file in a library. |
| **Application** | Descriptor pointing at a library's controls to form an installable app. |
| **Patch** | An anchored, atomic, journaled edit to a facet, applied via the command API. The only write path. |
| **Shelf / Bench** | This design's two primary surfaces: browse libraries / edit one control in place. |
| **In-situ pick** | Clicking a rendered element to open the source that produced it. |
| **Session** | The Jupyter-style notebook drawer over `invoke_command`. |
| **`data/` / `src/`** | The platform's on-disk flat store and its generated source — both strictly off-limits to direct editing, hence the patch-only architecture. |

## Appendix B — Worked example used throughout

`gudrun ▸ job_card`: a live status card for a LoRA-training job (title, RUNNING badge, progress bar at 64%, GPU/pod line, live ETA, cancel button). Its facets: html (template with `{{job.*}}` slots and an `nb-cmd="cancel_job"` binding), css (card/bar/fill rules), js (`init` → `poll` → `cmd("gudrun/job_card/get_status")` every `refresh_ms`), data (`{jobid, refresh_ms, show_cancel}`), commands (`get_status` flow · `submit_job` rust · `render_eta` js). The agent-patch demo: "round the corners, brand-amber the bar" → two anchored CSS replaces → visible live change + `p29 · agent · css` in the timeline.

---

## Appendix C — Changelog

### v1.5 — 2026-07-24 (owner's completeness review of the M0–M3 build)

- **Part IX (new)** — the owner's eight gaps, each grounded in the verified
  platform mechanism: G-1 assets CRUD, G-2 shelf categories are a bench
  invention (drop them), G-3 library settings (meta.json via
  `dev.libsettings.*`), G-4 security groups on lib/ctl/cmd (Security app
  deferred per owner's scoping note), G-5 peers/users (deferred, don't hide),
  G-6 publish (`dev.editcontrol.publishapp` → `_APPS/<lib>/app.properties`),
  G-7 events/timers (control-record components + `app` runtime switches),
  G-8 description fields (MCP/agents consume every one).
- **§6.2** — agent-API scope widened per the review: assets, settings,
  groups, publish, events/timers, and descriptions join facet-patching in
  the co-design.

### v1.4.1 — 2026-07-24 (owner's answers to the handoff questions)

- **§6.2** — marked as an **open proposal**: the owner confirms the
  functionality belongs in `agent` next to `patch_command`, but command count,
  contract, and name are to be co-designed before implementation.
- **§6.3** — scratch-then-promote topology dropped (owner: no production code
  in `scratch`; the existing scratch `patch_control_ui` was his own temporary
  prototype). New plan: co-design → develop in the `agent` library of a
  disposable instance via the owner's install recipe (CONTRACT §2.3) → owner
  promotes at a restart boundary.
- Owner corrections folded into CONTRACT.md: app exposure rule (a control
  becomes an app when named after its library and listed in
  `config.properties` `apps=`), the FFI library build recipe, generated
  `Cargo.toml` (deps belong in each library's `meta.json`), and the sanctioned
  slim desktop build (remove the OneShotLoRA libraries).

### v1.4 — 2026-07-24

Corrects the flow-editor section to flowlang's real semantics, learned while
building the M3 read-only flow viewer against the flowlang crate's interpreter
and test data. Must be absorbed before flow *editing* is designed.

- **§1.4 / §4.3** — removed the invented "match node with labeled outcome
  wires"; real branching is constant-matcher + condition rule
  (`next|terminate|fail|finish`) + `nextcase` chaining. Added local sub-flow
  drill-down, case tabs, condition flags, and the wire-format summary
  (Case/Operation/Connection, `-1`/`-2` bar indices, `list`/`loop` terminal
  annotations).
- **§4.3 palette** — node kinds corrected to the real vocabulary
  (`primitive`, `local`, `constant/matcher`; no branch node).
- **Version line** — notes M0–M3 of the implementation exist.

### v1.3 — 2026-07-23

Integrates the platform owner's answers to the pre-implementation questions.

- **§6.1** — owner's caveat recorded: `dev.save_control` / `save_command` may not be fully debugged; validate before relying on them.
- **§6.2** — storage semantics added: facets are `attachmentkeynames` fields under the record's `data` field (content stored as a sibling file); implementations go through the DataStore API and must handle the facet-absent case.
- **§6.3** — warning added: the existing `patch_control_ui` in `scratch` is forbidden (hardcoded target, fictional paths, raw filesystem writes); two-instance in-place `agent` development noted as an owner-suggested alternative.
- **§4.3** — flowlang authoritative references added (`mraiser/flow` crate `src/code.rs` + example record); in-browser flow-interpreter marked non-authoritative.
- **§7.2** — CM6 owner-approved; wrapper-minimalism directive recorded.
- **§7.5 (new)** — verified dev-environment facts: startup command/features, `sessionid` via dev console, port config locations, CORS `*`, disposable-second-instance recipe.

### v1.2 — 2026-07-23

Integrates the platform owner's reload-topology constraint and two review corrections to v1.1. No v1.1 intent removed.

- **§4.2.1 Sandboxing** — corrected the isolation claim: the shadow-root scopes styles/DOM structure but **not JS execution**; stated the v1 trust assumption and the iframe revisit condition.
- **§5.7 Drawers** — session/agent drawers are **non-modal** (`role="dialog"` without `aria-modal`, no focus trap) so the bench stays interactive behind them; traps reserved for blocking overlays (first-run intro). Fixes a contradiction with §4.5's apply-and-watch flow.
- **§6.3 (new)** — reload topology from the platform owner: `newbound_core` libraries need rebuild+restart; `agent` cannot hot-swap its own running code; new §6.2 commands are therefore developed in the **`scratch` library** (control `bench_api`, addressed as `scratch.bench_api.*`) and promoted to `agent` at a restart boundary once stable.

### v1.1 — 2026-07-22

Closes gaps identified when handing the doc to implementation, without altering v1.0 intent. Nothing in v1.0 was removed or contradicted; every change is an addition or a clarification.

- **Version line** — v1.0 → v1.1.
- **Non-goals (Part II)** — added scope note: the legacy `security` library plaintext-password bug is out of scope for `bench`.
- **§4.2.1 Sandboxing** — decision locked: **shadow-root + whitelisted `cmd()` bridge** (was "iframe or shadow-root").
- **§5.2 Color tokens** — added `--danger #C15A5A` to semantic colors.
- **§5.4 Shape, depth, motion** — added component rules for truncation (ellipsis + `title`) and a ban on native form-control chrome.
- **§5.6 Destructive actions** — new section: outlined-red `--danger` buttons, never adjacent to a primary CTA, inline type-the-name confirm (no modal), classification of actions, revert stays safe.
- **§5.7 Accessibility contract** — new section: semantic HTML rule, drawer ARIA / focus-trap, color-is-never-sole-info, glyph `aria-hidden`, live regions for toasts + timeline + conflict banner, `prefers-reduced-motion` behavior, keyboard-shortcut inventory.
- **§Part VI (between 6.1 and 6.2)** — clarified `cmd()` naming: bench's client-side shorthand that lowers to the existing `send_<command>()` bridge, not a new bridge.
- **§7.1** — stated mount pattern (`data-control='lib:ctl:{json}'`, unchanged from platform); added `dropdown` control to the inventory.
- **§7.2** — CodeMirror version locked: **CM6**.
