"""Setup steps a task group can ask for before its browser tasks run, named in
the group's spec: "setup": [["publish_app", "B", "kmtest", "KM Test"], ...].
Each runs on the group's own sandboxes, through the same commands a person's
clicks would reach (dev.code, dev.editcontrol.publishapp, dev.dev.install_lib)."""
import sandbox as sb


def publish_app(insts, on, lib, name, desc="A test app made by the kit-move suite"):
    """Make a small library with one control on `on` and publish it as an app."""
    i = insts[on]
    if lib not in (i.get("/app/libs").get("data") or {}) and not any(
            x.get("id") == lib for x in (i.get("/app/libs").get("data") or []) if isinstance(x, dict)):
        r = i.call("dev", "code", "add_library", {"lib": lib})
        if r.get("status") != "ok":
            raise RuntimeError(f"add_library {lib} on {on}: {r}")
        r = i.call("dev", "code", "create_control", {"lib": lib, "name": "main", "desc": desc, "author": "", "nn_sessionid": ""})
        if r.get("status") != "ok":
            raise RuntimeError(f"create_control on {on}: {r}")
    return republish(insts, on, lib, name, desc)


# A page that skips the kit: its own markup and fixed colors, no app:header,
# no app.ui parts, no tokens. It still loads api.js (every published page does).
OWN_UI_HTML = """<main class="own">
  <h1>Own UI</h1>
  <p>This app draws everything itself and uses none of the kit.</p>
  <button type="button" class="own-btn">Plain button</button>
</main>"""
OWN_UI_CSS = """html, body { margin: 0; background: #fdf6e3; }
.own { font: 16px/1.5 Georgia, serif; color: #073642; padding: 32px; }
.own h1 { font-size: 28px; color: #b58900; margin: 0 0 8px; }
.own-btn { font: inherit; background: #268bd2; color: #fff; border: 2px solid #073642; border-radius: 0; padding: 6px 14px; }"""


def own_ui_app(insts, on, lib, name):
    """A published app with its own UI that skips the kit (themes must leave it alone)."""
    i = insts[on]
    publish_app(insts, on, lib, name, "A test app with its own UI, made by the kit-move suite")
    for facet, src in (("html", OWN_UI_HTML), ("css", OWN_UI_CSS)):
        r = i.call("dev", "code", "patch_control_facet", {"lib": lib, "ctl": "main", "facet": facet, "old_snippet": "",
                                                          "new_snippet": src, "base": "", "label": "kitmove own UI",
                                                          "author": "", "nn_sessionid": ""})
        if r.get("status") != "ok":
            raise RuntimeError(f"own UI {facet} on {on}: {r}")
    return republish(insts, on, lib, name)


def ui_surface(inst):
    """What a page can use from this instance's app.ui: the names it sets on
    `me` (functions and values), and its `ui.version` if it has one."""
    import re
    from store import Store
    st = Store(inst.dir)
    js = st.attachment("app", st.controls("app")["ui"], "js") or ""
    names = set(re.findall(r"^me\.(\w+)\s*=", js, re.M))
    v = re.search(r"^me\.version\s*=\s*(\d+)", js, re.M)
    return names, int(v.group(1)) if v else None


