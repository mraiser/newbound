## What and why

<!-- One or two sentences someone who doesn't code can follow. Link the spec, mockup or issue. -->

## Screens

<!-- UI changes only: before and after, at desktop width and at 390 px. Delete this section if nothing on screen changed. -->

## Tested

<!-- What you ran and where (OS, sealed test instance, real device). Say what you couldn't test. -->

## Done when

- [ ] It targets `master`, not another pull request's branch.
- [ ] CI passes on Linux, macOS and Windows. New behavior has a test. Nothing works on only one OS (the Pi and NixOS count too).
- [ ] Docs are updated in the same pull request: the product guide (`guide.md`) and the technical page (`how-it-works.md`), with feature IDs. If nothing a user or developer sees changed, add a line `Docs: not needed (reason)`.
- [ ] Docs pages read right by `docs/voice/VOICE.md` and pass its check.
- [ ] The design check passes. A line that breaks a rule on purpose says why with `design-ok: <reason>`.
- [ ] Changes to the design guide (DESIGN.md, icons.md, the tokens) were OK'd by Alex first, with what they change.
- [ ] It works offline and without AI. Any AI feature is opt-in.
- [ ] Nothing new from outside: no new crate, script, font, file or service. If there has to be one, it's named here with its license and why.
- [ ] Store changes went through `dev.code`, not by hand in `data/`, and the store and its generated Rust are committed together. No local leftovers (root `Cargo.toml`, `src/generated_initializer.rs`, another machine's `api.rs`).
- [ ] No secrets, passwords, personal details or private library names.
