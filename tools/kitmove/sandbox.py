"""Disposable Newbound instances for the kit-move suite.

Same idea as tests/common: a fresh temp directory with copies of the core
libraries, its own config and two fixture users, the newbound binary started
there, and everything deleted afterwards. It never touches the checkout's
data/ or a running instance.

What it adds:
  - a source can be a checkout folder or a git ref (the store, html and
    runtime come from `git archive <ref>`), so "before" and "after" both run
    from source;
  - peers: instances with the peer library, each on its own P2P port. Peers
    must run inside a network namespace of their own (`isolate()`), so that
    LAN discovery can never reach a real instance;
  - signed-in sessions for the browser tools (session ids, never passwords).

Python stdlib only.
"""
import http.cookiejar
import json
import os
import secrets
import shutil
import socket
import subprocess
import sys
import tarfile
import tempfile
import time
import urllib.parse
import urllib.request
from pathlib import Path

from store import Store

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
CORE = ["app", "dev", "security"]
BOOT_TIMEOUT = 90
# Inside the namespace: the address a browser uses to act as another device on the LAN.
OTHER_ADDRESS = "10.77.0.1"


def default_binary():
    exe = "newbound.exe" if os.name == "nt" else "newbound"
    return REPO / "target" / "release" / exe


# ------------------------------------------------------------ isolation

def isolated():
    return os.environ.get("KITMOVE_ISOLATED") == "1"


def isolate(argv=None):
    """Re-run this program inside its own user + network namespace (Linux).

    Inside, only loopback exists: instances can reach each other on
    127.0.0.1, and nothing (discovery included) can reach the real network.
    Returns only when already isolated; otherwise exits with the child's code.
    """
    if isolated():
        return
    if sys.platform != "linux" or not shutil.which("unshare"):
        sys.exit("peer runs need Linux with unshare (a private network namespace). "
                 "On this OS run single-instance layers only, or pass --no-isolation "
                 "knowing that LAN discovery is then not sealed off.")
    argv = argv or [sys.executable] + sys.argv
    env = dict(os.environ, KITMOVE_ISOLATED="1")
    # `ip` needs CAP_NET_ADMIN in the new namespace, which -r gives. The two
    # broadcast routes let LAN discovery (UDP broadcast) loop back between
    # the instances in here, the way it works between devices on a LAN.
    net = ("ip link set lo up; ip route add broadcast 255.255.255.255 dev lo table local 2>/dev/null; "
           "ip route add 255.255.255.255/32 dev lo 2>/dev/null; "
           # A second address, so a page can be opened "from another device".
           f"ip link add km0 type dummy 2>/dev/null && ip addr add {OTHER_ADDRESS}/24 dev km0 && ip link set km0 up; ")
    cmd = ["unshare", "-rn", "sh", "-c", net + 'exec "$@"', "sh"] + argv
    sys.exit(subprocess.call(cmd, env=env))


# ------------------------------------------------------------ sources

class Source:
    """Where an instance's store comes from: a folder, or a git ref of REPO.

    `repo` and `paths` make it a source in another repo (an app's own repo,
    which brings only its data/ folder): Source("origin/main", repo=..., paths=["data"])."""

    def __init__(self, spec=None, repo=None, paths=("data", "html", "runtime")):
        self.repo = Path(repo or REPO)
        self.spec = spec or str(self.repo)
        self._tmp = None
        p = Path(self.spec)
        if p.is_dir() and (p / "data").is_dir():
            self.root = p.resolve()
            self.label = str(self.root)
            if self.root == self.repo.resolve():
                # no local paths in what gets committed: name the commit instead
                sha = subprocess.run(["git", "-C", str(self.repo), "rev-parse", "--short=10", "HEAD"], capture_output=True, text=True).stdout.strip()
                dirty = subprocess.run(["git", "-C", str(self.repo), "status", "--porcelain", "--"] + list(paths),
                                       capture_output=True, text=True).stdout.strip()
                what = "this checkout" if self.repo == REPO else f"the {self.repo.name} checkout"
                self.label = f"{what} ({sha}{', uncommitted store changes' if dirty else ''})"
        else:
            self._tmp = Path(tempfile.mkdtemp(prefix="kitmove-src-"))
            sha = subprocess.check_output(["git", "-C", str(self.repo), "rev-parse", "--verify", self.spec + "^{commit}"],
                                          text=True).strip()
            tar = self._tmp / "src.tar"
            subprocess.check_call(["git", "-C", str(self.repo), "archive", "-o", str(tar), sha] + list(paths))
            with tarfile.open(tar) as t:
                t.extractall(self._tmp, filter="data") if hasattr(tarfile, "data_filter") else t.extractall(self._tmp)
            tar.unlink()
            self.root = self._tmp
            self.label = f"{self.spec} ({sha[:10]})" if self.repo == REPO else f"{self.repo.name} {self.spec} ({sha[:10]})"
            self.sha = sha

    def rust_differs_from_checkout(self):
        """True when the ref's generated Rust differs from the checkout's: then
        the checkout's binary doesn't match the ref's store."""
        if not self._tmp:
            return False
        r = subprocess.run(["git", "-C", str(self.repo), "diff", "--quiet", self.sha, "--", "newbound_core/src", "src"])
        return r.returncode != 0

    def cleanup(self):
        if self._tmp:
            shutil.rmtree(self._tmp, ignore_errors=True)