def kit_app(insts, on, lib, name, old):
    """A moved app, published on `on` (the newer device): a page on the kit
    (app:ui, app:header) that uses everything `on`'s app.ui has and `old`'s
    lacks, as a page written against the newer kit would. When the newer kit
    has `ui.version`, the page checks it first, as KIT-v1's "Older peers"
    proposes: too old, and it says so instead of breaking."""
    import json as _json
    mine, need = ui_surface(insts[on])
    theirs, _ = ui_surface(insts[old])
    new = sorted(mine - theirs)
    i = insts[on]
    publish_app(insts, on, lib, name, "A moved app made by the kit-move suite (old peer / new peer)")
    html = ("<div class='data-control' data-control='app:ui:{}'></div>\n"
            "<div class='data-control' data-control='app:header:{\"title\":\"" + name + "\"}'></div>\n"
            "<main><p id='km-state' role='status'>Loading…</p></main>")
    js = ("var me = this;\n"
          "var NEW = " + _json.dumps(new) + ", NEED = " + _json.dumps(need) + ";\n"
          "me.uiReady = function(ui) {\n"
          "  var st = document.getElementById('km-state');\n"
          "  if (NEED != null && !(ui.version >= NEED)) { st.textContent = 'This app needs a newer Newbound on this device. Update Newbound in Peers.'; return; }\n"
          "  NEW.forEach(function(n) { if (ui[n] === undefined) throw new TypeError('ui.' + n + ' is not a function'); });\n"
          "  st.textContent = 'KM Kit ready';\n"
          "};\n")
    for facet, src in (("html", html), ("js", js)):
        r = i.call("dev", "code", "patch_control_facet", {"lib": lib, "ctl": "main", "facet": facet, "old_snippet": "",
                                                          "new_snippet": src, "base": "", "label": "kitmove kit app",
                                                          "author": "", "nn_sessionid": ""})
        if r.get("status") != "ok":
            raise RuntimeError(f"kit app {facet} on {on}: {r}")
    r = republish(insts, on, lib, name)
    print(f"kit_app {lib} on {on}: uses {new or 'nothing new'} from app.ui; ui.version needed: {need}")
    return r


def republish(insts, on, lib, name=None, desc=None):
    """Publish `lib` again from `on`: its version goes up, and `on` becomes its author."""
    i = insts[on]
    ctls = i.call("dev", "code", "list_controls", {"lib": lib})["data"]
    cid = [c for c in ctls if c["name"] == "main"][0]["id"]
    props = i.call("dev", "editcontrol", "get_publish_context", {"lib": lib, "control_id": cid, "nn_sessionid": ""})["data"]["properties"]
    props.update({"id": lib})
    if name:
        props["name"] = name
    if desc:
        props["desc"] = desc
    r = i.call("dev", "editcontrol", "publishapp", {"data": props})
    if r.get("status") != "ok":
        raise RuntimeError(f"publish {lib} on {on}: {r}")
    commit(i, lib)
    return r


def commit(inst, lib):
    """A library made with dev.code.add_library is a git checkout; commit what
    publishing wrote, as its developer would. (A peer's update is refused
    while the checkout has uncommitted edits.)"""
    import subprocess
    repo = inst.dir / "repositories" / lib
    if (repo / ".git").exists():
        env = {"GIT_AUTHOR_NAME": "kitmove", "GIT_AUTHOR_EMAIL": "kitmove@localhost",
               "GIT_COMMITTER_NAME": "kitmove", "GIT_COMMITTER_EMAIL": "kitmove@localhost", "PATH": "/usr/bin:/bin"}
        subprocess.run(["git", "-C", str(repo), "add", "-A"], check=True, env=env, capture_output=True)
        subprocess.run(["git", "-C", str(repo), "commit", "-qm", "published", "--allow-empty"], check=True, env=env, capture_output=True)


def install_from(insts, on, lib, frm):
    """On `on`, install `lib` from peer `frm` (what Applications' Install does)."""
    uuid = sb.info(insts[frm])["uuid"]
    r = insts[on].get(f"/dev/install_lib?lib={lib}&uuid={uuid}", timeout=600)
    if r.get("status") != "ok":
        raise RuntimeError(f"install {lib} on {on} from {frm}: {r}")
    commit(insts[on], lib)
    return r


def lib_version(inst, lib):
    for x in inst.get("/app/libs").get("data") or []:
        if isinstance(x, dict) and x.get("id") == lib:
            return x.get("version")
    return None


def run(insts, steps):
    for step in steps or []:
        fn, args = step[0], step[1:]
        globals()[fn](insts, *args)
