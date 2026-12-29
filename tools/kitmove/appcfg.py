"""Where each app's ledger, tasks and docs live.

Core apps are listed in CORE below. An app from another repo (one this repo
never names) brings its own folder, and KITMOVE_APP_DIRS lists such folders
(separated like PATH). Each folder holds:

  kitmove.json   {"apps": {"<app>": {...}}}: the same keys as CORE, plus
                 "libs" (the libraries the repo brings, loaded into every
                 sandbox) and "crates" ({lib: crate folder} for a library
                 with Rust: its built dylib is copied in too). Paths are
                 relative to the repo: the folder's parent, or "repo".
  <app>.mjs      the tasks. Core's shared tasks (themes.mjs, peers.mjs) are
                 imported from process.env.KITMOVE_CORE_APPS.
  ledgers/       the app's ledger, scan, contracts and baseline.

Optional keys: "env" (environment for every sandbox, e.g. a test-only key
store), "tests_dir" (the repo's Rust tests, whose names start with the codes
its how-it-works page lists), "safe_args" (commands the contract step may really call, with
their arguments), "manual" and "partly" ({feature: why}), "lib" (the library
whose published page the guards check; default: the root's library).
"""
import json
import os
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent

CORE = {
    "applications": {"root": "app.app", "guide": "docs/apps/applications/guide.md",
                     "how": "docs/apps/applications/how-it-works.md",
                     "parity": "applications.md"},
    "security": {"root": "security.security", "guide": "docs/apps/security/guide.md",
                 "how": "docs/apps/security/how-it-works.md",
                 "parity": "security.md"},
    "development": {"root": "dev.dev", "guide": "docs/apps/development/guide.md",
                    "follow": ["dev.shelf", "dev.card", "dev.jump", "dev.workbench", "dev.preview", "dev.flowedit3d",
                               "dev.sceneeditor", "dev.session", "dev.git", "dev.github", "dev.libsettings",
                               # mounted by a computed name too (dev.frame's and dev.workbench's mount()):
                               # the code editor, the command signature row, the toast, the 2D flow
                               # viewer without WebGL, and the deploy screen
                               "dev.editor", "dev.signature", "dev.toast", "dev.floweditor", "dev.deploy"],
                    "how": "docs/apps/development/how-it-works.md",
                    "parity": "dev.md"},
    # The multi-peer tasks (peers.mjs) also run inside Applications'; the
    # Peers page's own tasks are peers_app.mjs, which includes them.
    "peers": {"root": "peer.peer", "lib": "peer", "guide": "docs/apps/peers/guide.md",
              "how": "docs/apps/peers/how-it-works.md", "parity": "peer.md",
              # the peer panel, mounted by a computed call (installControl)
              "follow": ["peer.headsup"], "spec": "peers_app.mjs"},
}


def app_dirs():
    return [Path(p).resolve() for p in os.environ.get("KITMOVE_APP_DIRS", "").split(os.pathsep) if p]


def dylib_name(crate):
    if os.name == "nt":
        return f"{crate}.dll"
    import sys
    return f"lib{crate}.dylib" if sys.platform == "darwin" else f"lib{crate}.so"


def get(app):
    """The app's config with resolved paths:
    repo, ledgers, spec (the tasks), store_roots (where the scanner reads
    controls: the app's repo first, then this one), libs (data folders loaded
    into every sandbox), dylibs ({lib: built file}), lib (the page's library)."""
    for d in app_dirs():
        f = d / "kitmove.json"
        if not f.is_file():
            continue
        conf = json.loads(f.read_text())
        if app not in conf.get("apps", {}):
            continue
        c = dict(conf["apps"][app])
        repo = (d / conf.get("repo", "..")).resolve()
        c.update(external=True, repo=repo, ledgers=d / "ledgers", spec=d / f"{app}.mjs",
                 store_roots=[repo, REPO])
        c["libs"] = [repo / "data" / lib for lib in c.get("libs", [])]
        c["dylibs"] = {lib: repo / crate / "target" / "release" / dylib_name(lib)
                       for lib, crate in c.get("crates", {}).items()}
        c.setdefault("lib", c["root"].split(".")[0])
        return c
    if app in CORE:
        c = dict(CORE[app])
        c.update(external=False, repo=REPO, ledgers=HERE / "ledgers", spec=HERE / "apps" / c.get("spec", f"{app}.mjs"),
                 store_roots=[REPO], libs=[], dylibs={})
        c.setdefault("lib", c["root"].split(".")[0])
        return c
    raise SystemExit(f"no app {app!r}: not in tools/kitmove/appcfg.py and in no KITMOVE_APP_DIRS folder")