def _copy_tree(src, dst):
    shutil.copytree(src, dst, symlinks=False, dirs_exist_ok=True)


# ------------------------------------------------------------ instance

class Instance:
    def __init__(self, name, source=None, apps=None, peer=False, config=None, binary=None, keep=False,
                 http_port=0, p2p_port=None, workdir=None, extra_libs=None, dylibs=None, env=None):
        self.name = name
        self.source = source if isinstance(source, Source) else Source(source)
        self.apps = list(apps or CORE)
        if peer and "peer" not in self.apps:
            self.apps.append("peer")
        self.config = dict(config or {})
        self.binary = Path(binary or default_binary())
        self.keep = keep
        base = Path(workdir) if workdir else Path(tempfile.gettempdir())
        self.dir = base / f"kitmove-{name}-{os.getpid()}-{secrets.token_hex(4)}"
        self.extra_libs = [Path(p) for p in (extra_libs or [])]
        # {lib: built dylib}: a library with Rust needs its dylib where the
        # hot-loader looks for it, <instance>/<lib>/target/release/
        self.dylibs = {k: Path(v) for k, v in (dylibs or {}).items()}
        self.env = dict(env or {})
        self.http_port = http_port
        self.p2p_port = p2p_port
        self.proc = None
        self.port = None
        self.passwords = {}
        self.sessions = {}

    # -- fixture
    def build(self):
        src = self.source.root
        self.dir.mkdir(parents=True)
        for lib in self.apps:
            _copy_tree(src / "data" / lib, self.dir / "data" / lib)
            rt_src, rt_dst = src / "runtime" / lib, self.dir / "runtime" / lib
            rt_dst.mkdir(parents=True, exist_ok=True)
            if (rt_src / "app.properties").is_file():
                shutil.copy2(rt_src / "app.properties", rt_dst / "app.properties")
            if (rt_src / "src").is_dir():
                _copy_tree(rt_src / "src", rt_dst / "src")
        # Other people's libraries (their repo's data/<lib>), with their app bundles.
        for p in self.extra_libs:
            _copy_tree(p, self.dir / "data" / p.name)
            # an app bundle is a folder; a stray file there (e.g. an untracked
            # _APPS/app.properties left by a local install) isn't one
            for bundle in sorted(b for b in (p / "_APPS").glob("*") if b.is_dir()) if (p / "_APPS").is_dir() else []:
                _copy_tree(bundle, self.dir / "runtime" / bundle.name)
                self.apps.append(bundle.name) if bundle.name not in self.apps else None
            if p.name not in self.apps:
                self.apps.append(p.name)
        for lib, f in self.dylibs.items():
            if not f.is_file():
                raise RuntimeError(f"{lib}'s dylib is not built: {f}")
            (self.dir / lib / "target" / "release").mkdir(parents=True, exist_ok=True)
            shutil.copy2(f, self.dir / lib / "target" / "release" / f.name)
        _copy_tree(src / "html", self.dir / "html")
        # The crate manifests, so Settings' Platform engine can read the
        # flowlang/ndata versions (dev.crate_versions), as on a real install.
        for m in ("Cargo.toml", "Cargo.lock", "newbound_core/Cargo.toml"):
            if (REPO / m).is_file():
                (self.dir / m).parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(REPO / m, self.dir / m)
        cfg = {"headless": "true", "http_address": "127.0.0.1", "http_port": str(self.http_port),
               "apps": ",".join(self.apps), "default_app": "app", "security": "on",
               "machineid": self.name, "sessiontimeoutmillis": "28800000"}
        if self.p2p_port:
            cfg["p2p_port"] = str(self.p2p_port)
        cfg.update(self.config)
        (self.dir / "config.properties").write_text("".join(f"{k}={v}\n" for k, v in cfg.items()))
        users = self.dir / "users"
        users.mkdir()
        self.passwords = {"admin": secrets.token_hex(16), "tester": secrets.token_hex(16)}
        (users / "admin.properties").write_text(f"displayname=Test Admin\ngroups=admin\npassword={self.passwords['admin']}\n")
        (users / "tester.properties").write_text(f"displayname=Test User\ngroups=testers\npassword={self.passwords['tester']}\n")
        for f in users.iterdir():
            try:
                os.chmod(f, 0o600)
            except OSError:
                pass
        (self.dir / "tmp").mkdir()
        return self

    # -- process
    def start(self):
        if not self.dir.exists():
            self.build()
        log = open(self.dir / "newbound.log", "ab")
        env = dict(os.environ, TMPDIR=str(self.dir / "tmp"), TMP=str(self.dir / "tmp"), TEMP=str(self.dir / "tmp"), **self.env)
        # Builds an instance starts (installing an FFI library) can't reach
        # crates.io from inside the private network: use cargo's local cache.
        # (Not a shared CARGO_TARGET_DIR: the hot-loader looks in <lib>/target.)
        env.setdefault("CARGO_NET_OFFLINE", "true")
        env.pop("CARGO_TARGET_DIR", None)
        self.proc = subprocess.Popen([str(self.binary)], cwd=self.dir, stdin=subprocess.DEVNULL,
                                     stdout=log, stderr=subprocess.STDOUT, env=env)
        self.port = self._wait_port()
        self._wait_http()
        return self

    def log(self):
        try:
            return (self.dir / "newbound.log").read_text(errors="replace")
        except OSError:
            return ""

    def _wait_port(self):
        marker = "HTTP TCP listening on port "
        end = time.time() + BOOT_TIMEOUT
        while time.time() < end:
            lg = self.log()
            i = lg.rfind(marker)
            if i >= 0:
                rest = lg[i + len(marker):]
                digits = "".join(c for c in rest[:6] if c.isdigit())
                if digits and rest[len(digits):len(digits) + 1] in ("\n", "\r"):
                    return int(digits)
            if self.proc.poll() is not None:
                raise RuntimeError(f"{self.name} exited during startup:\n{lg[-3000:]}")
            time.sleep(0.05)
        raise RuntimeError(f"{self.name} did not report its port:\n{self.log()[-3000:]}")

    def _wait_http(self):
        end = time.time() + BOOT_TIMEOUT
        while time.time() < end:
            try:
                urllib.request.urlopen(self.url + "/", timeout=2).read()
                return
            except urllib.error.HTTPError:
                return
            except OSError:
                time.sleep(0.1)
        raise RuntimeError(f"{self.name} did not answer HTTP")

    @property
    def url(self):
        return f"http://127.0.0.1:{self.port}"

    def stop(self):
        """Stop our own process (by its PID, never by name)."""
        if self.proc and self.proc.poll() is None:
            self.proc.terminate()
            try:
                self.proc.wait(10)
            except subprocess.TimeoutExpired:
                self.proc.kill()
                self.proc.wait()
        self.proc = None

    def kill(self):
        """Pull the plug: what a peer going offline mid-task looks like."""
        if self.proc and self.proc.poll() is None:
            self.proc.kill()
            self.proc.wait()
        self.proc = None

    def destroy(self):
        self.stop()
        if self.keep:
            print(f"kept {self.dir}", file=sys.stderr)
            return
        for _ in range(50):
            shutil.rmtree(self.dir, ignore_errors=True)
            if not self.dir.exists():
                return
            time.sleep(0.1)

    # -- HTTP
    def _session_id(self, jar):
        """The session id in a cookie jar. The cookie is named per instance,
        sessionid_<port>; a server from before that names it sessionid."""
        port = urllib.parse.urlparse(self.url).port
        for name in ("sessionid_%s" % port, "sessionid"):
            sid = next((c.value for c in jar if c.name == name), None)
            if sid:
                return sid
        return None

    def opener(self, user=None):
        jar = http.cookiejar.CookieJar()
        op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
        if user:
            body = urllib.parse.urlencode({"user": user, "pass": self.passwords[user]}).encode()
            op.open(self.url + "/app/login", body, timeout=30).read()
            sid = self._session_id(jar)
            self.sessions[user] = sid
        return op

    def new_session(self, user):
        """A second sign-in of the same user: what a fresh browser gets when
        that person signs in there. The first session stays as it was."""
        if not hasattr(self, "_fresh"):
            self._fresh = {}
        if user not in self._fresh:
            jar = http.cookiejar.CookieJar()
            op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
            body = urllib.parse.urlencode({"user": user, "pass": self.passwords[user]}).encode()
            op.open(self.url + "/app/login", body, timeout=30).read()
            self._fresh[user] = self._session_id(jar)
        return self._fresh[user]

    def session(self, user):
        if user not in self.sessions:
            self.opener(user)
        return self.sessions[user]

    def get(self, path, user="admin", timeout=120):
        op = self.opener(user) if user else self.opener()
        with op.open(self.url + path, timeout=timeout) as r:
            return json.loads(r.read().decode() or "null")

    def call(self, lib, ctl, cmd, args=None, user="admin", timeout=600):
        """Run a command through /app/exec, by name (ids are looked up)."""
        st = Store(self.dir)
        hit = [m for m in st.commands(lib, ctl) if m["name"] == cmd]
        if not hit:
            raise KeyError(f"no command {lib}.{ctl}.{cmd}")
        op = self.opener(user) if user else self.opener()
        body = urllib.parse.urlencode({"lib": lib, "id": hit[0]["id"], "args": json.dumps(args or {})}).encode()
        with op.open(self.url + "/app/exec", body, timeout=timeout) as r:
            return json.loads(r.read().decode() or "null")

    def state(self):
        return {"name": self.name, "url": self.url, "port": self.port, "p2p_port": self.p2p_port, "dir": str(self.dir),
                "pid": self.proc.pid if self.proc else None,
                "apps": self.apps, "source": self.source.label,
                "sessions": {u: self.session(u) for u in ("admin", "tester")},
                # a second sign-in per user, for "the same person in a fresh browser"
                "fresh_sessions": {u: self.new_session(u) for u in ("admin", "tester")}}


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    p = s.getsockname()[1]
    s.close()
    return p


