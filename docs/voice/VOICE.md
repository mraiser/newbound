# How to write Newbound docs

For anyone writing Newbound documentation, person or agent. Read it before you write or change a page.

## TL;DR

- Write for the person reading the docs. Quality, clarity, simplicity and a human voice come first, in that order.
- Sound like experienced professionals who mean business: clear and warm, never corporate, never slangy.
- Docs use two voices. The **Engineer** voice is exact and short. The **Explainer** voice says why something matters to the reader.
- Every page passes the anti-slop check and a read by a maintainer before it ships.
- Every feature gets an ID (`CALLS-07`). The feature list is also the test list.

## How the docs should sound

A reader should feel that a person who knows the product wrote the page. Not a press release, not a chatbot.

| | Sounds right | Doesn't |
|---|---|---|
| Register | A colleague explaining something at their desk | A brochure, a keynote, a forum post at 2 a.m. |
| Words | Plain, everyday, exact | `leverage`, `seamless`, `empower`, `robust`, `ecosystem`, `enable the enterprise`; also "yo", "dude", "lol" |
| Confidence | Says what works and what doesn't yet | Promises with no catch, or hedges everything |
| Warmth | Talks to "you", says why something matters to you | Cheerleading, exclamation marks, "Great news!" |

## Which voice for which part

| Part of the docs | Voice | Why |
|---|---|---|
| How it works (the whole page) | Engineer | Technical readers want the facts in order, with the real names |
| Guide: opening line, "what it's for" | Explainer | Says why a person would care, using things they already know |
| Guide: steps, settings, limits | Engineer | Exact and short beats friendly and vague |
| Guide: privacy, "where your data goes" | Explainer | It's what the project stands for, said plainly |
| Troubleshooting | Engineer | Symptom, cause, fix |

When a section could go either way, pick the voice that makes it easier for the reader. Both voices on one page is fine, as long as each sentence stays in one voice.

## The Engineer voice

- **Lead with the verb or the thing.** "Open **Calls**, pick a peer, press **Audio call**." Not "To start a call, you will first want to…"
- **Name the real part.** Write `peer.service.exec` or `runtime/peer/botd.properties`, not "the backend" or "a config file". On a Guide page, name the screen and button instead.
- **Say what's rough, once and plainly.** For example: "This part is not finished yet. Help is welcome." One honest line, no apology, no drama.
- **Lay out the options when there are several.** "Two ways to fix this: … or …" Don't pretend there's one right answer.
- **Dry is fine.** A plain fact can be funny on its own. Don't add a joke to get there.

## The Explainer voice

- **"You" and "we".** Short sentences. Everyday words.
- **One everyday comparison where a new reader would get stuck.** "It works like a video call app, but no company server handles the call." At most one per page.
- **Honest status.** "Probably rebooting", not "Rebooting", when the app can't know for sure.
- **Say what the project stands for where it matters.** Your data stays on your devices. AI is optional. It runs on Linux, macOS, Windows, NixOS and Raspberry Pi. Say each one plainly, once, where it's true for that app.
- **One stressed word goes in bold**, never in CAPS. At most once per section.
- **Short asides in parentheses are fine.** Long ones become their own sentence.
- **Clean writing.** No typos, no swearing, no `&` for "and", no "...etc."

## House rules for every page

1. **One name per thing, matching the UI exactly.** UI labels go in bold: **Show details**, **Audio only**. If the UI and the code use different names, use the UI name and give the code name once on the How-it-works page.
2. **Describe what the app does today**, checked in the code or by using it, not what a README or a plan says. If the app does something odd, file a bug. Don't write around it.
3. **Never invent a number, limit or behavior.** If you don't know, find out or leave a visible `TODO(verify): …` for review. A made-up fact is worse than a gap.
4. **Present tense.** "Calls rings on any open Newbound page." Not "will ring".
5. **US spelling.** Sentence-case headings.
6. **Short paragraphs, real lists.** Steps are numbered. Features are a list. Everything else is prose.
7. **No em dashes.** Use a period, comma or colon.
8. **Never put the docs' authors between the user and their data.** Newbound runs on the user's own devices. No company runs it for them. So never write "not even us" or "including us": it suggests a Newbound service could be in the middle, and readers who don't speak English as a first language can read it the opposite way. Say the plain fact: "No other server handles it." "We" means the people who wrote the docs, nothing more.
9. **Write for readers whose first language isn't English.** Many readers translate in their head, or with a tool.
   - Plain verbs instead of idioms and phrasal verbs: "appears", not "shows up"; "Restarting ends the call", not "a call doesn't survive a restart"; "isn't possible", not "can't go through".
   - Exact UI actions: "hold the mouse over", not "point at"; "click", not "pick".
   - One point of view per sentence. If a sentence starts with the caller, don't switch to "you" for the other person halfway through.
   - "Should" only means "you need to". For "normally", write "normally".
   - Explain a Newbound word the first time it comes up on a page (peer, `localhost`, Nebula).
   - No telephone or tech slang ("busy signal", "ships with", "the first tab wins").
   - No figures of speech for privacy, such as "nobody sits in the middle". Say the plain fact.

