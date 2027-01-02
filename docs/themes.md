# Themes

A theme is a look, never behavior (DESIGN.md §X.17). The person picks one in the You menu; it's saved in their own record and follows them to every device they sign in on. How it gets onto a page is in [kit.md](kit.md) (`ui.theme`).

Newbound has two built-in themes, both controls in the `app` library:

| Theme | Control | What it is |
|---|---|---|
| **Graphite**, the default | `app.graphite` | The flat look: the tokens in `app.tokens` and the rules in DESIGN.md. Its css is Graphite's values for the look's tokens and the few rules Half-Light draws its own way; `app.ui` loads it after its own sheet (kit 16). No script. |
| **Half-Light** | `app.half_light` | Alex's design system, v1.1: words and light at rest, glass when you point. The full look on the kit's base. |

Both sit on the kit's base, `app.ui`, which holds the parts' shape and everything the two draw the same ([kit.md](kit.md), "The base and the two looks"). Half-Light, and every theme made from it, is a theme sheet as below. Graphite is the kit's own flat sheet: written like `app.ui` (no `:root[data-theme]` prefix, so its rules keep their place in the cascade), held to its own rules by `tests/tokens.rs` (`graphite_is_flat`), and never on a page with Half-Light. A theme made from Graphite is its token values on top of it.

## What a theme may do

A theme works on any app that uses the kit, also one it has never seen. An app that doesn't use the kit ignores it. So its css:

- **gives the tokens other values**: only in its own `:root[data-theme="<id>"]` rule, and only tokens `app.tokens` declares. It never adds a name an app would have to know.
- **restyles the kit's own parts** by their class names: the classes `app.ui`, `app:header` and the bell (`app.alerts`) define. Never an app's own class, and never an element by its id. There's no css for one app and no view of its own.
- **starts every selector with `:root[data-theme="<id>"]`**, so nothing reaches the page while another theme is on.
- **loads nothing**: no `url()`, no `@import`. `@media` is the only at-rule.
- **changes how a thing looks**, never what it does, what it's called or where its words are.

`tests/tokens.rs` checks all of this for each built-in theme (`themes_set_tokens_and_style_only_the_kits_parts`), and proves the check catches each kind of mistake (`theme_rules_catch_what_breaks_them`). The design check treats the custom properties in a theme's `:root` rule as token definitions. Lines that use Half-Light's own values (its glow, the lamp) carry a `design-ok` note.

Layout features aren't theme material, even when a design system has them: Half-Light's three parts, help beside the page and the list of failures you've seen are proposed on their own.

## Half-Light

The theme's css is the `css` attachment of `app.half_light`. What it does, part by part:

| Part | Graphite | Half-Light |
|---|---|---|
| Walls, panels, words | `#171a1e`, `#1f242a`, `#d8dee6` | `#060607`, `#121213`, `#f0f0f0`; quiet words `#b4b4b6`, faint words `#a6a6aa`. Both pass 4.5:1 wherever a page's content sits, on the plain wall and right under the lamp, in both rooms: Half-Light's neutral `#c9bcae` and the kit's default `#d8dee6` (measured on real pixels) |
| What you can press | Amber | The room's color: the kit's `--room` (each app's own color; `#d8dee6` when it has none, kit v3). On an older kit with no `--room`, Half-Light's neutral room `#c9bcae`. Orange (`#fb7e14`) only for the bell's count, "needs you" |
| The page | Flat | One still lamp top left, in the room's color. An app's whole-page wrapper (`.nb-page`, kit 13) is see-through, so the lamp shows behind it. A page's heading (`.nb-ph h2`) is HL-Design's big one, 26 px against Graphite's 20, a little tighter; a state or system page keeps the kit's |
| Header (`app:header`, the slim header) | A panel with a line under it | No bar, so the lamp shows. Same items, same order. The app's icon before its name (kit 14, `--nb-app-glyph`; not on phones), with the lamp hanging over it |
| Tabs | Amber line under the chosen one | The chosen one always shows its glass shape |
| Buttons, icon buttons, switches, the bell, ⓘ, menu rows | Outlined or filled | Words at rest; glass when you point or reach them with the keyboard: HL-Design's (step 2) 24% dark pane with a lit rim and the light under the pointer, the room's edge on secondary and icon buttons. 14 px words, 16 px sides (quiet 14), no border. Secondary and quiet words in the room's color (Color on every action). The main button fills with the room's color, a little gloss on it. Delete is red words, then red glass |
| Fields (the kit's fields, text areas and selects, search boxes, the delete confirm, `.textinput`) | Boxed | A thin line under them; glass while you type or point. A kit field (step 2) is 36 px and fully round, 14 px words, its words on the page's edge and its line and glass 14 px past them (10 px in a popover or drawer, where it's a little darker); the label 10 px above, the rule 10 px under. The page's own search is HL-Design's dark pill with a thin edge (220 px beside a heading); a side list's is 36 px with a line under its words and glass when you point or type. A mistake glows red |
| Menus, popovers, drawers, toasts, the search panel, the bell's panel | `--panel` with a shadow | Glass: 80% solid with a 14 px blur, no shadow. A drawer floats 12 px in from the window's edges, with a panel's corners (a sheet on phones). Where they open over the page, the room dims 35% (`--scrim`) |
| Side lists | `--panel`, a line on the right, the picked row's amber bar | No panel, no line. Rows are fully round, 8 px in from the sides, their words 14 px in, on the group labels' edge; the picked one has no shape at rest, its words glowing in the room's light; the one you point at turns to glass (the picked one with its rim). A row's ⋯ is 28 px |
| Banners | A filled bar | One quiet line across the page |
| Tables | Lines between rows | No lines; 14 px words in the kit's columns, a 26 px heading. The table reaches 14 px past the content on both sides, so the row you point at lights up 14 px past its words, round, with the room's edge. A row's ⋯ shows at rest; the heading's words sit at its top, 6 px over the first row. A failed row (kit 12) has a red edge round it |
| Status dots | Flat | OK and Failed glow softly. None blinks |
| Pills | A box | The dot and the word, 7 px apart, on a 20 px line; a Failed one's word a little red |
| Icon buttons' names | Read out by screen readers | Also a name tag (HL-Design's): a small dark pill with the button's name under it (over it in a table) when you point at it, reach it with the keyboard or hold a finger on it. The script draws it (`.nb-tag`) |
| Switches | Amber track | HL-Design's 34 × 20 glass track with a pill knob: off at rest an empty ring with a grey knob (3:1), on it fills with the room's color; the knob stretches when pressed |
| Checkboxes | Square, amber when checked | Square, the edge always there; checked, it fills with the room's color and glows |
| Choices (`.nb-choices`, kit 13) | A box per choice, the picked one with an amber edge | Words with a dot, no box (HL-Design's settings): a row turns to glass when you point; the picked dot is lit in the room's color |
| Counts | A filled ring | A small lit number, no ring; the red one in the orange light of "needs you" |
| Corners | 8 and 10 px | 16 px (every 32 px control is fully round), 20 px for panels |
| States inside a page, system pages | On the content's left edge | Centered under HL-Design's door (step 2): shut and dim for empty, no matches, no access and not found; shut under a small red lamp when something went wrong; ajar with light behind it while loading, the light breathing (the script; not with Reduce motion). Not in a side list |
| Settings rows | A line between rows | No lines; 44 px rows reaching 14 px past their words (10 in a panel), fully round, glass when you point |
| Touch screens | | The edges always show: a finger can't point |
| More contrast | | Lines and quiet words step up, every edge shows |
| Reduce motion | | No transitions |

**Keyboard focus** keeps the kit's 2 px ring (in the room's color) and also shows the glass, so it shows everything pointing shows.

**The moving lamp** is Half-Light's script (kit 10: `app.half_light`'s js facet, which `app.ui` starts and stops with the theme). The ceiling lamp lights the wall behind the page: about 30 frames a second for the flame, nothing while a page is still. It needs a graphics card. A computer without one shows Graphite instead, so it stays quick (kit 12). `app.ui` finds that out by the graphics driver's name, or the script finds it by timing the first frames and tells `fx.weak`. It's per browser (`localStorage` `nb-theme-device`): the person's own theme stays Half-Light, in their record and on their other devices. Applications ▸ Themes says so in one line, and the theme's drawer can show it on that computer anyway, with the still lamp above.

**Not in Half-Light yet**, because a theme is css only and the kit doesn't have these yet:

- **A person's own pick of a room color**: Half-Light uses whatever the kit's `--room` says (from kit v3: the app's `kit.room`, else its icon's color, else `#d8dee6`). A place to save a person's own pick is the kit's to add.
- **The sign and someone at the door**, paper for your own content, and 26 px page titles: they need kit parts or markup the kit doesn't have, or they move the layout. (The door in a state and 14 px small text in the kit's lists and forms came in step 2.)

## Trying a theme on an app

```bash
KITMOVE_LOOK=half-light python3 tools/kitmove/kitmove.py check <app> --before origin/master
```

runs every task of the app in Half-Light, the way a person gets it: the first page picks it through the kit (`ui.theme.set`, their record), then this browser's copy loads it from the head line on every page after. Its pictures stay the same run to run: kitmove's lamp is still, and a new failure's flash is off. Tasks that pick a theme themselves still do; the next page they open is Half-Light again. Applications' `kit-flat` stands aside in such a run.

The older way puts the sheet on the page by script, without the kit:

```bash
python3 tools/kitmove/kitmove.py run <app> --theme-css data/app/gkoz/yl1a/2b9e/0df1/gkozyl1a2b9e0df1di0.css
```

with `KITMOVE_THEME_ATTRS="data-theme=half-light"`. It doesn't show what the kit does for a look (from kit 16, Graphite's flat sheet stays on the page under it). An app has really moved onto the kit when its tasks pass in both looks. Leave out the tasks that check which theme is picked (`theme-*`, and Applications' `you-menu`): this way puts Half-Light on the page by script, while the person's own record still says Graphite. kitmove's browser draws in software, like a computer without a graphics card, so it marks itself "shown anyway" (`nb-theme-device`) before every page; Applications' `theme-weak-device` takes that away to test the Graphite side.