class Group:
    """Several instances, started together and always torn down together."""

    def __init__(self):
        self.instances = []

    def add(self, inst):
        self.instances.append(inst)
        return inst

    def __enter__(self):
        return self

    def __exit__(self, *a):
        for i in self.instances:
            try:
                i.destroy()
            except Exception as e:  # keep tearing down the others
                print(f"teardown {i.name}: {e}", file=sys.stderr)
        # Sources belong to whoever made them (a run reuses one across groups).


def info(inst):
    return inst.get("/peer/info")["data"]


def add_device(a, b, group="admin", keepalive=True):
    """On `a`, add device `b` the way Peers' Add does: a user for b's ID, its
    public key, then a knock on its address."""
    bi = info(b)
    q = urllib.parse.urlencode({"id": bi["uuid"], "displayname": b.name, "password": secrets.token_hex(16),
                                "groups": json.dumps([group]), "keepalive": "true" if keepalive else "false",
                                "address": "127.0.0.1", "port": str(b.p2p_port)})
    r = a.get("/security/setuser?" + q)
    if not r or r.get("status") != "ok":
        raise RuntimeError(f"{a.name}: setuser for {b.name} failed: {r}")
    r = a.get("/peer/peer_key?" + urllib.parse.urlencode({"uuid": bi["uuid"], "action": "set", "publickey": bi["publickey"]}))
    if not r or r.get("status") != "ok":
        raise RuntimeError(f"{a.name}: peer_key for {b.name} failed: {r}")
    r = a.get("/peer/connect?" + urllib.parse.urlencode({"uuid": bi["uuid"], "targets": json.dumps(["127.0.0.1"])}))
    return bi["uuid"]


