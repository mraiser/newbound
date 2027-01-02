// frame — Development's page on the kit (DESIGN.md §X.2): the shared header
// (⌂, Development, the path library ▸ control, the page action, Newbound
// search, Development's own tools Git, Deploy, Session and Agent, Show
// details, ?, the bell and You), and the hash router that mounts Libraries
// (dev.libs), a control's page (dev.ctls), the flow editor, git and deploy
// into the stage.
// Routes: #/libs · #/libs/<lib> · #/ctls/<lib>/<ctlId>[/cmd|facet/<name>]
//         · #/flow/<lib>/<ctlId>/<cmdId> · #/git · #/deploy


var me = this;
var ME = document.getElementById(me.UUID);

// The kit's ui (app.ui) arrives through uiReady, once the header is in. An
// app.ui older than what this page uses (ui.version 5: setPath, setAction,
// Newbound search's providers) gets "This app needs a newer Newbound"
// instead of a broken page, and so does one so old it never calls uiReady.
var UI = null;
function tooOld() {
  if (ME.querySelector(".fr-old")) return;
  ME.querySelector(".fr-page").hidden = true;
  var d = document.createElement("div");
  d.className = "fr-old";
  d.setAttribute("role", "alert");
  d.innerHTML = '<h1>Development</h1><p>This app needs a newer Newbound on this device. Update Newbound in Peers.</p>'
    + '<p><a href="../peer/index.html">Open Peers</a> · <a href="../app/index.html">All apps</a></p>';
  ME.appendChild(d);
}
var uiP = new Promise(function (res) {
  me.uiReady = function (ui) {
    UI = ui;
    if (!(ui.version >= 5)) { tooOld(); return; }
    var old = ME.querySelector(".fr-old"); if (old) old.remove();
    ME.querySelector(".fr-page").hidden = false;
    res(ui);
  };
});

