"""Read-only access to a Newbound store (the data/ tree) for the kit-move tools.

Records live at data/<lib>/<id padded to 16 with '_', split in 4x4 folders>/<id>,
with attachments beside them as <id>.<ext> (html, css, js, ...). Nothing here
ever writes to a store.
"""
import json
from pathlib import Path


class Store:
    def __init__(self, root):
        # root: a checkout (has data/) or a sandbox instance dir; or a list of
        # them, when an app's library lives in another repo: a library is read
        # from the first root that has it.
        roots = root if isinstance(root, (list, tuple)) else [root]
        self.roots = [Path(r) for r in roots]
        self.root = self.roots[0]
        self.data = self.root / "data"
        self._controls = {}
        self._cmd_index = {}

    def lib_dir(self, lib):
        for r in self.roots:
            if (r / "data" / lib).is_dir():
                return r / "data" / lib
        return self.data / lib

    def path(self, lib, rid):
        p = (rid + "_" * 16)[:16]
        return self.lib_dir(lib) / p[0:4] / p[4:8] / p[8:12] / p[12:16] / rid

    def record(self, lib, rid):
        f = self.path(lib, rid)
        if not f.is_file():
            return None
        return json.loads(f.read_text(encoding="utf-8"))

    def attachment(self, lib, rid, ext):
        f = self.path(lib, rid).with_name(rid + "." + ext)
        return f.read_text(encoding="utf-8") if f.is_file() else None

    def libs(self):
        return sorted({p.name for r in self.roots if (r / "data").is_dir() for p in (r / "data").iterdir()
                       if p.is_dir() and not p.name.startswith(".")})

    def controls(self, lib):
        """{name: id} for a library's controls."""
        if lib not in self._controls:
            r = self.record(lib, "controls")
            out = {}
            if r:
                for c in r.get("data", {}).get("list", []):
                    out[c["name"]] = c["id"]
            self._controls[lib] = out
        return self._controls[lib]

    def control(self, lib, ctl):
        cid = self.controls(lib).get(ctl)
        return (cid, self.record(lib, cid)) if cid else (None, None)

    def commands(self, lib, ctl):
        """[{name, id, params, groups, returntype, desc, type}] for one control."""
        cid, rec = self.control(lib, ctl)
        if not rec:
            return []
        out = []
        for c in rec.get("data", {}).get("cmd", []):
            meta = {"name": c["name"], "id": c["id"], "params": [], "groups": "", "returntype": "", "desc": "", "type": ""}
            r = self.record(lib, c["id"])
            if r:
                d = r.get("data", {})
                meta["type"] = d.get("type", "")
                impl = self.record(lib, d.get(meta["type"], "")) if meta["type"] else None
                if impl:
                    i = impl.get("data", {})
                    meta["params"] = [p.get("name") for p in i.get("params", []) if isinstance(p, dict)]
                    meta["param_types"] = {p.get("name"): p.get("type", "") for p in i.get("params", []) if isinstance(p, dict)}
                    meta["groups"] = i.get("groups", "")
                    meta["returntype"] = i.get("returntype", "")
                    meta["desc"] = i.get("desc", "")
            out.append(meta)
        return out

    def find_command(self, lib, cmd):
        """Controls of `lib` that have a command named `cmd`: [(ctl, meta)]."""
        if lib not in self._cmd_index:
            idx = {}
            for ctl in self.controls(lib):
                for m in self.commands(lib, ctl):
                    idx.setdefault(m["name"], []).append((ctl, m))
            self._cmd_index[lib] = idx
        return self._cmd_index[lib].get(cmd, [])
