#!/usr/bin/env python3
"""Rollback drill: a kit move went wrong after it was published; bring every
device back to the last good version. Sandboxes only, inside a private
network namespace (two peers). Nothing here touches a real instance.

  python3 tools/kitmove/rollback.py drill [--keep DIR]

What it proves, on a test app `kmroll` published from A and installed on B:

  1. Publishing deletes the previous package (runtime/dev/libraries/
     <lib>_<v-1>.zip), so the last good package must be kept on purpose
     before the move's republish. The drill keeps it (zip, .json, .hash and
     the library repo's commit) and checks it is really gone from A after.
  2. Peers only take a higher version. A plain `git revert` of the move also
     takes meta.json's version back, so the next Publish reuses the bad
     version number and B, already on it, is never offered the rollback
     (the "naive" pass shows this).
  3. The way that works ("right" pass): revert the move's content but keep
     meta.json and version.txt as they are now, commit, Publish: the version
     goes up by one, B updates, and B's library is file for file the kept
     good package (only meta.json, version.txt and the app's version= line
     differ).

The steps for a real app are in ROLLBACK.md beside this file.
"""
import argparse
import hashlib
import io
import json
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import sandbox as sb  # noqa: E402
import setups  # noqa: E402

LIB, NAME = "kmroll", "KM Roll"
GIT_ENV = {"GIT_AUTHOR_NAME": "kitmove", "GIT_AUTHOR_EMAIL": "kitmove@localhost",
           "GIT_COMMITTER_NAME": "kitmove", "GIT_COMMITTER_EMAIL": "kitmove@localhost", "PATH": "/usr/bin:/bin"}
VERSION_FILES = ("meta.json", "version.txt")


def git(repo, *args):
    return subprocess.run(["git", "-C", str(repo)] + list(args), check=True, capture_output=True, text=True, env=GIT_ENV).stdout.strip()


def set_page(i, text):
    """Change the test app's page through dev.code, as a move would."""
    html = f"<main><h1>{NAME}</h1><p id='km-page'>{text}</p></main>"
    r = i.call("dev", "code", "patch_control_facet", {"lib": LIB, "ctl": "main", "facet": "html", "old_snippet": "",
                                                      "new_snippet": html, "base": "", "label": "kitmove rollback drill",
                                                      "author": "", "nn_sessionid": ""})
    if r.get("status") != "ok":
        raise RuntimeError(f"page on {i.name}: {r}")


def page(i):
    """The page text in an instance's own store (what B serves after an install)."""
    from store import Store
    st = Store(i.dir)
    html = st.attachment(LIB, st.controls(LIB)["main"], "html") or ""
    return html.split("<p id='km-page'>")[-1].split("</p>")[0] if "km-page" in html else html


def lib_dir(i):
    p = i.dir / "data" / LIB
    return p.resolve() if p.is_symlink() else p


def _digest(name, data):
    """A file's hash for the comparison; an app.properties as its set of
    lines (Publish writes them in any order) without the version= line
    (Publish moves the app's version up too)."""
    if name == "app.properties":
        data = b"\n".join(sorted({l for l in data.replace(b"\r", b"").split(b"\n") if l and not l.startswith(b"version=")}))
    return hashlib.sha256(data).hexdigest()


def files(folder, skip=VERSION_FILES):
    """{relative path: sha256} for a library folder, without the version files."""
    out = {}
    for f in sorted(Path(folder).rglob("*")):
        if f.is_file() and f.name not in skip:
            out[f.relative_to(folder).as_posix()] = _digest(f.name, f.read_bytes())
    return out


def zip_files(zpath, skip=VERSION_FILES):
    out = {}
    with zipfile.ZipFile(zpath) as z:
        names = [n for n in z.namelist() if not n.endswith("/")]
        # the zip holds the folder's contents, possibly under one top folder
        top = ""
        if names and all(n.startswith(names[0].split("/")[0] + "/") for n in names):
            top = names[0].split("/")[0] + "/"
        for n in names:
            rel = n[len(top):]
            if Path(rel).name in skip:
                continue
            out[rel] = _digest(Path(rel).name, z.read(n))
    return out


def version(i):
    return setups.lib_version(i, LIB)