def connected(a, uuid):
    for p in a.get("/peer/peers").get("data") or []:
        if p.get("id") == uuid and p.get("connected"):
            return True
    return False


def pair(a, b, group="admin", timeout=90):
    """Make a and b peers of each other and wait until both say connected."""
    ub = add_device(a, b, group)
    ua = add_device(b, a, group)
    wait_for(lambda: connected(a, ub) and connected(b, ua), timeout, 1, f"{a.name} <-> {b.name} connected")
    return ua, ub


def wait_for(fn, timeout=60, every=0.5, what="condition"):
    end = time.time() + timeout
    last = None
    while time.time() < end:
        try:
            last = fn()
            if last:
                return last
        except Exception as e:  # the instance may still be settling
            last = e
        time.sleep(every)
    raise TimeoutError(f"timed out waiting for {what} (last: {last!r})")


if __name__ == "__main__":
    # Smoke: python3 sandbox.py [ref-or-folder]  -> starts one instance, prints its state, stops it.
    with Group() as g:
        i = g.add(Instance("smoke", sys.argv[1] if len(sys.argv) > 1 else None)).start()
        print(json.dumps({k: v for k, v in i.state().items() if k != "sessions"}, indent=1))
        print(json.dumps(i.get("/app/apps", user="admin"))[:200])
