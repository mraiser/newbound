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

- **Lead with the verb or the thing.** "Open **Calls**, pick a peer, press **Audio call**." Not "To start a call, you will first want to…" <!-- voice-ok: the bold leads are the rule names -->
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

`voice_check.py` reads a page and flags what a script can judge for certain: the words, phrases and shapes in the two tables below. It's our own check, written for these rules: Python 3.8 or newer, standard library only, nothing to install. It reads its rules from this page, so the guide and the check can't drift apart. To change a rule, change its row here.

```bash
python3 docs/voice/voice_check.py docs/apps/peers/guide.md   # in the core repo
python3 tools/voice_check.py docs/guide.md                    # in an app repo, which keeps a pinned copy
```

1. Write the draft using this page.
2. Run the check. Each hit gives the line, the rule, the words it found and the reason. In an app repo, `python3 tools/check.py` runs it on every docs page a change touches, and so do CI and the pre-push hook.
3. Every hit adds its rule's weight to the page's score. A page passes with a score of 3 or less. A rule with weight 4 fails the page on its own: one em dash, or one `TODO(verify): …` left over, is enough.
4. Fix the hit, or keep it on purpose with a reason on the same line: `<!-- voice-ok: the button really says Done! -->`. A marker alone on a line covers the next line. Kept hits don't count, and the check still lists them.
5. In the pull request, give each page's score and the reason for every hit you kept.
6. A maintainer reads it. Nothing ships without that read. The check only sees words and shapes. Whether a page sounds right stays with people.