## Page templates

Each app gets two pages in `docs/` next to its code: core apps in `docs/apps/<app>/` of the core repo, side apps in their own repo's `docs/`.

### `guide.md` (for everyone)

1. Title and one sentence saying what the app does.
2. What it's for: a short paragraph on why you'd use it.
3. Before you start: what you need (other peers, a restart, a camera…).
4. How to use it: one heading per task ("Make a call", "Answer a call"), numbered steps under each.
5. Features: the ID list (see below).
6. Your data: what's stored, where, and what leaves the device.
7. What it doesn't do yet: honest limits.
8. If something goes wrong: symptom and fix.

### `how-it-works.md` (for technical readers)

1. Overview: one paragraph on the moving parts.
2. Parts: library, controls and the commands that matter, with links into `docs/reference/`. Don't copy the reference.
3. Data: what's stored and the paths.
4. Over the network: what goes peer to peer and what never leaves the device.
5. Security: which groups can do what.
6. Settings: every setting, its default and what it changes.
7. Limits and edge cases.
8. Feature checks: the test table (see below).

## Feature IDs

Each feature is one thing a user can see or do, written as one sentence in present tense, with UI labels in bold.

```markdown
- `CALLS-07` If you don't answer a call, you get a missed-call card with **Call back**.
```

- The prefix is the app's short name in caps (`CALLS`, `PEERS`, `SEC`…). The list of prefixes is in `docs/apps/README.md` of the core repo.
- Numbers are never reused or reordered. A removed feature keeps its line, marked *(retired)*.
- A feature that differs by platform says so in the same line.

The How-it-works page turns each ID into a check that a person or a test can run. The **Test** column names the automated test that covers it, or *none*.

```markdown
| ID | Steps | Expected | Test |
|---|---|---|---|
| `CALLS-07` | Call B from A; don't answer on B | B shows a missed-call card with **Call back** | E07 |
```

## When code changes

A change that adds, removes or alters something a user can see or do updates the docs in the same pull request:

- the feature line and its check, with a new ID for a new feature and *(retired)* for a removed one;
- the steps, settings and limits that changed;
- any code comment the change made wrong. Comments only need to be true. The voice rules on this page are for docs, not comments.

If a change needs no docs update (a refactor, a test-only change), say so in one line in the pull request: `Docs: not needed (reason)`.

## The anti-slop check (every page, every time)

The check uses the [avoid-ai-writing](https://github.com/conorbronsdon/avoid-ai-writing) detector (MIT licence), pinned to a reviewed commit so nobody gets a surprise update:

```bash
git clone https://github.com/conorbronsdon/avoid-ai-writing "$SCRATCH/avoid-ai-writing"
git -C "$SCRATCH/avoid-ai-writing" checkout 2da78ab971c3e2bb0080d38d9245e9cd7460e9ab
```

`$SCRATCH` is any temporary folder. To move to a newer version, read the diff first, then update the commit here and in CI.

1. Read `skills/avoid-ai-writing/SKILL.md` and `references/patterns.md` in full.
2. Write the draft using this page.
3. Run the detector from `skills/avoid-ai-writing/`:
   `node scripts/detect.js --file <page.md> --context technical --source-mode rendered-markdown`
   Aim for a score of 3 or less, and zero em dashes.
4. Do an **edit**-mode pass with the `docs` profile and `technical` voice. Follow the skill's never-inject list: no invented experience, stakes or specifics.
5. In the pull request, give the detector score and a reason for every hit you kept.
6. A maintainer reads it. Nothing ships without that read.

## Before a page ships

- [ ] Would a person say this sentence to a colleague? If it sounds like a press release, rewrite it.
- [ ] Every UI label matches the app, in bold.
- [ ] Every fact was checked in the code or the app. No leftover `TODO(verify)`.
- [ ] Limits are stated plainly.
- [ ] Every feature has an ID and a matching check.
- [ ] Anti-slop check done; results in the pull request.