var readyP = new Promise(function (res) {
  me.ready = function () {
    setTimeout(function () { if (!UI) tooOld(); }, 8000);
    res();
  };
}).then(function () { return uiP; }).then(async (ui) => {
  // library apis ride their mounted elements (zero-globals doctrine);
  // .nb-viewctx on this frame's own mount is the page's one registry
  const { hasWebGL } = ME.querySelector('[data-control="app:webgl"]').api;
  const viewctx = document.querySelector(".nb-viewctx").api;
  const jsonP = (c2, v2) => new Promise((res2) => json(c2, v2, res2));
  const invokeP = (l2, c2, m2, a2) => new Promise((res2) => invokeCommand(l2, c2, m2, a2, res2));
  const readRec = async (l2, id2) => {
    const r2 = await jsonP("../app/read", "lib=" + encodeURIComponent(l2) + "&id=" + encodeURIComponent(id2));
    return r2.status === "ok" ? r2.data : new Error(r2.msg || "read failed");
  };
  // mount a child control and resolve with its api once it is ready —
  // installControl is the platform's own mounter; waitReady is the
  // convention converted controls expose when their setup is async
  function mount(name, el, props) {
    return new Promise(function (res) {
      installControl(el, "dev", name, function (api) {
        if (api && api.waitReady) api.waitReady(function () { res(api); });
        else res(api);
      }, props || {});
    });
  }

async function init(host) {
  const stage = host.querySelector(".fr-stage");
  const hdrHost = host.querySelector(".fr-hdr");
  const hdr = hdrHost.api;

  const toast = await mount("toast", host.querySelector(".fr-toast-slot"));

  const nav = {
    openLib: (lib) => { location.hash = `#/libs/${lib}`; },
    openControl: (lib, id) => { location.hash = `#/ctls/${lib}/${id}`; },
    openGit: () => { location.hash = "#/git"; },
    openDeploy: () => { location.hash = "#/deploy"; },
  };

  // ── Development's tools in the header (§X.2 item 7) ───────
  // Git and Deploy are pages, Session and Agent drawers; each is a quiet
  // button, highlighted (aria-pressed) while its page or drawer is open. They
  // sit between Newbound search and Show details. They are the kit's header
  // tools (.nb-hdr-tool): on phones they are rows in the You menu, which
  // presses them, so nothing here changes (Alex, 2027-01-02).
  const tools = {
    git: host.querySelector(".fr-git"),
    deploy: host.querySelector(".fr-deploy"),
    session: host.querySelector(".fr-session"),
    agent: host.querySelector(".fr-agent"),
  };
  const toolsBox = host.querySelector(".fr-tools");
  function placeTools() {
    const right = hdrHost.querySelector(".nb-hdr-right");
    const sw = right && right.querySelector(".nb-hdr-sw");
    if (!sw) return;
    for (const b of [tools.git, tools.deploy, tools.session, tools.agent]) right.insertBefore(b, sw);
    // Newbound search comes before them (the kit puts its box before Show details)
    const find = right.querySelector(".nb-find");
    if (find && (find.compareDocumentPosition(tools.git) & Node.DOCUMENT_POSITION_PRECEDING)) right.insertBefore(find, tools.git);
  }
  placeTools();
  toolsBox.remove();
  const press = (b, on) => b.setAttribute("aria-pressed", String(Boolean(on)));
  // a second press on Git or Deploy goes back where you were
  let lastPlace = "#/libs";
  tools.git.addEventListener("click", () => {
    if (location.hash.startsWith("#/git")) location.hash = lastPlace; else nav.openGit();
  });
  tools.deploy.addEventListener("click", () => {
    if (location.hash.startsWith("#/deploy")) location.hash = lastPlace; else nav.openDeploy();
  });

  // Newbound search does Development's jump (§X.18's one exception): the
  // jump control registers itself as a provider and opens what's picked.
  await mount("jump", host.querySelector(".fr-jump-slot"), nav);

  // session drawer — mounted lazily on first open
  let sessionApi = null;
  async function sessionOpen(on, focusPlugin) {
    if (!sessionApi) {
      sessionApi = await mount("session", host.querySelector(".fr-session-slot"), {
        toast,
        onClose: () => { press(tools.session, false); press(tools.agent, false); },
      });
    }
    if (on) sessionApi.open(); else sessionApi.close();
    const open = sessionApi.isOpen();
    press(tools.session, open);
    press(tools.agent, open && focusPlugin);
    if (open && focusPlugin) {
      const slot = host.querySelector(".fr-session-slot .ss-plugins");
      const first = slot && slot.querySelector("input, textarea, button");
      if (slot && slot.scrollIntoView) slot.scrollIntoView({ block: "nearest" });
      if (first) first.focus();
    }
  }
  tools.session.addEventListener("click", () => {
    sessionOpen(!(sessionApi && sessionApi.isOpen() && tools.session.getAttribute("aria-pressed") === "true"), false);
  });
  // Agent: only when an add-on registers a plugin into the session drawer
  // (today the Agent's row lives there). The button takes that library's app
  // name; without an add-on there is no button (Newbound works without AI).
  tools.agent.addEventListener("click", () => {
    const pressed = tools.agent.getAttribute("aria-pressed") === "true";
    sessionOpen(!pressed, true);
  });
  invokeP("dev", "plugins", "list_plugins", {}).then(async (r2) => {
    if (!r2 || r2.status !== "ok" || !r2.data) return;
    const entry = Object.values(r2.data).find((e) => e && e.target_lib === "dev" && e.target_ctl === "session" && e.plugin_lib);
    if (!entry) return;
    const apps = await jsonP("../app/apps", null);
    const app = apps && apps.status === "ok" && Array.isArray(apps.data)
      ? apps.data.find((a) => a && (a.id === entry.plugin_lib || (a.libraries || "").split(",").includes(entry.plugin_lib)))
      : null;
    const name = (app && app.name) || (entry.plugin_lib.charAt(0).toUpperCase() + entry.plugin_lib.slice(1));
    tools.agent.textContent = name;
    tools.agent.title = name + ": in the Session drawer";
    tools.agent.hidden = false;
    placeTools();
  });

  // ── where you are: the header's path (§X.2, opened item) ──
  function setCrumb(lib, ctlName, ctlHref) {
    const steps = [];
    if (lib) steps.push(ctlName ? { label: lib, href: `#/libs/${lib}` } : { label: lib });
    if (ctlName) steps.push(ctlHref ? { label: ctlName, href: ctlHref } : { label: ctlName });
    hdr.setPath(steps);
  }

  // ── the page action: New library on the gallery, New control in a library
  const ADD = "../app/asset/app/icons/ui/dark/add.svg";
  let actionRun = null;
  function setAction(a) {
    actionRun = a ? a.run : null;
    hdr.setAction(a ? { label: a.label, icon: ADD } : null);
  }
  hdrHost.addEventListener("nb-header-action", () => { if (actionRun) actionRun(); });

  // ── routing ───────────────────────────────────────────────
  let libsApi = null;
  // the currently-mounted flow editor or control page, disposed on navigation (the 3D
  // flow editor holds a WebGL stage with window listeners + a render loop —
  // dropping its DOM isn't enough; it must be torn down).
  let stageApi = null;

  async function route() {
    // the rename (Shelf → Libraries, Workbench → controls), migration code:
    // the only place the old addresses stay. A bookmark or a link from
    // another app or an older peer (#/shelf…, #/bench/…) opens the same
    // place under its new address.
    const OLD = location.hash.match(/^#\/(shelf|bench)(\/.*)?$/);
    if (OLD) { location.replace((OLD[1] === "shelf" ? "#/libs" : "#/ctls") + (OLD[2] || "")); return; }
    if (stageApi) { stageApi.dispose?.(); stageApi = null; }
    viewctx.unregister("flow");   // re-registered below when a flow mounts
    const [, screen, lib, ctlId] = location.hash.split("/");
    const onGit = location.hash.startsWith("#/git");
    const onDeploy = location.hash.startsWith("#/deploy");
    press(tools.git, onGit);
    press(tools.deploy, onDeploy);
    if (!onGit && !onDeploy) lastPlace = location.hash || "#/libs";
    if (!location.hash.startsWith("#/libs") && location.hash !== "") setAction(null);

    if (onGit) {
      // the instance's repos panel — registry, branch verbs, sweep, import
      libsApi = null;
      stage.replaceChildren();
      const slot = document.createElement("div");
      slot.style.height = "100%";
      slot.style.overflow = "auto";
      stage.appendChild(slot);
      hdr.setPath([{ label: "Git" }]);
      stageApi = await mount("git", slot, { toast });
      return;
    }

    if (onDeploy) {
      // the build/deploy panel — target records, pipeline, log, artifacts
      libsApi = null;
      stage.replaceChildren();
      const slot = document.createElement("div");
      slot.style.height = "100%";
      slot.style.overflow = "hidden";
      stage.appendChild(slot);
      hdr.setPath([{ label: "Deploy" }]);
      stageApi = await mount("deploy", slot, { toast });
      return;
    }

    if (location.hash.startsWith("#/flow")) {
      // The 3D editor is the flow surface when WebGL is available — since the
      // P5 cutover that is dev.flowedit3d (the flow as scenehost-hosted
      // dev:flownode instances; same props contract {title, graph, source,
      // onBack} as the retired floweditor3d). The read-only 2D viewer
      // (floweditor) stays the no-WebGL fallback.
      const flowControl = hasWebGL() ? "flowedit3d" : "floweditor";
      // #/flow/sample — the bundled specimen; #/flow/<lib>/<ctl>/<cmd> when
      // real flow commands exist (none in this store yet).
      libsApi = null;
      stage.replaceChildren();
      const slot = document.createElement("div");
      slot.style.height = "100%";
      stage.appendChild(slot);
      if (lib === "sample") {
        // the specimen fixture shipped with the repo-era static IDE; the
        // platform-served IDE has no copy — the caption below says so
        const fx = null;
        if (!fx) {
          setCrumb("flowlang", "sample (unavailable here)");
          slot.innerHTML = `<p style="font: 13px var(--mono);
            color: var(--text-dim); padding: 2rem; max-width: 60ch;">
            The bundled specimen flow ships with the repo, not the installed
            Development — open a real flow command from a control's commands pane
            instead.</p>`;
          return;
        }
        setCrumb("flowlang", "sample ▸ a+b (crate test data)");
        stageApi = await mount(flowControl, slot, {
          title: { prefix: "flowlang ▸", name: "sample", suffix: "(crate test data)" },
          graph: fx.response.data,
          source: null, // the bundled specimen isn't a real command — read-only
          onBack: () => { location.hash = "#/libs"; },
        });
      } else {
        // real flow command: cmd record -> flow body record -> .flow attachment
        const [, , , ctlIdF, cmdIdF] = location.hash.split("/");
        const cmdRec = await readRec(lib, cmdIdF);
        const bodyId = cmdRec instanceof Error ? null : cmdRec.flow;
        const bodyRec = bodyId ? await readRec(lib, bodyId) : null;
        const raw = bodyRec && !(bodyRec instanceof Error) ? bodyRec.flow : null;
        const ctlRecF = await readRec(lib, ctlIdF);
        const ctlName = ctlRecF instanceof Error ? "…" : ctlRecF.name;
        const cmdName = cmdRec instanceof Error ? "…" : cmdRec.name;
        setCrumb(lib, `${ctlName} ▸ ${cmdName}`, `#/ctls/${lib}/${ctlIdF}`);
        if (!raw) {
          toast.show("could not load this flow command's graph");
          location.hash = `#/ctls/${lib}/${ctlIdF}`;
          return;
        }
        // view context: the flow body as loaded (in-flight 3D edits aren't
        // reflected until saved — the label says "as saved")
        const graphAsSaved = typeof raw === "string" ? raw : JSON.stringify(raw);
        viewctx.register("flow", () => ({
          label: `${ctlName} ▸ ${cmdName} flow body (as saved)`,
          fields: { lib, ctl: ctlName, cmdname: cmdName, flow: graphAsSaved },
        }));
        stageApi = await mount(flowControl, slot, {
          title: { prefix: `${lib} ▸ ${ctlName} ▸`, name: cmdName, suffix: "(flowlang)" },
          graph: typeof raw === "string" ? JSON.parse(raw) : raw,
          // names (not ids) — the flow-body pair resolves ctl/cmd by name,
          // like the rest of dev.code. flowedit3d enables editing once it
          // reads the body back.
          source: { lib, ctl: ctlName, cmd: cmdName },
          onBack: () => { location.hash = `#/ctls/${lib}/${ctlIdF}`; },
        });
      }
    } else if (location.hash.startsWith("#/ctls")) {
      libsApi = null;
      stage.replaceChildren();
      const slot = document.createElement("div");
      slot.style.height = "100%";
      stage.appendChild(slot);
      setCrumb(lib, "…");
      const ctls = await mount("ctls", slot, { lib, ctlId, toast });
      stageApi = ctls;
      setCrumb(lib, ctls.name ?? "…");
      // #/ctls/<lib>/<ctlId>/cmd/<name> or …/facet/<name>: a link from
      // another app (Atlas's "Open in Development") lands on that command or
      // facet tab, not just the control.
      const [, , , , what, which] = location.hash.split("/");
      if (which && (what === "cmd" || what === "facet")) revealInCtls(what, decodeURIComponent(which));
    } else {
      if (!libsApi) {
        stage.replaceChildren();
        const slot = document.createElement("div");
        slot.style.height = "100%";
        stage.appendChild(slot);
        libsApi = await mount("libs", slot, { ...nav, toast });
      }
      setCrumb(null, null);
      if (lib) {
        setCrumb(lib, null);
        await libsApi.showFan?.(lib);
      } else {
        libsApi.showAll?.();
      }
      setAction(libsApi.pageAction ? libsApi.pageAction() : null);
    }
  }

  // Press the facet's tab (or the commands tab, then the command's row) once
  // the control page has drawn them, the way a person would. Gives up quietly
  // after 8 s, or as soon as the user navigates elsewhere.
  function revealInCtls(what, name) {
    const at = location.hash;
    const t0 = Date.now();
    let tabbed = false;
    const tick = () => {
      if (location.hash !== at || Date.now() - t0 > 8000) return;
      const tab = stage.querySelector('.ctls-chip[id$="-tab-' + (what === "cmd" ? "cmd" : name) + '"]');
      if (!tab) return setTimeout(tick, 60);
      if (!tabbed) { tabbed = true; tab.click(); }
      if (what !== "cmd") return;
      const hit = [...stage.querySelectorAll(".ctls-cmd-main")]
        .find((b) => b.querySelector(".cname")?.textContent === name);
      if (hit) hit.click(); else setTimeout(tick, 60);
    };
    tick();
  }

  window.addEventListener("hashchange", route);
  // the kit's header may draw Newbound search after the first look: keep
  // the tools between it and Show details
  document.addEventListener("nb-header-ready", placeTools);

  // ── startup ───────────────────────────────────────────────
  if (!location.hash.startsWith("#/")) location.hash = "#/libs";
  await route();

  return {};
}

  return init(ME, ME.DATA || {});
}).catch(function (e) {
  console.log("frame failed to start: " + (e && e.message ? e.message : e));
  return null;
});
readyP.then(function (api) { if (api) Object.assign(me, api); });
me.waitReady = function (cb) { readyP.then(function () { cb(me); }); };