What the check reads: prose, headings, list items and table text. What it skips: code blocks, `inline code`, link addresses and HTML comments. The word rules also skip text in "double quotes" (the app's own messages, or examples of what not to write) and bold text of five words or fewer (UI labels, which must match the app). Em dashes count everywhere outside code.

How a **Looks for** cell works: each item in `code` is matched as a whole word, in any case. A `*` at the end stands for any ending: `empower*` finds "empowers" and "empowering". A `…` stands for a few words in between. A rule whose id the script knows (such as `hedge-stack` or `long-sentence`) works out its own logic, and its items are the numbers and words that logic uses. The same item in two rules is an error, so a word never counts twice.

### House rules the check reads

The rules on this page that a script can check.

| Rule | Weight | Looks for | Why |
|---|---|---|---|
| `em-dash` | 4 | `—` | House rule 7: use a period, comma or colon. |
| `todo-verify` | 4 | `TODO(verify):` | A fact nobody checked yet. Find out before the page ships. |
| `corporate-word` | 2 | `leverage*` `seamless*` `empower*` `robust` `ecosystem*` `enable the enterprise` `best-in-class` `world-class` `next-generation` `state-of-the-art` `synergy` `streamline*` | Brochure words. Say what the thing does. |
| `slang` | 2 | `yo` `dude` `lol` `gonna` `wanna` `gimme` `btw` `ofc` `imho` `afaik` | Chat words, not docs words. |
| `swearing` | 3 | `shit*` `crap` `crappy` `fuck*` `damn` `wtf` `bullshit` `pissed` | Clean writing: no swearing. |
| `exclamation` | 2 | `!` | Cheerleading. A plain period does the job. |
| `cheerleading` | 2 | `great news` `good news` `exciting news` `we're excited` `we are excited` `we're thrilled` `we are thrilled` `excited to announce` `thrilled to` `congratulations` `ta-da` `voilà` `hooray` `awesome` `amazing` | Tells the reader how to feel. Say what changed. |
| `overpromise` | 2 | `guarantee*` `always works` `never fails` `100% secure` `completely secure` `totally secure` `fully secure` `perfectly secure` `perfectly safe` `unbreakable` `bulletproof` `zero risk` `hack-proof` | A promise with no catch. Say what it does and where it stops. |
| `hedge-stack` | 1 | `2` `might` `may` `could` `possibly` `perhaps` `probably` `maybe` `likely` `seemingly` `seems` `somewhat` `arguably` `potentially` `presumably` `apparently` | Two hedges in one sentence. Say what you know, or say once that you don't know. |
| `authors-in-the-middle` | 2 | `not even us` `including us` `not even we` `even we can't` `even we cannot` | House rule 8: the docs' authors are never between the user and their data. |
| `privacy-figure` | 1 | `sits in the middle` `sitting in the middle` `nobody in the middle` `no one in the middle` `no middleman` `no middlemen` `fly on the wall` `prying eyes` | A figure of speech for privacy. Say the plain fact. |
| `idiom` | 1 | `shows up` `show up` `showing up` `showed up` `survive a restart` `survives a restart` `can't go through` `cannot go through` `won't go through` `point at` `under the hood` `out of the box` `kick off` `kicks off` `hop on` `busy signal` `ships with` `the first tab wins` | House rule 9: idioms, phrasal verbs and telephone or tech slang are hard to translate. |
| `vague-name` | 1 | `the backend` `a config file` `the config file` `some file` | Name the real part. |
| `wordy` | 1 | `in order to` `you will want to` `you'll want to` `you will first want to` `you may want to` `please note` `please be aware` `it should be noted` | Lead with the verb or the thing. |
| `apology` | 1 | `sorry` `we apologize` `we apologise` `apologies` `unfortunately` | Say what's rough once and plainly, with no apology. |
| `uk-spelling` | 1 | `colour*` `behaviour*` `favourite*` `centre` `centred` `centres` `licence*` `organise` `organised` `organises` `organising` `organisation*` `realise` `realised` `recognise*` `recognised` `customise*` `customised` `prioritise*` `minimise*` `optimise*` `authorise*` `authorised` `synchronise*` `initialise*` `normalise*` `grey` `greyed` `cancelled` `cancelling` `labelled` `labelling` `travelled` `modelling` `honour*` `neighbour*` `catalogue` `whilst` `amongst` | House rule 5: US spelling. |
| `ampersand` | 1 | `&` | Clean writing: "and", not "&". A name such as Privacy & Security is fine. |
| `etc` | 1 | `etc` | Clean writing: name the things, or write "and so on". |
| `caps-stress` | 1 | `NOT` `NO` `NEVER` `ONLY` `ALWAYS` `MUST` `ALL` `EVERY` `ANY` `DO` `DON'T` `VERY` `REALLY` `NEED` `IMPORTANT` | Stress goes in bold, never in CAPS. |
| `title-case` | 1 | `2` `Newbound` `Nebula` `Linux` `Windows` `NixOS` `Raspberry` `Pi` `Mac` `GitHub` `Wi-Fi` `Chrome` `Firefox` `Safari` | House rule 5: sentence-case headings. The names listed are always capitalized and don't count. |
| `long-sentence` | 1 | `50` | A sentence of more than 50 words. Short sentences are easier to translate. |
| `long-paragraph` | 1 | `120` | A paragraph of more than 120 words. Short paragraphs, real lists. |

### Signs of machine writing

Text written by a language model and left unedited has habits. Readers spot them fast, and then stop trusting the page. Nobody minds a tool helping with a draft. The page still has to sound like a person who knows the product wrote it. This table is our own list of those habits, tuned for technical docs: "navigate to **Settings**" and "unlock the keychain" are plain instructions, so only the figurative uses count.

Hedge stacks, em dashes, cheerleading and Title Case headings are machine habits too. They're in the table above.

The rules marked *hint* are fuzzy. One hit on its own means "read this part again", not "rewrite it".

| Rule | Weight | Looks for | Why it reads as machine-made | Write instead |
|---|---|---|---|---|
| `machine-word` | 1 | `delve*` `tapestry` `realm*` `testament` `pivotal` `crucial` `vibrant` `intricate*` `meticulous*` `showcase*` `foster*` `elevate` `elevates` `elevating` `embark*` `bustling` `nuanced` `multifaceted` `holistic` `paradigm*` `transformative` `revolutioniz*` `groundbreaking` `unparalleled` `unleash*` `supercharge*` `effortless*` `plethora` `myriad` `beacon` `symphony` `treasure trove` `game-changer*` `game changer*` `game-changing` `cutting-edge` `ever-evolving` `ever-changing` `fast-paced` `boasts` `nestled` `labyrinth*` `captivating` `commendable` `noteworthy` `invaluable` `indispensable` `comprehensive` | Words people rarely say out loud, but models use all the time. | The everyday word: "important", "detailed", "shows", "full". Or the fact itself. |
| `metaphor-verb` | 1 | `landscape of` `digital landscape` `evolving landscape` `navigate the complexit*` `navigating the complexit*` `navigate the world` `navigate the landscape` `underscores the` `underscore the` `underscoring` `harness the` `harnessing the` `harnesses the` `unlock the full` `unlock the power` `unlocks the power` `unlock new` `unlocks new` `a world of` | A verb or noun used as a figure of speech, where the plain word would do. | "Shows", "uses", "lets you". |
| `stiff-link` | 1 | `moreover` `furthermore` `additionally` `notably` `nevertheless` | Essay links between sentences. | "Also", "but", or nothing: start the next sentence. |
| `intensifier` | 1 | `truly` `genuinely` `incredibly` `remarkably` `profoundly` `undeniably` `unequivocally` | Turns up the volume instead of adding a fact. | Drop it, or give the number. |
| `stock-opener` | 2 | `in today's` `in this day and age` `in an era of` `in a world where` `imagine a world` `picture this` `let's dive in` `let's dive` `dive into` `deep dive` `let's explore` `let's take a look` `let's break it down` `let's unpack` `buckle up` `without further ado` `look no further` `have you ever wondered` `ever wondered` | A warm-up line before the point. | Start with the point. |
| `stock-filler` | 1 | `worth noting` `it's important to note` `it is important to note` `worth mentioning` `at the end of the day` `when it comes to` `the world of` `needless to say` `rest assured` `feel free to` `the best part` `here's the thing` `here's the kicker` `say goodbye to` `say hello to` `a wide array of` | Words that announce a point instead of making it. | Make the point. |
| `stock-closer` | 2 | `in conclusion` `in summary` `to sum up` `to summarize` `i hope this helps` `hope this helps` `happy to help` `let me know if` `if you have any questions` `don't hesitate to` `by following these steps` | A chat sign-off or an essay ending. Docs pages just stop. | End after the last fact. |
| `whether-or` | 1 | `whether you're … or` `whether you are … or` | A "for everyone" line that tells the reader nothing. | Say who it's for, or leave it out. |
| `restatement` | 1 | `in other words` `put simply` `simply put` `that is to say` `to put it another way` `put another way` | Says the last sentence again. | Keep the clearer of the two sentences. |
| `contrast-frame` | 2 | `not just … but` `not only … but` `not merely … but` `isn't just … it's` `isn't just … it is` `it's not about … it's about` `more than just` | A built-up contrast for effect. | Say what it is. |
| `group-of-three` | 1 | `2` | *Hint.* Two or more lists of exactly three single words in one paragraph ("fast, simple, and secure"). Models reach for threes by reflex. | List what's true, however many that is. |
| `colon-heading` | 1 | `2` | A heading that sets up a reveal after a colon ("Privacy: your data, your rules"). | A plain heading that names the task or the topic. |
| `echo` | 1 | `0.75` | *Hint.* A sentence that shares most of its words with the one before it, so it only says it again. | Delete one of them. |
| `even-rhythm` | 1 | `6` `0.2` | *Hint.* Six or more sentences in one paragraph, all about the same length. People vary their sentences without trying. | Mix short and long. Cut what's filler. |
| `rhetorical-question` | 1 | `8` | *Hint.* A short question in a paragraph that the next sentence answers ("The catch? There isn't one."). | Say the answer. |
| `bold-leads` | 1 | `3` `75` | Three or more list items, and three in four or more start with a bold phrase that ends in its own period or colon ("**Faster setup:** you…"). A bold UI label and its meaning (**Inactive**: …) is fine. | A plain list, or a table if each item has a name and a description. |
| `emoji` | 2 | `1F300-1FAFF` `2600-26FF` `2705` `2728` `274C` `2757` `27A1` `2B50` | Emoji as list bullets or heading decoration. The app's own symbols in a sentence (⚙, ✕) are fine. | Plain bullets and plain headings. |
| `summary-end` | 2 | `summary` `conclusion` `key takeaways` `takeaways` `wrapping up` `final thoughts` `recap` | The last heading sums up the page. A docs page that needs a summary at the end is too long. | Put the most important part first. |
| `sycophancy` | 2 | `great question` `good question` `excellent question` `you're absolutely right` `you are absolutely right` `excellent choice` `great choice` `i'd be happy to` `i would be happy to` `certainly!` `absolutely!` | Chat-assistant flattery. | Answer. |
| `false-stakes` | 2 | `more than ever` `never been more important` `never been higher` `the stakes` `the future of` `don't miss out` `before it's too late` | Invents urgency the reader didn't ask for. | Say what the feature does. |
| `invented-experience` | 2 | `in my experience` `we've all been there` `as someone who` `i've seen` `i remember when` `trust me` `believe me` `speaking from experience` `let's be honest` `let's face it` | Claims a life the writer didn't have. Docs state facts. | The fact, and how we checked it. |

## Before a page ships

- [ ] Would a person say this sentence to a colleague? If it sounds like a press release, rewrite it.
- [ ] Every UI label matches the app, in bold.
- [ ] Every fact was checked in the code or the app. No leftover `TODO(verify)`.
- [ ] Limits are stated plainly.
- [ ] Every feature has an ID and a matching check.
- [ ] The anti-slop check passes; the score and every kept hit are in the pull request.