def drill(mode, keep_dir, log):
    """One pass. mode: 'naive' (git revert) or 'right' (revert, keep the version files)."""
    res = {"mode": mode, "steps": []}

    def step(what, **kv):
        kv["step"] = what
        res["steps"].append(kv)
        log(f"[{mode}] {what}: " + json.dumps({k: v for k, v in kv.items() if k != 'step'}))

    with sb.Group() as g:
        A = g.add(sb.Instance("A", peer=True, p2p_port=6311)).start()
        B = g.add(sb.Instance("B", peer=True, p2p_port=6312)).start()
        sb.pair(A, B)
        insts = {"A": A, "B": B}
        repo = A.dir / "repositories" / LIB
        libs = A.dir / "runtime" / "dev" / "libraries"

        # the last good version, published and installed on B
        setups.publish_app(insts, "A", LIB, NAME)
        set_page(A, "good page")
        setups.republish(insts, "A", LIB, NAME)
        good_v, good_sha = version(A), git(repo, "rev-parse", "HEAD")
        setups.install_from(insts, "B", LIB, "A")
        step("good version published and installed", A=good_v, B=version(B), B_page=page(B))

        # keep it, before the move's republish
        kd = Path(keep_dir) / mode
        kd.mkdir(parents=True, exist_ok=True)
        kept = []
        for n in (f"{LIB}_{good_v}.zip", f"{LIB}.json", f"{LIB}.hash"):
            shutil.copy2(libs / n, kd / n)
            kept.append(n)
        (kd / "commit.txt").write_text(good_sha + "\n")
        step("kept the last good package", files=kept, commit=good_sha[:10])

        # the move goes wrong, is published, and B takes it
        set_page(A, "broken move")
        setups.republish(insts, "A", LIB, NAME)
        bad_v, bad_sha = version(A), git(repo, "rev-parse", "HEAD")
        setups.install_from(insts, "B", LIB, "A")
        gone = not (libs / f"{LIB}_{good_v}.zip").exists()
        step("bad version published and installed", A=bad_v, B=version(B), B_page=page(B), good_zip_removed_by_publish=gone)

        # roll back on A
        if mode == "naive":
            git(repo, "revert", "--no-edit", bad_sha)
        else:
            git(repo, "revert", "--no-commit", bad_sha)
            # keep the version where it is now: it may only go up
            data = lib_dir(A).relative_to(repo.resolve()).as_posix()
            git(repo, "checkout", bad_sha, "--", *[f"{data}/{f}" for f in VERSION_FILES])
            git(repo, "commit", "-qm", f"Roll back {LIB} to the content of {good_sha[:10]}")
        step("reverted on A", meta_version=json.loads((lib_dir(A) / "meta.json").read_text()).get("version"))
        r = setups.republish(insts, "A", LIB, NAME)
        roll_v = version(A)
        step("published again", A=roll_v, rebuilt=r.get("data"))

        # what B gets: a peer only updates to a higher version
        offered = int(roll_v) > int(version(B))
        if offered:
            setups.install_from(insts, "B", LIB, "A")
        b_files = files(lib_dir(B))
        k_files = zip_files(kd / f"{LIB}_{good_v}.zip")
        same = b_files == k_files
        diff = sorted(set(b_files.items()) ^ set(k_files.items()))
        props = {}
        for rel in sorted({d[0] for d in diff if d[0].endswith("app.properties")}):
            with zipfile.ZipFile(kd / f"{LIB}_{good_v}.zip") as z:
                kept_p = next((z.read(n).decode() for n in z.namelist() if n.endswith(rel)), "")
            now_p = (lib_dir(B) / rel).read_text()
            props[rel] = {"kept": sorted(set(kept_p.splitlines()) - set(now_p.splitlines())),
                          "now": sorted(set(now_p.splitlines()) - set(kept_p.splitlines()))}
        step("B after the rollback", offered_to_B=offered, B=version(B), B_page=page(B),
             B_matches_kept_package=same, differing=[d[0] for d in diff][:10], app_properties=props)
        res.update(good=good_v, bad=bad_v, rolled=roll_v, b_version=version(B), b_page=page(B),
                   offered=offered, b_matches_kept=same, good_zip_removed_by_publish=gone)
        res["ok"] = (mode == "right" and offered and page(B) == "good page" and same and int(roll_v) == int(bad_v) + 1) or \
                    (mode == "naive" and not offered and page(B) == "broken move")
    return res


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("verb", choices=["drill"])
    ap.add_argument("--keep", default=str(HERE / "out" / "rollback"), help="where the kept packages go")
    ap.add_argument("--only", choices=["naive", "right"])
    a = ap.parse_args()
    sb.isolate()  # two peers: never outside a private network
    out = Path(a.keep)
    out.mkdir(parents=True, exist_ok=True)
    lines = []

    def log(s):
        print(s, flush=True)
        lines.append(s)

    results = [drill(m, out, log) for m in (["naive", "right"] if not a.only else [a.only])]
    (out / "drill.json").write_text(json.dumps(results, indent=1))
    for r in results:
        log(f"{r['mode']}: {'as expected' if r['ok'] else 'NOT as expected'} "
            f"(good v{r['good']}, bad v{r['bad']}, after rollback A v{r['rolled']}, B v{r['b_version']} showing {r['b_page']!r})")
    sys.exit(0 if all(r["ok"] for r in results) else 1)


if __name__ == "__main__":
    main()
