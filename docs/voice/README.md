# Newbound writing voice

This folder is how Newbound's documentation should sound and how a docs page is put together. It sits next to [`docs/design/`](../design/README.md), which covers how the apps look.

| File | What it covers |
|---|---|
| [`VOICE.md`](VOICE.md) | **Start here.** The two voices (Engineer and Explainer), the page layout for `guide.md` and `how-it-works.md`, feature IDs and their checks, the anti-slop check with its two rules tables, and the checklist before a page ships. |
| [`voice_check.py`](voice_check.py) | The anti-slop check. Reads its rules from the tables in `VOICE.md`. Python 3.8 or newer, standard library only: `python3 docs/voice/voice_check.py <page.md>`. |
| [`voice_check_test.py`](voice_check_test.py) | Its self-tests: one example that must hit and one that must not for every rule, plus the sample pages. `python3 docs/voice/voice_check_test.py` |
| [`voice_samples/`](voice_samples/README.md) | Sample pages for the tests: machine-sounding text and the same content written plainly. |

App repos keep a pinned copy of `VOICE.md` (as `docs/VOICE.md`) and of the check and its tests (in `tools/` and `tests/`), with the commit they were copied from. To change a rule, change it here first, then copy it again.

The app pages it applies to are listed in [`docs/apps/README.md`](../apps/README.md). UI words (labels, buttons, messages) follow [`docs/design/DESIGN.md`](../design/DESIGN.md).
