// deploy — the build/deploy panel over dev.deploy's target records
// (runtime/dev/deploy/targets/<name>.json). Three questions, top to bottom:
// can I build (preflight), what is it doing (the pipeline strip + log), and
// what did I get (artifacts, history). Build runs every step that is not
// marked manual; a manual step (a push, a live-device switch) sits past the
// publish gate and only runs after its script is shown and confirmed.
// One build at a time across all targets: a second one queues in the runner.

var me = this;
var ME = document.getElementById(me.UUID);

var readyP = (async () => {
  const invokeP = (m2, a2) => new Promise((res2) => invokeCommand("dev", "deploy", m2, a2, res2));
  // dev.deploy commands return FLAT ({status,...} IS the envelope); tolerate a
  // `data` ride anyway so a return-type change can't blank the UI
  async function call(cmd, params) {
    let env;
    try { env = await invokeP(cmd, params || {}); } catch (e) { env = { status: "err", msg: String(e && e.message ? e.message : e) }; }
    env = env || { status: "err", msg: "no reply" };
    const d = (env.data && typeof env.data === "object") ? env.data : env;
    return { ok: env.status === "ok" && (d.status ?? "ok") === "ok", msg: d.msg ?? env.msg ?? "", d };
  }

  const ACTIVE = ["running", "starting", "queued"];
  const ICON = { done: "✓", failed: "✗", running: "◐", starting: "◐", queued: "…", cancelled: "⊘", stalled: "!", pending: "○", skipped: "·" };
  const ERR = /\b(error|failed|refusing|panicked|fatal)\b|No such file|cannot /i;
  const CAP = 256 * 1024;
  const MAX_LINES = 4000;
  const now = () => Math.floor(Date.now() / 1000);
  function dur(s) {
    s = Math.max(0, Math.round(s));
    if (s < 60) return s + "s";
    const m = Math.floor(s / 60);
    if (m < 60) return m + ":" + String(s % 60).padStart(2, "0");
    return Math.floor(m / 60) + "h " + String(m % 60).padStart(2, "0") + "m";
  }
  function ago(t) {
    if (!t) return "";
    const d = now() - t;
    if (d < 60) return "just now";
    if (d < 3600) return Math.floor(d / 60) + "m ago";
    if (d < 86400) return Math.floor(d / 3600) + "h ago";
    return Math.floor(d / 86400) + "d ago";
  }
  function bytes(n) {
    if (!n) return "";
    const u = ["B", "KB", "MB", "GB", "TB"];
    let i = 0;
    while (n >= 1024 && i < 4) { n /= 1024; i++; }
    return (i ? n.toFixed(1) : n) + " " + u[i];
  }
  const h = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const optVal = (o) => (o && typeof o === "object") ? String(o.value ?? "") : String(o ?? "");
  const optLabel = (o) => (o && typeof o === "object") ? String(o.label ?? o.value ?? "") : String(o ?? "");

async function init(host, props) {
  const $ = (s) => host.querySelector(s);
  const sideNote = $(".dp-side-note");
  const toast = (props && props.toast) || {
    show(t) {
      sideNote.textContent = t;
      setTimeout(() => { if (sideNote.textContent === t) sideNote.textContent = ""; }, 8000);
    },
  };

  const S = {
    targets: [], active: null, queued: 0,
    sel: null,            // selected target name
    job: null,            // viewed job id
    jobData: null,        // its last status reply
    latest: true,         // follow the target's newest job (false once a history row is picked)
    step: null,           // selected step id
    log: "", logNote: "",
    pre: null,            // preflight reply for the selected target
    hist: [],
    params: {},
    box: null,            // {kind: "script"|"confirm", step, script, env, err}
    jumped: {},           // jobs already auto-opened at their failed step
    jumpTo: false,        // scroll the log to its first error on the next render
    showChecks: false,
    busy: false, tick: 0,
  };
  const cur = () => S.targets.find((t) => t.name === S.sel) || null;
  // the editor's state: a working copy of one target's record, plus its Files tab
  let mode = "run";
  const E = {
    name: null, rec: null, orig: "", tab: "steps", stepIdx: 0,
    check: null, checkT: null, checkSeq: 0, jsonErr: "", loadErr: "", saving: false,
    area: "files", list: null, listErr: "", open: null, fdrift: null, form: "",
    libs: null, libsErr: "", coreLibs: ["app", "dev", "peer", "security"],
    dragIdx: null,
  };
  const viewing = () => (S.jobData && S.jobData.job === S.job) ? S.jobData : null;
  function targetJobActive() {
    const t = cur();
    return !!(t && t.last_job && ACTIVE.includes(t.last_job.state));
  }
  // one step of the viewed job, with a state even for jobs from an engine
  // that did not record per-step state
  function stepState(id) {
    const j = viewing();
    if (!j || !id) return null;
    const s = (j.steps || []).find((x) => x.id === id);
    if (!s) return null;
    if (s.state) return s;
    let state = "pending";
    if (!s.selected) state = "skipped";
    else if (s.n < j.step) state = "done";
    else if (s.n === j.step) state = ACTIVE.includes(j.state) ? "running" : j.state;
    return Object.assign({}, s, { state });
  }

  // ── data ──────────────────────────────────────────────────
  async function refresh() {
    const r = await call("list_targets", {});
    if (!r.ok) { toast.show(r.msg || "list_targets failed"); return; }
    S.targets = Array.isArray(r.d.targets) ? r.d.targets : [];
    S.active = r.d.active
      || S.targets.map((t) => t.last_job).find((j) => j && ACTIVE.includes(j.state)) || null;
    S.queued = r.d.queued || 0;
    if (!S.sel || !cur()) {
      if (S.targets.length) { await select(S.targets[0].name); return; }
      S.sel = null;
    }
    const t = cur();
    // a run started elsewhere (another tab, an agent): follow it
    if (t && S.latest && t.last_job && t.last_job.job !== S.job) {
      S.job = t.last_job.job; S.jobData = t.last_job; S.step = null; S.box = null; S.log = "";
      renderStep();
      await loadJob();
    }
    renderList(); renderHead(); renderChanged(); renderPipe(); renderArts();
    if (mode === "edit") updateEditBar();
  }

  async function select(name) {
    S.sel = name; S.step = null; S.box = null; S.pre = null; S.hist = []; S.latest = true;
    S.log = ""; S.logNote = ""; S.showChecks = false;
    const t = cur();
    S.job = t && t.last_job ? t.last_job.job : null;
    S.jobData = t && t.last_job ? t.last_job : null;
    S.params = {};
    for (const p of ((t && t.params) || [])) S.params[p.name] = p.default || optVal((p.options || [])[0]);
    renderAll();
    await Promise.all([loadPre(), loadHist(), loadJob(), loadDrift()]);
  }

  async function loadPre() {
    const name = S.sel;
    if (!name) return;
    const r = await call("preflight", { target: name });
    if (name !== S.sel) return;
    S.pre = r.ok ? r.d : { ok: false, checks: [], error: r.msg || "preflight failed" };
    renderReady(); renderHead();
  }

  // imported files against where they came from (dev.deploy.drift)
  async function loadDrift() {
    const name = S.sel;
    S.drift = null;
    renderDrift();
    if (!name) return;
    const r = await call("drift", { target: name });
    if (name !== S.sel) return;
    S.drift = r.ok ? r.d : null;
    renderDrift();
  }

  function renderDrift() {
    const el = $(".dp-drift");
    el.replaceChildren();
    const d = S.drift;
    const entries = d && Array.isArray(d.entries) ? d.entries : [];
    if (!entries.length) return;
    const where = (e) => e.into + "/" + (e.to || "");
    const some = (a, n) => { const l = (a || []).filter((x) => x !== "."); return l.length ? " (" + l.slice(0, 3).join(", ") + (n > 3 ? ", …" : "") + ")" : ""; };
    let quiet = 0;
    for (const e of entries) {
      if (e.state === "source_missing") {
        el.appendChild(h("div", "d-bad", where(e) + " — its source is gone: " + e.from));
      } else if (e.state === "unreadable") {
        el.appendChild(h("div", "d-bad", where(e) + " — cannot read its source: " + (e.source_error || e.from)));
      } else if (e.state === "drifted") {
        const all = [].concat(e.source_changed || [], e.source_added || [], e.source_removed || []);
        el.appendChild(h("div", "d-warn", where(e) + " — differs from its source in " + e.source_differs
          + (e.source_differs === 1 ? " file" : " files") + some(all, e.source_differs) + " · imported " + ago(e.time) + " from " + e.from));
      } else quiet++;
      if (e.edited_here) {
        const loc = [].concat(e.local_changed || [], e.local_missing || []);
        el.appendChild(h("div", "d-dim", where(e) + " — edited in this target" + some(loc, e.edited_here)));
      }
    }
    if (quiet === entries.length) el.appendChild(h("div", "d-dim", "Imported files match their sources (" + entries.length + (entries.length === 1 ? " import)." : " imports).")));
  }

  async function loadHist() {
    const name = S.sel;
    if (!name) return;
    const r = await call("list_jobs", { target: name });
    if (name !== S.sel) return;
    S.hist = r.ok && Array.isArray(r.d.jobs) ? r.d.jobs : [];
    renderHist();
  }

  // the viewed job's state plus the log: the whole tail, or one step's slice
  async function loadJob() {
    const job = S.job;
    if (!job) { S.jobData = null; S.log = ""; S.logNote = ""; renderPipe(); renderLog(); renderArts(); return; }
    let off = 0, lim = 0, note = "", none = false;
    if (S.step) {
      const st = stepState(S.step);
      if (!st || st.log_offset == null) { none = true; lim = 1; }
      else {
        off = st.log_offset;
        const nxt = (viewing().steps || [])
          .filter((x) => x.log_offset != null && x.n > st.n).sort((a, b) => a.n - b.n)[0];
        if (nxt) {
          lim = Math.max(1, nxt.log_offset - off);
          if (lim > CAP) { off += lim - CAP; lim = CAP; note = "(showing the last 256 KB of this step)"; }
        }
      }
    }
    const r = await call("status", { job, offset: off, limit: lim });
    if (job !== S.job) return;
    if (!r.ok) { S.log = ""; S.logNote = r.msg || "could not read the job"; renderLog(); return; }
    S.jobData = r.d;
    if (none) {
      S.log = "";
      S.logNote = (S.jobData.steps || []).some((x) => x.log_offset != null)
        ? "(this step did not run in this job)" : "(this job has no per-step log index — clear the step to see the whole log)";
    } else { S.log = r.d.log || ""; S.logNote = note; }
    // a failed run opens at the step that failed, once
    if (r.d.state === "failed" && !S.jumped[job]) {
      S.jumped[job] = true;
      const bad = (r.d.steps || []).find((x) => x.state === "failed") || (r.d.steps || []).find((x) => x.n === r.d.step);
      S.jumpTo = true;
      if (bad && bad.log_offset != null && S.step !== bad.id) {
        S.step = bad.id; S.box = null;
        renderStep();
        await loadJob();
        return;
      }
    }
    renderHead(); renderPipe(); renderLog(); renderArts();
  }

  async function start(from, to) {
    const t = cur();
    if (!t) return;
    const r = await call("start", { target: t.name, from: from || "", to: to || "", params: S.params });
    if (!r.ok) { toast.show(r.msg || "could not start"); return; }
    S.latest = true; S.job = r.d.job; S.jobData = r.d; S.step = null; S.box = null; S.log = ""; S.logNote = "";
    $(".dp-follow").checked = true;
    renderStep();
    await refresh();
    await Promise.all([loadJob(), loadHist()]);
  }

  async function openBox(kind, step) {
    if (S.box && S.box.kind === kind && S.box.step === step.id) { S.box = null; renderStep(); return; }
    const t = cur();
    const r = await call("plan", { target: t.name, from: step.id, to: step.id, params: S.params });
    const ps = r.ok ? (r.d.steps || []).find((x) => x.id === step.id) : null;
    const script = ps ? ps.script : "";
    // only the variables this script mentions
    const env = String((r.ok && r.d.env) || "").split("\n")
      .filter((line) => { const m = /^export ([A-Z0-9_]+)=/.exec(line); return m && new RegExp("\\$\\{?" + m[1] + "\\b").test(script); })
      .map((line) => line.replace(/^export /, "")).join("\n");
    S.box = { kind, step: step.id, script, env, err: r.ok ? "" : (r.msg || "could not plan this step") };
    renderStep();
  }

  // ── render ────────────────────────────────────────────────
  function renderAll() {
    const t = cur();
    $(".dp-empty").hidden = S.targets.length > 0;
    $(".dp-detail").hidden = !t;
    renderList(); renderHead(); renderReady(); renderChanged(); renderPipe(); renderStep(); renderLog(); renderArts(); renderHist();
  }

  function renderList() {
    const el = $(".dp-targets");
    el.replaceChildren();
    for (const t of S.targets) {
      const j = t.last_job;
      const b = h("button", "dp-target" + (t.name === S.sel ? " on" : ""));
      b.type = "button";
      b.appendChild(h("span", "t-dot" + (j ? " s-" + j.state : "")));
      b.appendChild(h("span", "t-name", t.name));
      let sub = "never run";
      if (t.error) sub = "does not plan: " + t.error;
      else if (j && j.state === "queued") sub = "queued";
      else if (j && ACTIVE.includes(j.state)) sub = "building · " + (j.step_id || "starting");
      else if (j && j.state === "done") sub = (t.last_build && t.last_build.job === j.job ? "built " : "ran ") + ago(j.time);
      else if (j) sub = j.state + (j.step_id ? " at " + j.step_id : "") + " · " + ago(j.time);
      b.appendChild(h("span", "t-sub", sub));
      b.onclick = async () => {
        if (t.name === S.sel) return;
        if (mode === "edit" && (dirty() || fileDirty())) { toast.show("Save or discard your changes to " + E.name + " first"); return; }
        await select(t.name);
        if (mode === "edit") loadEdit(t.name);
      };
      el.appendChild(b);
    }
  }

  function renderHead() {
    const t = cur();
    if (!t) return;
    $(".dp-name").textContent = t.name;
    $(".dp-desc").textContent = t.desc || "";
    const busy = targetJobActive();
    const pEl = $(".dp-params");
    // rebuilt only when the target changes, so an open select is not torn down
    if (pEl.dataset.target !== t.name) {
      pEl.dataset.target = t.name;
      pEl.replaceChildren();
      for (const p of (t.params || [])) {
        const lab = h("label", "", p.label || p.name);
        const sel = h("select");
        for (const o of (p.options || [])) {
          const op = h("option", "", optLabel(o));
          op.value = optVal(o);
          sel.appendChild(op);
        }
        sel.value = S.params[p.name] ?? "";
        sel.onchange = () => { S.params[p.name] = sel.value; S.box = null; renderStep(); };
        lab.appendChild(sel);
        pEl.appendChild(lab);
      }
    }
    for (const sel of pEl.querySelectorAll("select")) sel.disabled = busy;
    const build = $(".dp-build"), cancel = $(".dp-cancel"), qn = $(".dp-queue-note");
    build.hidden = busy;
    cancel.hidden = !busy;
    const other = S.active && S.active.target !== t.name ? S.active : null;
    build.textContent = other ? "Queue build ▸" : "Build ▸";
    build.disabled = !!t.error || (S.pre != null && S.pre.ok === false);
    build.title = t.error ? t.error
      : (S.pre && S.pre.ok === false) ? "not ready — see the checks"
      : "run every step up to the publish gate";
    if (busy && t.last_job.state === "queued") qn.textContent = "queued — waiting for " + (other ? other.target : "the running build");
    else if (other) qn.textContent = other.target + " is building; a new run waits its turn";
    else qn.textContent = "";
  }

  function renderReady() {
    const line = $(".dp-ready-line"), list = $(".dp-checks");
    const p = S.pre;
    list.replaceChildren();
    if (!p) { line.className = "dp-ready-line"; line.textContent = "checking…"; list.hidden = true; return; }
    const checks = Array.isArray(p.checks) ? p.checks : [];
    const bad = checks.filter((c) => c.required && !c.ok);
    if (p.error) { line.className = "dp-ready-line bad"; line.textContent = "Not ready — " + p.error; }
    else if (p.ok) {
      line.className = "dp-ready-line ok";
      const nl = (p.libs || []).length, nf = (p.ffi_roots || []).length;
      line.textContent = "Ready · " + nl + (nl === 1 ? " library" : " libraries") + " · " + nf + (nf === 1 ? " FFI crate" : " FFI crates")
        + ((p.pulled_in || []).length ? " · pulled in: " + p.pulled_in.join(", ") : "");
    } else {
      line.className = "dp-ready-line bad";
      line.textContent = "Not ready — " + bad.length + " problem" + (bad.length === 1 ? "" : "s");
    }
    const shown = S.showChecks ? checks : bad;
    for (const c of shown) {
      const li = h("li", c.ok ? "" : (c.required ? "bad" : "opt"),
        (c.ok ? "✓ " : (c.required ? "✗ " : "– ")) + c.name + (c.detail ? " — " + c.detail : ""));
      list.appendChild(li);
    }
    list.hidden = shown.length === 0;
  }

  function renderChanged() {
    const el = $(".dp-changed"), t = cur();
    el.replaceChildren();
    if (!t || !Array.isArray(t.changed)) return;       // an engine without the change record
    if (!t.last_build) { el.textContent = "No full build recorded on this instance yet."; return; }
    if (!t.changed.length) { el.textContent = "No library versions changed since the last build (" + ago(t.last_build.time) + ")."; return; }
    el.appendChild(document.createTextNode("Changed since the last build (" + ago(t.last_build.time) + "): "));
    t.changed.forEach((c, i) => {
      if (i) el.appendChild(document.createTextNode(", "));
      el.appendChild(h("b", "", c.lib));
      el.appendChild(document.createTextNode(c.added ? " (new)" : " " + c.from + "→" + c.to));
    });
  }

  function renderPipe() {
    const el = $(".dp-pipe"), t = cur();
    el.replaceChildren();
    if (!t) return;
    let gate = false;
    for (const s of (t.steps || [])) {
      if (s.manual && !gate) { gate = true; el.appendChild(h("span", "dp-gate", "publish")); }
      const st = stepState(s.id);
      const state = st ? st.state : "pending";
      const chip = h("button", "dp-chip s-" + state + (S.step === s.id ? " on" : "") + (s.manual ? " manual" : ""));
      chip.type = "button";
      chip.title = state;
      chip.appendChild(h("span", "c-icon", ICON[state] || "○"));
      chip.appendChild(h("span", "c-label", s.label || s.id));
      const typ = t.typical ? t.typical[s.id] : null;
      let time = "";
      if (st && st.started && st.ended) time = dur(st.ended - st.started);
      else if (st && state === "running" && st.started) time = dur(now() - st.started) + (typ != null ? " / ~" + dur(typ) : "");
      else if (typ != null) time = "~" + dur(typ);
      if (time) chip.appendChild(h("span", "c-time", time));
      chip.onclick = () => {
        S.step = S.step === s.id ? null : s.id;
        S.box = null;
        renderPipe(); renderStep(); loadJob();
      };
      el.appendChild(chip);
    }
  }

  function renderStep() {
    const el = $(".dp-step"), t = cur();
    const s = t && (t.steps || []).find((x) => x.id === S.step);
    el.replaceChildren();
    el.hidden = !s;
    if (!s) return;
    const busy = targetJobActive();
    const line = h("div", "st-line");
    line.appendChild(h("span", "st-name", s.label || s.id));
    line.appendChild(h("span", "st-kind", s.kind + (s.manual ? " · manual: never part of Build" : "")));
    const btn = (label, title, fn, cls, always) => {
      const b = h("button", cls || "", label);
      b.type = "button"; b.title = title; b.disabled = busy && !always; b.onclick = fn;
      line.appendChild(b);
    };
    if (s.manual) btn("Run " + (s.label || s.id) + "…", "shows exactly what will run, then asks", () => openBox("confirm", s), "primary");
    else {
      btn("run from here", "this step, then on to the publish gate", () => start(s.id, ""));
      btn("run only this", "just this step", () => start(s.id, s.id));
      btn("run up to here", "from the first step through this one", () => start("", s.id));
    }
    btn("script", "what this step executes", () => openBox("script", s), "", true);
    el.appendChild(line);
    const bx = S.box;
    if (!bx || bx.step !== s.id) return;
    const box = h("div", "st-box" + (bx.kind === "confirm" ? " warn" : ""));
    if (bx.err) { box.appendChild(h("p", "", bx.err)); el.appendChild(box); return; }
    if (bx.kind === "confirm") box.appendChild(h("p", "", "This runs on this machine now and is not undone by cancelling. It will execute:"));
    box.appendChild(h("pre", "", bx.script));
    if (bx.env) { box.appendChild(h("p", "", "with")); box.appendChild(h("pre", "", bx.env)); }
    if (bx.kind === "confirm") {
      const acts = h("div", "st-acts");
      const go = h("button", "primary", "Run it");
      go.type = "button"; go.disabled = busy;
      go.onclick = () => start(s.id, s.id);
      const no = h("button", "", "cancel");
      no.type = "button";
      no.onclick = () => { S.box = null; renderStep(); };
      acts.appendChild(go); acts.appendChild(no);
      box.appendChild(acts);
    }
    el.appendChild(box);
  }

  function renderLog() {
    const el = $(".dp-log"), j = viewing(), t = cur();
    const s = t && (t.steps || []).find((x) => x.id === S.step);
    $(".dp-logtitle").textContent = "Log" + (S.job ? " — " + S.job : "") + (s ? " · " + (s.label || s.id) : "")
      + (j ? " · " + j.state : "");
    const keepTop = el.scrollTop;
    const atEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
    const errsOnly = $(".dp-errs").checked;
    const query = $(".dp-search").value.trim().toLowerCase();
    let lines = S.log ? S.log.replace(/\n$/, "").split("\n") : [];
    const total = lines.length;
    if (errsOnly) lines = lines.filter((l) => ERR.test(l) || l.startsWith("=== "));
    if (query) lines = lines.filter((l) => l.toLowerCase().includes(query));
    const frag = document.createDocumentFragment();
    if (S.logNote) frag.appendChild(h("div", "l-note", S.logNote));
    if (lines.length > MAX_LINES) {
      frag.appendChild(h("div", "l-note", "(" + (lines.length - MAX_LINES) + " earlier lines not shown)"));
      lines = lines.slice(-MAX_LINES);
    }
    let firstErr = null;
    for (const l of lines) {
      const isStep = l.startsWith("=== ");
      const isErr = !isStep && ERR.test(l);
      const d = h("div", isStep ? "l-step" : (isErr ? "l-err" : ""), l);
      if (isErr && !firstErr) firstErr = d;
      frag.appendChild(d);
    }
    if (!S.job) frag.appendChild(h("div", "l-note", "No run yet. Build starts one."));
    else if (!total && !S.logNote) frag.appendChild(h("div", "l-note", j && j.state === "queued" ? "(queued — nothing has run yet)" : "(no output yet)"));
    else if ((errsOnly || query) && !lines.length) frag.appendChild(h("div", "l-note", "(no matching lines)"));
    el.replaceChildren(frag);
    if (S.jumpTo && firstErr) { S.jumpTo = false; $(".dp-follow").checked = false; el.scrollTop = Math.max(0, firstErr.offsetTop - 48); }
    else if ($(".dp-follow").checked && (atEnd || (j && ACTIVE.includes(j.state)))) el.scrollTop = el.scrollHeight;
    else el.scrollTop = keepTop;
  }

  function renderArts() {
    const el = $(".dp-arts-list"), t = cur(), j = viewing();
    el.replaceChildren();
    const src = (j && Array.isArray(j.artifacts) && j.artifacts.length) ? j
      : (t && t.last_build && Array.isArray(t.last_build.artifacts) && t.last_build.artifacts.length ? t.last_build : null);
    if (!src) { el.appendChild(h("div", "dp-none", "None recorded for this run.")); return; }
    for (const a of src.artifacts) {
      const row = h("div", "dp-row");
      row.appendChild(h("span", "r-dim", a.kind));
      row.appendChild(h("span", "r-main", a.ref));
      if (a.kind === "file" && a.exists === false) row.appendChild(h("span", "r-bad", "missing"));
      row.appendChild(h("span", "r-dim", [bytes(a.size), ago(a.time)].filter(Boolean).join(" · ")));
      el.appendChild(row);
    }
    if (src !== j) el.appendChild(h("div", "dp-none", "from the last build, " + src.job));
  }

  function renderHist() {
    const el = $(".dp-hist-list");
    el.replaceChildren();
    if (!S.hist.length) { el.appendChild(h("div", "dp-none", "No runs yet.")); return; }
    for (const j of S.hist) {
      const row = h("button", "dp-row" + (j.job === S.job ? " on" : ""));
      row.type = "button";
      row.appendChild(h("span", "r-icon s-" + j.state, ICON[j.state] || "○"));
      const ran = (j.steps || []).filter((x) => x.selected);
      const range = ran.length ? (ran.length === 1 ? ran[0].id : ran[0].id + " → " + ran[ran.length - 1].id) : "";
      let what = range;
      if (j.state === "failed" || j.state === "stalled" || j.state === "cancelled") what = j.state + (j.step_id ? " at " + j.step_id : "") + (range ? " (" + range + ")" : "");
      else if (ACTIVE.includes(j.state)) what = j.state + (j.step_id ? " · " + j.step_id : "");
      row.appendChild(h("span", "r-main", what));
      const p = j.params && Object.values(j.params).join(" ");
      if (p) row.appendChild(h("span", "r-dim", p));
      row.appendChild(h("span", "r-dim", dur((ACTIVE.includes(j.state) ? now() : j.time) - j.started) + " · " + ago(j.started)));
      row.onclick = () => {
        S.job = j.job; S.jobData = j; S.step = null; S.box = null; S.log = ""; S.logNote = "";
        const t = cur();
        S.latest = !!(t && t.last_job && t.last_job.job === j.job);
        renderPipe(); renderStep(); renderHist();
        loadJob();
      };
      el.appendChild(row);
    }
  }

  // ── wiring ────────────────────────────────────────────────
  // ── target editor (Edit mode) ─────────────────────────────
  // Steps, Variables and JSON edit a working copy of the record (E.rec);
  // nothing is stored until Save (dev.deploy.save_target, which refuses a
  // record that does not plan and refuses while the target is building).
  // Files are different: each file operation is applied at once.
  const KINDS = [
    ["stage", "stage — wipe MASTER, copy the libraries, then overlay entries"],
    ["copy", "copy — overlay entries into MASTER"],
    ["rebuild", "rebuild — newbound rebuild in MASTER"],
    ["ffi", "ffi — FFI crate manifests, lockfiles, version check"],
    ["sh", "sh — shell script"],
  ];
  const dirty = () => !!E.rec && JSON.stringify(E.rec) !== E.orig;
  const fileDirty = () => !!(E.open && E.open.state === "text" && E.open.text !== E.open.orig);
  const stepsOf = () => (E.rec && Array.isArray(E.rec.steps)) ? E.rec.steps : [];
  const live = (el) => !!(el && el.isConnected);

  function textIn(value, on, ph) {
    const i = h("input");
    i.type = "text"; i.value = value ?? ""; i.spellcheck = false;
    if (ph) i.placeholder = ph;
    i.oninput = () => on(i.value);
    return i;
  }
  function checkIn(value, label, on) {
    const l = h("label", "ed-check");
    const i = h("input");
    i.type = "checkbox"; i.checked = !!value;
    i.onchange = () => on(i.checked);
    l.appendChild(i);
    l.appendChild(document.createTextNode(label));
    return l;
  }
  function field(label, el) {
    const l = h("label", "ed-field");
    l.appendChild(h("span", "ed-lab", label));
    l.appendChild(el);
    return l;
  }
  function btn(label, title, fn, cls) {
    const b = h("button", cls || "ed-btn", label);
    b.type = "button";
    if (title) b.title = title;
    b.onclick = fn;
    return b;
  }
  // a button that asks for a second click before doing something that cannot be undone
  function armBtn(label, armedLabel, fn) {
    const b = btn(label, "", () => {
      if (b.dataset.armed) { delete b.dataset.armed; fn(); return; }
      b.dataset.armed = "1"; b.textContent = armedLabel; b.classList.add("armed");
      setTimeout(() => {
        if (b.isConnected && b.dataset.armed) { delete b.dataset.armed; b.textContent = label; b.classList.remove("armed"); }
      }, 4000);
    }, "ed-btn danger");
    return b;
  }

  async function loadEdit(name) {
    E.name = name; E.rec = null; E.orig = ""; E.check = null; E.jsonErr = ""; E.loadErr = "";
    E.stepIdx = 0; E.list = null; E.open = null; E.fdrift = null; E.form = "";
    renderEdit();
    const r = await call("get_target", { name });
    if (E.name !== name) return;
    if (!r.ok || !r.d.target) { E.loadErr = r.msg || "could not load the target"; renderEdit(); return; }
    E.rec = r.d.target;
    E.orig = JSON.stringify(E.rec);
    renderEdit();
    scheduleCheck(0);
  }

  async function setMode(m) {
    mode = m === "edit" ? "edit" : "run";
    $(".dp-detail").classList.toggle("editing", mode === "edit");
    $(".dp-mode-run").classList.toggle("on", mode === "run");
    $(".dp-mode-edit").classList.toggle("on", mode === "edit");
    if (mode !== "edit") return;
    if (E.name !== S.sel || !E.rec) await loadEdit(S.sel);
    else renderEdit();
  }

  function touched() { updateEditBar(); scheduleCheck(600); }
  function scheduleCheck(ms) {
    clearTimeout(E.checkT);
    E.checkT = setTimeout(runCheck, ms);
  }
  async function runCheck() {
    if (!E.rec) return;
    const seq = ++E.checkSeq;
    let res;
    if (E.rec.name !== E.name) res = { ok: false, msg: "the name is changed with Rename on the Basics tab (here it must stay " + E.name + ")" };
    else {
      const r = await call("check_target", { target: E.rec });
      res = r.ok ? { ok: true, d: r.d } : { ok: false, msg: r.msg || "the record does not plan" };
    }
    if (seq !== E.checkSeq) return;
    E.check = res;
    updateEditBar();
    updateHints();
    updateBasics();
  }

  function updateEditBar() {
    const st = $(".ed-status"), save = $(".ed-save"), disc = $(".ed-discard");
    const busy = targetJobActive(), d = dirty();
    $(".dp-mode-edit").textContent = d ? "Edit •" : "Edit";
    let text = "", cls = "ed-status";
    if (!E.rec) { text = E.loadErr ? "✗ " + E.loadErr : "loading…"; if (E.loadErr) cls += " bad"; }
    else if (busy) { text = "This target is building — its definition cannot change until the run ends."; cls += " warn"; }
    else if (E.jsonErr) { text = "✗ " + E.jsonErr; cls += " bad"; }
    else if (!E.check) text = "checking…";
    else if (!E.check.ok) { text = "✗ " + E.check.msg; cls += " bad"; }
    else {
      const c = E.check.d, nl = (c.libs || []).length, ns = (c.steps || []).length, nm = (c.missing || []).length;
      text = "✓ plans · " + nl + (nl === 1 ? " library" : " libraries") + " · " + ns + (ns === 1 ? " step" : " steps")
        + (nm ? " · " + nm + (nm === 1 ? " overlay entry" : " overlay entries") + " missing" : "")
        + (d ? " · unsaved changes" : "");
      cls += nm ? " warn" : " ok";
    }
    st.className = cls;
    st.textContent = text;
    save.disabled = !(d && E.check && E.check.ok && !E.jsonErr && !busy && !E.saving);
    disc.disabled = !d || E.saving;
  }

  async function saveEdit() {
    if (!E.rec || E.saving) return;
    E.saving = true; updateEditBar();
    const r = await call("save_target", { target: E.rec });
    E.saving = false;
    if (!r.ok) { E.check = { ok: false, msg: r.msg || "save failed" }; updateEditBar(); return; }
    E.orig = JSON.stringify(E.rec);
    await refresh();
    // the run view follows the new record: its options, steps and checks
    const t = cur();
    S.params = {};
    for (const p of ((t && t.params) || [])) S.params[p.name] = p.default || optVal((p.options || [])[0]);
    $(".dp-params").dataset.target = "";
    S.box = null; S.pre = null;
    renderHead(); renderReady(); renderPipe(); renderStep();
    loadPre();
    updateEditBar();
  }
  function discardEdit() {
    if (!E.orig) return;
    E.rec = JSON.parse(E.orig);
    E.jsonErr = "";
    E.stepIdx = Math.min(E.stepIdx, Math.max(0, stepsOf().length - 1));
    renderEdit();
    scheduleCheck(0);
  }

  function renderEdit() {
    for (const b of host.querySelectorAll(".ed-tabs button")) b.classList.toggle("on", b.dataset.tab === E.tab);
    const body = $(".ed-body");
    body.replaceChildren();
    E.hintEl = null;
    updateEditBar();
    if (!E.rec) return;
    if (E.tab === "basics") renderBasics(body);
    else if (E.tab === "libs") renderLibs(body);
    else if (E.tab === "steps") renderSteps(body);
    else if (E.tab === "vars") renderVars(body);
    else if (E.tab === "files") renderFiles(body);
    else renderJson(body);
  }

  // ── editor: basics ──
  const NAME_RE = /^[A-Za-z0-9_-]{1,64}$/;
  function renderBasics(body) {
    const busy = targetJobActive();
    const box = h("div", "ed-box");
    const nm = textIn(E.rec.name, () => {});
    nm.disabled = true;
    nm.title = "use Rename below";
    box.appendChild(field("Name", nm));
    box.appendChild(field("Description", textIn(E.rec.desc, (v) => { E.rec.desc = v; touched(); })));
    box.appendChild(field("Features", textIn(E.rec.features,
      (v) => { if (v.trim()) E.rec.features = v.trim(); else delete E.rec.features; touched(); }, "serde_support,python_runtime")));
    box.appendChild(h("div", "ed-note", "Cargo features the host and every FFI crate are built with."));
    body.appendChild(box);

    const pb = h("div", "ed-box");
    pb.appendChild(h("div", "ed-h", "Where it builds"));
    pb.appendChild(field("Build folder", textIn(E.rec.build_dir,
      (v) => { if (v.trim()) E.rec.build_dir = v.trim(); else delete E.rec.build_dir; touched(); }, "default: inside this instance, out of git's sight")));
    E.buildEl = h("div");
    pb.appendChild(E.buildEl);
    pb.appendChild(field("Builder", textIn(E.rec.builder_dir,
      (v) => { if (v.trim()) E.rec.builder_dir = v.trim(); else delete E.rec.builder_dir; touched(); }, "default: this instance")));
    pb.appendChild(h("div", "ed-note", "The newbound checkout whose binary generates the Rust source in MASTER."));
    E.builderEl = h("div");
    pb.appendChild(E.builderEl);
    body.appendChild(pb);

    const ab = h("div", "ed-box");
    ab.appendChild(h("div", "ed-h", "This target"));
    const dupRow = h("div", "ed-fileform");
    const dupName = textIn("", () => {}, "name for a copy");
    dupRow.appendChild(dupName);
    dupRow.appendChild(btn("Duplicate", "a new target with this one's saved record, build files and overlay", async () => {
      const nn = dupName.value.trim();
      if (!NAME_RE.test(nn)) { toast.show("A target name is letters, digits, - and _"); return; }
      if (dirty() || fileDirty()) { toast.show("Save or discard your changes first: the copy is made from what is stored"); return; }
      const r = await call("duplicate_target", { name: E.name, new_name: nn });
      if (!r.ok) { toast.show(r.msg || "could not duplicate the target"); return; }
      await refresh();
      await select(nn);
      E.tab = "basics";
      await loadEdit(nn);
      if (r.d.build_dir_cleared) toast.show("The copy builds in the default folder; the original's build folder is not shared");
    }));
    ab.appendChild(dupRow);
    ab.appendChild(h("div", "ed-note", "The copy gets the saved record, build files and overlay, not the run history or the build folder."));
    const renRow = h("div", "ed-fileform");
    const renName = textIn("", () => {}, "new name for this target");
    renRow.appendChild(renName);
    const renBtn = btn("Rename", "rename this target in place", async () => {
      const nn = renName.value.trim();
      if (!NAME_RE.test(nn)) { toast.show("A target name is letters, digits, - and _"); return; }
      if (dirty() || fileDirty()) { toast.show("Save or discard your changes first"); return; }
      const r = await call("rename_target", { name: E.name, new_name: nn });
      if (!r.ok) { toast.show(r.msg || "could not rename the target"); return; }
      await refresh();
      await select(nn);
      E.tab = "basics";
      await loadEdit(nn);
      toast.show("Renamed to " + nn + (r.d.note ? " — " + r.d.note : ""));
    });
    renBtn.disabled = busy;
    renRow.appendChild(renBtn);
    ab.appendChild(renRow);
    ab.appendChild(h("div", "ed-note", "Its run history and build folder move with it."));
    const optJobs = checkIn(false, "also delete its run history (logs)", () => {});
    const optBuild = checkIn(false, "also delete its build folder", () => {});
    optJobs.classList.add("flush"); optBuild.classList.add("flush");
    ab.appendChild(optJobs); ab.appendChild(optBuild);
    const acts = h("div", "ed-actions");
    const del = armBtn("Delete target", "Click again: deletes the record, its build files and its overlay", async () => {
      const name = E.name;
      const r = await call("delete_target", { name, jobs: optJobs.querySelector("input").checked, build: optBuild.querySelector("input").checked });
      if (!r.ok) { toast.show(r.msg || "could not delete the target"); return; }
      E.name = null; E.rec = null; E.orig = "";
      await setMode("run");
      $(".dp-mode-edit").textContent = "Edit";
      S.sel = null; S.job = null; S.jobData = null;
      await refresh();
      renderAll();
      toast.show("Deleted " + name + (r.d.build_note ? " — " + r.d.build_note : ""));
    });
    del.disabled = busy;
    acts.appendChild(del);
    if (busy) acts.appendChild(h("span", "ed-note warn", "This target is building."));
    ab.appendChild(acts);
    body.appendChild(ab);
    updateBasics();
  }
  // what the last check says about the build folder and the builder
  function updateBasics() {
    const el = E.buildEl, bl = E.builderEl;
    if (!live(el)) return;
    el.replaceChildren();
    if (live(bl)) bl.replaceChildren();
    if (!E.check || !E.check.ok) return;
    const c = E.check.d, b = c.build || null;
    const path = (b && b.path) || (c.paths && c.paths.work) || "";
    if (path) el.appendChild(h("div", "ed-note", "Builds in " + path + (b && b.free ? " · " + b.free : "")));
    if (b && b.usable === false) el.appendChild(h("div", "ed-note bad", "That folder is not empty and is not this target's build folder; a run would refuse to use it."));
    if (b && b.git_ok === false) el.appendChild(h("div", "ed-note bad", "That folder is " + b.git + "."));
    if (live(bl) && c.builder_bin === false) bl.appendChild(h("div", "ed-note bad",
      "No binary at " + ((c.paths && c.paths.builder) || "the builder") + "/target/release/newbound."));
  }

  // ── editor: libraries ──
  async function loadLibs() {
    const r = await call("list_libs", {});
    E.libs = r.ok && Array.isArray(r.d.libs) ? r.d.libs : [];
    E.libsErr = r.ok ? "" : (r.msg || "could not list the libraries");
    if (r.ok && Array.isArray(r.d.core)) E.coreLibs = r.d.core;
    if (E.tab === "libs" && mode === "edit") renderEdit();
  }
  // what the record's choice comes to: every library in the image, who pulled
  // each one in, and the FFI crates among them (as the engine works it out)
  function libPlan() {
    const by = {};
    for (const l of (E.libs || [])) by[l.id] = l;
    const asked = Array.isArray(E.rec.libs) ? E.rec.libs : [];
    const core = E.rec.include_core !== false;
    const seen = new Set(), why = {}, queue = [];
    if (core) for (const c of E.coreLibs) queue.push([c, ""]);
    for (const a of asked) queue.push([a, ""]);
    while (queue.length) {
      const [id, from] = queue.shift();
      if (from && !why[id]) why[id] = from;
      if (seen.has(id)) continue;
      seen.add(id);
      for (const u of ((by[id] && by[id].uses) || [])) queue.push([u, id]);
    }
    const roots = [];
    for (const id of [...seen].sort()) {
      const l = by[id];
      if (l && l.ffi && l.root && l.root !== "." && !roots.includes(l.root)) roots.push(l.root);
    }
    return { by, asked, core, seen, why, roots };
  }
  function renderLibs(body) {
    if (!E.libs) { body.appendChild(h("div", "ed-note", "loading…")); loadLibs(); return; }
    if (E.libsErr) {
      body.appendChild(h("div", "ed-note bad", E.libsErr));
      body.appendChild(btn("retry", "", () => { E.libs = null; E.libsErr = ""; renderEdit(); }));
      return;
    }
    const top = h("div", "ed-box");
    const core = checkIn(E.rec.include_core !== false, "Include the core libraries (" + E.coreLibs.join(", ") + ")",
      (v) => { E.rec.include_core = v; drawLibList(); updateLibSum(); touched(); });
    core.classList.add("flush");
    top.appendChild(core);
    E.libSumEl = h("div");
    top.appendChild(E.libSumEl);
    body.appendChild(top);
    E.libFilter = textIn("", () => drawLibList(), "filter libraries");
    E.libFilter.className = "ed-libfilter";
    body.appendChild(E.libFilter);
    E.libListEl = h("div", "ed-liblist");
    body.appendChild(E.libListEl);
    drawLibList(); updateLibSum();
  }
  function updateLibSum() {
    const el = E.libSumEl;
    if (!live(el) || !E.libs || !E.rec) return;
    el.replaceChildren();
    const p = libPlan(), n = p.seen.size;
    const pulled = [...p.seen].filter((id) => !p.asked.includes(id) && !(p.core && E.coreLibs.includes(id))).sort();
    el.appendChild(h("div", "ed-note", n + (n === 1 ? " library" : " libraries") + " in the image"
      + (pulled.length ? " · pulled in: " + pulled.join(", ") : "")));
    el.appendChild(h("div", "ed-note", p.roots.length ? "FFI crates: " + p.roots.join(", ") : "No FFI crates."));
    const unknown = p.asked.filter((id) => !p.by[id]);
    if (unknown.length) el.appendChild(h("div", "ed-note bad", "Not on this instance: " + unknown.join(", ")));
  }
  function drawLibList() {
    const el = E.libListEl;
    if (!live(el)) return;
    el.replaceChildren();
    const p = libPlan(), f = (E.libFilter ? E.libFilter.value : "").trim().toLowerCase();
    for (const l of E.libs) {
      if (f && !(l.id.toLowerCase().includes(f) || String(l.desc || "").toLowerCase().includes(f))) continue;
      const isCore = p.core && E.coreLibs.includes(l.id), asked = p.asked.includes(l.id), inImg = p.seen.has(l.id);
      const row = h("label", "ed-lib" + (inImg ? " in" : ""));
      const cb = h("input");
      cb.type = "checkbox";
      cb.checked = inImg;
      // core and pulled-in libraries are in whatever is ticked; only a chosen one can be unticked
      cb.disabled = inImg && !asked;
      cb.onchange = () => {
        const list = Array.isArray(E.rec.libs) ? E.rec.libs : (E.rec.libs = []);
        const i = list.indexOf(l.id);
        if (cb.checked && i < 0) list.push(l.id);
        if (!cb.checked && i >= 0) list.splice(i, 1);
        drawLibList(); updateLibSum(); touched();
      };
      row.appendChild(cb);
      row.appendChild(h("span", "n", l.id));
      const tags = [];
      if (isCore) tags.push("core");
      else if (inImg && !asked) tags.push("needed by " + (p.why[l.id] || "another library"));
      if (l.ffi && l.root !== ".") tags.push("FFI crate" + (l.root !== l.id ? " " + l.root : ""));
      row.appendChild(h("span", "t", tags.join(" · ")));
      row.appendChild(h("span", "d", l.desc || ""));
      el.appendChild(row);
    }
    if (!el.children.length) el.appendChild(h("div", "ed-note", "No library matches."));
  }

  // ── editor: steps ──
  function renderSteps(body) {
    const wrap = h("div", "ed-steps");
    E.listEl = h("div", "ed-steplist");
    E.formEl = h("div", "ed-stepform");
    wrap.appendChild(E.listEl); wrap.appendChild(E.formEl);
    body.appendChild(wrap);
    drawStepList(); drawStepForm();
  }
  function drawStepList() {
    const el = E.listEl, steps = stepsOf();
    if (!live(el)) return;
    el.replaceChildren();
    let gate = false;
    steps.forEach((s, i) => {
      if (s.manual && !gate) { gate = true; el.appendChild(h("div", "ed-gate", "publish — manual steps")); }
      const row = h("div", "ed-steprow" + (i === E.stepIdx ? " on" : ""));
      // drag a row onto another to move it there (the arrows do the same by keyboard)
      row.draggable = true;
      row.ondragstart = (ev) => {
        E.dragIdx = i;
        row.classList.add("dragging");
        if (ev.dataTransfer) { ev.dataTransfer.effectAllowed = "move"; try { ev.dataTransfer.setData("text/plain", String(i)); } catch (e2) {} }
      };
      row.ondragend = () => {
        E.dragIdx = null;
        for (const r2 of el.querySelectorAll(".ed-steprow")) r2.classList.remove("dragging", "drop-above", "drop-below");
      };
      row.ondragover = (ev) => {
        if (E.dragIdx == null || E.dragIdx === i) return;
        ev.preventDefault();
        row.classList.toggle("drop-above", E.dragIdx > i);
        row.classList.toggle("drop-below", E.dragIdx < i);
      };
      row.ondragleave = () => row.classList.remove("drop-above", "drop-below");
      row.ondrop = (ev) => {
        ev.preventDefault();
        const from = E.dragIdx;
        E.dragIdx = null;
        if (from != null && from !== i) moveStepTo(from, i);
      };
      row.appendChild(h("span", "grip", "⋮⋮"));
      const main = h("button", "ed-stepmain");
      main.type = "button";
      main.appendChild(h("span", "n", String(i + 1)));
      main.appendChild(h("span", "l", s.label || s.id || "(unnamed)"));
      main.appendChild(h("span", "k", s.kind || ""));
      main.onclick = () => { E.stepIdx = i; drawStepList(); drawStepForm(); };
      row.appendChild(main);
      const up = btn("▲", "move earlier", () => moveStep(i, -1), "ed-x mv"); up.disabled = i === 0;
      const dn = btn("▼", "move later", () => moveStep(i, 1), "ed-x mv"); dn.disabled = i === steps.length - 1;
      row.appendChild(up); row.appendChild(dn);
      el.appendChild(row);
    });
    el.appendChild(btn("+ add step", "a new shell step at the end", addStep));
  }
  // take the step at `from` out and put it where the step at `to` is
  function moveStepTo(from, to) {
    const steps = stepsOf();
    if (from === to || from < 0 || to < 0 || from >= steps.length || to >= steps.length) return;
    const sel = steps[E.stepIdx];
    const [x] = steps.splice(from, 1);
    steps.splice(to, 0, x);
    E.stepIdx = Math.max(0, steps.indexOf(sel));
    drawStepList(); drawStepForm(); touched();
  }
  function moveStep(i, d) {
    const steps = stepsOf(), j = i + d;
    if (j < 0 || j >= steps.length) return;
    const x = steps[i]; steps[i] = steps[j]; steps[j] = x;
    E.stepIdx = j;
    drawStepList(); drawStepForm(); touched();
  }
  function addStep() {
    if (!Array.isArray(E.rec.steps)) E.rec.steps = [];
    const steps = E.rec.steps, ids = new Set(steps.map((s) => s.id));
    let n = steps.length + 1;
    while (ids.has("step-" + n)) n++;
    steps.push({ id: "step-" + n, label: "New step", kind: "sh", cwd: "$WORK", script: "echo \"hello from $TARGET\"\n" });
    E.stepIdx = steps.length - 1;
    drawStepList(); drawStepForm(); touched();
  }
  // a step keeps only the settings its kind reads
  function setKind(i, kind) {
    const s = E.rec.steps[i], n = { id: s.id, label: s.label, kind };
    if (s.manual) n.manual = true;
    if (kind === "stage" || kind === "copy") n.copies = Array.isArray(s.copies) ? s.copies : [];
    if (kind === "sh") { n.cwd = s.cwd || "$WORK"; n.script = s.script || ""; }
    E.rec.steps[i] = n;
  }
  function drawCopies(box, s) {
    box.replaceChildren();
    const copies = Array.isArray(s.copies) ? s.copies : [];
    const head = h("div", "ed-copyrow head");
    for (const t of ["from (in the overlay)", "to (in MASTER)", "optional", "only if MASTER has", ""]) head.appendChild(h("span", "", t));
    box.appendChild(head);
    copies.forEach((c, i) => {
      const row = h("div", "ed-copyrow");
      row.appendChild(textIn(c.from, (v) => { c.from = v.trim(); touched(); }, "RUN"));
      row.appendChild(textIn(c.to, (v) => { c.to = v.trim(); touched(); }, "runtime"));
      const opt = h("input");
      opt.type = "checkbox"; opt.checked = !!c.optional;
      opt.title = "skip quietly when the overlay has no such entry";
      opt.onchange = () => { if (opt.checked) c.optional = true; else delete c.optional; touched(); };
      row.appendChild(opt);
      row.appendChild(textIn(c.if_exists, (v) => { if (v.trim()) c.if_exists = v.trim(); else delete c.if_exists; touched(); }, ""));
      row.appendChild(btn("✕", "remove this copy", () => { copies.splice(i, 1); s.copies = copies; drawCopies(box, s); touched(); }, "ed-x"));
      box.appendChild(row);
    });
    box.appendChild(btn("+ add copy", "", () => { copies.push({ from: "", to: "" }); s.copies = copies; drawCopies(box, s); touched(); }));
  }
  function drawStepForm() {
    const el = E.formEl, steps = stepsOf(), i = E.stepIdx, s = steps[i];
    if (!live(el)) return;
    el.replaceChildren();
    E.hintEl = null;
    if (!s) { el.appendChild(h("div", "ed-note", "No steps yet. Add one on the left.")); return; }
    const box = h("div", "ed-box");
    box.appendChild(field("Label", textIn(s.label, (v) => { s.label = v; drawStepList(); touched(); })));
    box.appendChild(field("Id", textIn(s.id, (v) => { s.id = v.trim(); drawStepList(); touched(); }, "letters, digits, - and _")));
    const kind = h("select");
    for (const [v, l] of KINDS) { const o = h("option", "", l); o.value = v; kind.appendChild(o); }
    kind.value = s.kind || "sh";
    kind.onchange = () => { setKind(i, kind.value); drawStepList(); drawStepForm(); touched(); };
    box.appendChild(field("Kind", kind));
    box.appendChild(checkIn(s.manual, "Manual — behind the publish gate, never part of Build",
      (v) => { if (v) s.manual = true; else delete s.manual; drawStepList(); touched(); }));
    el.appendChild(box);

    const kb = h("div", "ed-box");
    if (s.kind === "stage" || s.kind === "copy") {
      kb.appendChild(h("div", "ed-note", s.kind === "stage"
        ? "Wipes MASTER, copies the target's libraries into it, then copies these overlay entries."
        : "Copies these overlay entries into MASTER."));
      const cb = h("div");
      kb.appendChild(cb);
      drawCopies(cb, s);
    } else if (s.kind === "rebuild") {
      kb.appendChild(h("div", "ed-note", "Runs newbound rebuild in MASTER, which generates the Rust source for the staged libraries."));
      const c = checkIn(s.build_builder, "Build the builder first (cargo build in builder_dir; needs builder_dir set to another checkout)",
        (v) => { if (v) s.build_builder = true; else delete s.build_builder; touched(); });
      c.style.marginLeft = "0";
      kb.appendChild(c);
    } else if (s.kind === "ffi") {
      kb.appendChild(h("div", "ed-note", "For every FFI crate: applies an overlay manifest if there is one, adds the feature lines the host expects, generates its lockfile, then checks its flowlang/ndata versions against the host's."));
      kb.appendChild(field("Manifests", textIn(s.manifests, (v) => { if (v.trim()) s.manifests = v.trim(); else delete s.manifests; touched(); }, "CARGO (folder in the overlay)")));
      kb.appendChild(field("Lockfile", textIn(s.lockfile, (v) => { if (v.trim()) s.lockfile = v; else delete s.lockfile; touched(); }, "nix-shell -p cargo --run 'cargo generate-lockfile'")));
    } else if (s.kind === "sh") {
      const cwd = textIn(s.cwd, (v) => { if (v.trim()) s.cwd = v.trim(); else delete s.cwd; touched(); }, "$WORK");
      const dl = h("datalist");
      dl.id = me.UUID + "-cwd";
      for (const v of ["$WORK", "$MASTER", "$OVERLAY", "$FILES"]) { const o = h("option"); o.value = v; dl.appendChild(o); }
      cwd.setAttribute("list", dl.id);
      kb.appendChild(field("Run in", cwd));
      kb.appendChild(dl);
      const ta = h("textarea");
      ta.rows = 14; ta.spellcheck = false; ta.value = s.script ?? "";
      ta.oninput = () => { s.script = ta.value; touched(); };
      kb.appendChild(ta);
      kb.appendChild(h("div", "ed-note", "Runs with bash, stopping at the first failing command. Call artifact file <path> or artifact docker <image> to record what the step produced."));
    } else {
      kb.appendChild(h("div", "ed-note bad", "Unknown kind: " + (s.kind || "(none)") + ". Pick one above."));
    }
    E.hintEl = h("div");
    kb.appendChild(E.hintEl);
    el.appendChild(kb);

    const acts = h("div", "ed-actions");
    acts.appendChild(armBtn("Delete step", "Click again to delete this step", () => {
      steps.splice(i, 1);
      E.stepIdx = Math.max(0, Math.min(i, steps.length - 1));
      drawStepList(); drawStepForm(); touched();
    }));
    el.appendChild(acts);
    updateHints();
  }
  // what the last check says about the selected step
  function updateHints() {
    const el = E.hintEl;
    if (!live(el)) return;
    const s = stepsOf()[E.stepIdx];
    const old = el.querySelector("details");
    const wasOpen = !!(old && old.open);
    el.replaceChildren();
    if (!s || !E.check || !E.check.ok) return;
    const c = E.check.d;
    if (s.kind === "sh") {
      const names = String(c.env || "").split("\n").map((l) => (/^export ([A-Z0-9_]+)=/.exec(l) || [])[1]).filter(Boolean);
      if (names.length) el.appendChild(h("div", "ed-note", "Available: " + names.map((n) => "$" + n).join(" ")));
    }
    const miss = (c.missing || []).filter((m) => m.step === s.id).map((m) => m.from);
    if (miss.length) el.appendChild(h("div", "ed-note bad", "Not in this target's overlay: " + miss.join(", ")));
    const ps = (c.steps || []).find((x) => x.id === s.id);
    if (ps && s.kind !== "sh") {
      const d = h("details");
      d.open = wasOpen;
      d.appendChild(h("summary", "", "What this step runs"));
      d.appendChild(h("pre", "ed-pre", ps.script || ""));
      el.appendChild(d);
    }
  }

  // ── editor: variables ──
  function renderVars(body) {
    const envBox = h("div", "ed-box"), parBox = h("div", "ed-box");
    body.appendChild(envBox); body.appendChild(parBox);
    const rows = Object.entries((E.rec.env && typeof E.rec.env === "object") ? E.rec.env : {}).map(([k, v]) => [k, String(v ?? "")]);
    const commitEnv = () => {
      const o = {};
      for (const [k, v] of rows) if (k) o[k] = v;
      E.rec.env = o;
      touched();
    };
    function drawEnv() {
      envBox.replaceChildren();
      envBox.appendChild(h("div", "ed-h", "Fixed values"));
      envBox.appendChild(h("div", "ed-note", "Exported to every step. Names are UPPER_SNAKE_CASE; the runner's own (TARGET, MASTER, WORK, OVERLAY, FILES…) cannot be redefined."));
      rows.forEach((r, i) => {
        const row = h("div", "ed-kv");
        row.appendChild(textIn(r[0], (v) => { r[0] = v.trim(); commitEnv(); }, "NAME"));
        row.appendChild(textIn(r[1], (v) => { r[1] = v; commitEnv(); }, "value"));
        row.appendChild(btn("✕", "remove", () => { rows.splice(i, 1); commitEnv(); drawEnv(); }, "ed-x"));
        envBox.appendChild(row);
      });
      envBox.appendChild(btn("+ add value", "", () => { rows.push(["", ""]); drawEnv(); }));
    }
    function drawParams() {
      parBox.replaceChildren();
      parBox.appendChild(h("div", "ed-h", "Run options"));
      parBox.appendChild(h("div", "ed-note", "Choices shown next to Build. The chosen value is exported to every step under the option's name."));
      const params = Array.isArray(E.rec.params) ? E.rec.params : [];
      params.forEach((p, i) => {
        const card = h("div", "ed-box");
        const opts = () => Array.isArray(p.options) ? p.options : (p.options = []);
        const head = h("div", "ed-param-head");
        const lab = (t, el2) => { const l = h("label"); l.appendChild(h("span", "ed-lab", t)); l.appendChild(el2); return l; };
        head.appendChild(lab("Name", textIn(p.name, (v) => { p.name = v.trim(); touched(); }, "BOARD")));
        head.appendChild(lab("Label", textIn(p.label, (v) => { p.label = v; touched(); }, "Board")));
        const def = h("select");
        const fillDef = () => {
          def.replaceChildren();
          for (const o of (Array.isArray(p.options) ? p.options : [])) { const op = h("option", "", optLabel(o) || optVal(o)); op.value = optVal(o); def.appendChild(op); }
          def.value = p.default ?? "";
        };
        def.onchange = () => { p.default = def.value; touched(); };
        head.appendChild(lab("Default", def));
        head.appendChild(armBtn("Remove", "Click again", () => { params.splice(i, 1); E.rec.params = params; drawParams(); touched(); }));
        card.appendChild(head);
        const ob = h("div");
        card.appendChild(ob);
        const setOpt = (k, key, v) => {
          const list = opts();
          let o = list[k];
          if (!o || typeof o !== "object") o = list[k] = { value: optVal(o), label: optLabel(o) };
          o[key] = v;
          fillDef(); touched();
        };
        const drawOpts = () => {
          ob.replaceChildren();
          (Array.isArray(p.options) ? p.options : []).forEach((o, k) => {
            const row = h("div", "ed-kv");
            row.appendChild(textIn(optVal(o), (v) => setOpt(k, "value", v), "value"));
            row.appendChild(textIn(optLabel(o), (v) => setOpt(k, "label", v), "label shown"));
            row.appendChild(btn("✕", "remove this choice", () => { opts().splice(k, 1); drawOpts(); fillDef(); touched(); }, "ed-x"));
            ob.appendChild(row);
          });
          ob.appendChild(btn("+ add choice", "", () => { opts().push({ value: "", label: "" }); drawOpts(); fillDef(); touched(); }));
        };
        drawOpts(); fillDef();
        parBox.appendChild(card);
      });
      parBox.appendChild(btn("+ add run option", "", () => {
        params.push({ name: "OPTION", label: "Option", options: [{ value: "a", label: "A" }], default: "a" });
        E.rec.params = params;
        drawParams(); touched();
      }));
    }
    drawEnv(); drawParams();
  }

  // ── editor: files (each operation applies at once) ──
  function renderFiles(body) {
    const bar = h("div", "ed-filebar");
    const area = (a, label) => {
      const b = btn(label, "", () => {
        if (E.area === a) return;
        if (fileDirty()) { toast.show("Save or revert the open file first"); return; }
        E.area = a; E.open = null; E.list = null; E.form = "";
        renderEdit();
      });
      b.classList.toggle("on", E.area === a);
      return b;
    };
    bar.appendChild(area("files", "Build files"));
    bar.appendChild(area("overlay", "Overlay"));
    bar.appendChild(btn("+ new file", "", () => { E.form = E.form === "new" ? "" : "new"; drawFileForm(); }));
    bar.appendChild(btn("import from path…", "copy a file or folder from this machine into the target", () => { E.form = E.form === "import" ? "" : "import"; drawFileForm(); }));
    bar.appendChild(btn("history", "previous versions of this target's files and record", () => { E.form = E.form === "history" ? "" : "history"; drawFileForm(); }));
    body.appendChild(bar);
    body.appendChild(h("div", "ed-note", (E.area === "files"
      ? "Mirrored into the build folder before every run."
      : "What stage and copy steps copy into MASTER.") + " Changes on this tab apply at once, not on Save."));
    E.fformEl = h("div"); body.appendChild(E.fformEl);
    E.fdriftEl = h("div"); body.appendChild(E.fdriftEl);
    const wrap = h("div", "ed-files");
    E.flistEl = h("div", "ed-filelist");
    E.fviewEl = h("div", "ed-viewer");
    wrap.appendChild(E.flistEl); wrap.appendChild(E.fviewEl);
    body.appendChild(wrap);
    drawFileForm(); drawFileDrift(); drawFileList(); drawViewer();
    if (!E.list) loadFiles();
  }
  async function loadFiles() {
    const name = E.name, a = E.area;
    const [r, d] = await Promise.all([call("list_files", { target: name, into: a }), call("drift", { target: name })]);
    if (E.name !== name || E.area !== a) return;
    E.list = r.ok && Array.isArray(r.d.files) ? r.d.files : [];
    E.listErr = r.ok ? "" : (r.msg || "could not list the files");
    E.fdrift = d.ok ? d.d : null;
    drawFileDrift(); drawFileList();
  }
  function fileMarks() {
    const m = {};
    const ents = (E.fdrift && Array.isArray(E.fdrift.entries)) ? E.fdrift.entries : [];
    const full = (e, rel) => rel === "." ? e.to : (e.to ? e.to + "/" + rel : rel);
    for (const e of ents) {
      if (e.into !== E.area) continue;
      for (const rel of (e.local_changed || [])) m[full(e, rel)] = "edited here";
      for (const rel of (e.source_changed || [])) m[full(e, rel)] = "source changed";
    }
    return m;
  }
  function drawFileList() {
    const el = E.flistEl;
    if (!live(el)) return;
    el.replaceChildren();
    if (!E.list) { el.appendChild(h("div", "ed-note", "loading…")); return; }
    if (E.listErr) { el.appendChild(h("div", "ed-note bad", E.listErr)); return; }
    if (!E.list.length) { el.appendChild(h("div", "ed-note", "Nothing here yet.")); return; }
    const marks = fileMarks();
    for (const f of E.list) {
      const b = h("button", "ed-file" + (E.open && E.open.path === f.path ? " on" : ""));
      b.type = "button";
      const cut = f.path.lastIndexOf("/");
      const p = h("span", "p");
      if (cut >= 0) p.appendChild(h("i", "", f.path.slice(0, cut + 1)));
      p.appendChild(document.createTextNode(f.path.slice(cut + 1)));
      b.appendChild(p);
      if (marks[f.path]) b.appendChild(h("span", "m", marks[f.path]));
      b.appendChild(h("span", "s", bytes(f.size) || "0 B"));
      b.onclick = () => openFile(f.path);
      el.appendChild(b);
    }
  }
  async function openFile(path) {
    if (E.open && E.open.path === path) return;
    if (fileDirty()) { toast.show("Save or revert the open file first"); return; }
    const name = E.name, a = E.area;
    const r = await call("read_file", { target: name, into: a, path });
    if (E.name !== name || E.area !== a) return;
    if (!r.ok) { toast.show(r.msg || "could not read the file"); return; }
    const state = r.d.binary ? "binary" : (r.d.too_large ? "large" : "text");
    E.open = { path, state, size: r.d.size || 0, text: r.d.text || "", orig: r.d.text || "" };
    drawFileList(); drawViewer();
  }
  function drawViewer() {
    const el = E.fviewEl;
    if (!live(el)) return;
    el.replaceChildren();
    const o = E.open;
    if (!o) { el.appendChild(h("div", "ed-note", "Select a file to view or edit it.")); return; }
    const busy = targetJobActive();
    const head = h("div", "ed-viewer-head");
    head.appendChild(h("span", "p", E.area + "/" + o.path));
    head.appendChild(h("span", "ed-lab", bytes(o.size) || "empty"));
    el.appendChild(head);
    let save = null, revert = null;
    const sync = () => { if (save) { save.disabled = busy || !fileDirty(); revert.disabled = !fileDirty(); } };
    if (o.state === "text") {
      const ta = h("textarea");
      ta.rows = 22; ta.spellcheck = false; ta.value = o.text;
      ta.oninput = () => { o.text = ta.value; sync(); };
      el.appendChild(ta);
    } else {
      el.appendChild(h("div", "ed-note", (o.state === "binary" ? "Not a text file." : "Larger than 1 MB, too large to edit here.")
        + " It can be replaced by importing over it, or deleted."));
    }
    const acts = h("div", "ed-actions");
    if (o.state === "text") {
      save = btn("Save file", "write this file now", saveFile, "primary");
      revert = btn("Revert", "back to what is stored", () => { o.text = o.orig; drawViewer(); });
      acts.appendChild(save); acts.appendChild(revert);
    }
    if (sourceOf(o.path)) acts.appendChild(btn("Compare with source", "what re-importing this file would change", () => showDiff(o.path)));
    const del = armBtn("Delete", "Click again to delete this file", deleteFile);
    del.disabled = busy;
    acts.appendChild(del);
    if (busy) acts.appendChild(h("span", "ed-note warn", "This target is building; files cannot change until the run ends."));
    el.appendChild(acts);
    E.diffEl = h("div");
    el.appendChild(E.diffEl);
    sync();
  }
  // is this file covered by a recorded import (so it has a source to compare with)?
  function sourceOf(path) {
    const ents = (E.fdrift && Array.isArray(E.fdrift.entries)) ? E.fdrift.entries : [];
    return ents.some((e) => e.into === E.area && (e.kind === "file" ? e.to === path : (!e.to || path.startsWith(e.to + "/"))));
  }
  async function showDiff(path) {
    const el = E.diffEl;
    if (!live(el)) return;
    el.replaceChildren(h("div", "ed-note", "comparing…"));
    const r = await call("diff_file", { target: E.name, into: E.area, path });
    if (!live(el) || !E.open || E.open.path !== path) return;
    el.replaceChildren();
    if (!r.ok) { el.appendChild(h("div", "ed-note bad", r.msg || "could not compare")); return; }
    const d = r.d;
    if (!d.tracked) { el.appendChild(h("div", "ed-note", "This file was not imported from anywhere.")); return; }
    if (d.source_missing) { el.appendChild(h("div", "ed-note bad", "Its source is gone: " + d.from)); return; }
    const unsaved = fileDirty() ? " Unsaved edits in the box above are not counted." : "";
    if (d.same) { el.appendChild(h("div", "ed-note", "Identical to its source, " + d.from + "." + unsaved)); return; }
    el.appendChild(h("div", "ed-note", "What re-importing from " + d.from + " would change (− this target, + the source)." + unsaved));
    const pre = h("div", "ed-diff");
    for (const line of String(d.diff || "").replace(/\n$/, "").split("\n")) {
      const cls = line.startsWith("@@") ? "h"
        : (line.startsWith("+") && !line.startsWith("+++")) ? "a"
        : (line.startsWith("-") && !line.startsWith("---")) ? "r" : "";
      pre.appendChild(h("div", cls, line));
    }
    el.appendChild(pre);
    if (d.truncated) el.appendChild(h("div", "ed-note", "(the diff is longer than 256 KB; the rest is not shown)"));
  }
  // the kept previous versions: files, folders and the record
  async function drawHistory(el, busy) {
    el.replaceChildren(h("div", "ed-note", "loading…"));
    const name = E.name;
    const r = await call("list_history", { target: name });
    if (!live(el) || E.name !== name || E.form !== "history") return;
    el.replaceChildren();
    if (!r.ok) { el.appendChild(h("div", "ed-note bad", r.msg || "could not read the history")); return; }
    const ents = Array.isArray(r.d.entries) ? r.d.entries : [];
    if (!ents.length) {
      el.appendChild(h("div", "ed-note", "Nothing yet. The previous version is kept whenever a file is edited, deleted or imported over, and whenever the record is saved (the newest " + (r.d.keep || 40) + ")."));
      return;
    }
    const OPS = { edit: "before an edit", delete: "deleted", import: "before an import", save: "before a save", restore: "before a restore" };
    for (const e of ents) {
      const line = h("div", "ed-driftline hist");
      const what = e.into === "record" ? "the target record"
        : e.into + "/" + (e.path || "") + (e.kind === "dir" ? " (" + e.files + (e.files === 1 ? " file)" : " files)") : "");
      line.appendChild(h("span", "", ago(e.time) + " · " + what + " · " + (OPS[e.op] || e.op)));
      const b = armBtn("restore", "Click again to put this version back", async () => {
        if (fileDirty() || (e.into === "record" && dirty())) { toast.show("Save or discard your changes first"); return; }
        const rr = await call("restore_history", { target: E.name, id: e.id });
        if (!rr.ok) { toast.show(rr.msg || "could not restore"); return; }
        E.open = null;
        if (e.into === "record") {
          await refresh();
          $(".dp-params").dataset.target = "";
          renderHead(); renderPipe();
          await loadEdit(E.name);
          E.form = "history";
          if (E.tab === "files") renderEdit();
          return;
        }
        drawViewer();
        await loadFiles();
        drawHistory(el, targetJobActive());
        scheduleCheck(0);
      });
      b.disabled = busy;
      line.appendChild(b);
      el.appendChild(line);
    }
  }
  async function saveFile() {
    const o = E.open;
    if (!o) return;
    const r = await call("write_file", { target: E.name, into: E.area, path: o.path, content: o.text });
    if (!r.ok) { toast.show(r.msg || "could not save the file"); return; }
    o.orig = o.text;
    if (r.d.bytes != null) o.size = r.d.bytes;
    drawViewer();
    await loadFiles();
    scheduleCheck(0);
  }
  async function deleteFile() {
    const o = E.open;
    if (!o) return;
    const r = await call("delete_file", { target: E.name, into: E.area, path: o.path });
    if (!r.ok) { toast.show(r.msg || "could not delete the file"); return; }
    E.open = null;
    drawViewer();
    await loadFiles();
    scheduleCheck(0);
  }
  function drawFileForm() {
    const el = E.fformEl;
    if (!live(el)) return;
    el.replaceChildren();
    const busy = targetJobActive();
    if (E.form === "history") { drawHistory(el, busy); return; }
    if (E.form === "new") {
      const f = h("div", "ed-fileform");
      const p = textIn("", () => {}, "path inside " + E.area + "/, e.g. notes/readme.txt");
      const go = btn("create", "", async () => {
        const path = p.value.trim().replace(/^\/+/, "");
        if (!path) return;
        if ((E.list || []).some((x) => x.path === path)) { toast.show(path + " already exists"); return; }
        if (fileDirty()) { toast.show("Save or revert the open file first"); return; }
        const r = await call("write_file", { target: E.name, into: E.area, path, content: "" });
        if (!r.ok) { toast.show(r.msg || "could not create the file"); return; }
        E.form = "";
        drawFileForm();
        await loadFiles();
        openFile(path);
      });
      go.disabled = busy;
      f.appendChild(p); f.appendChild(go);
      el.appendChild(f);
    } else if (E.form === "import") {
      const f = h("div", "ed-fileform");
      const from = textIn("", () => {}, "from: an absolute path on this machine (only read)");
      const to = textIn("", () => {}, "to: path inside " + E.area + "/ (empty = a folder's contents into the root)");
      const note = h("div", "ed-note");
      const go = btn("import", "", async () => {
        if (!from.value.trim()) return;
        go.disabled = true;
        const r = await call("import_path", { target: E.name, into: E.area, from: from.value.trim(), to: to.value.trim().replace(/^\/+/, "") });
        go.disabled = false;
        note.className = "ed-note" + (r.ok ? "" : " bad");
        note.textContent = r.ok ? "Imported " + (r.d.files ?? 0) + ((r.d.files === 1) ? " file." : " files.") : (r.msg || "import failed");
        if (r.ok) { await loadFiles(); scheduleCheck(0); }
      });
      go.disabled = busy;
      f.appendChild(from); f.appendChild(to); f.appendChild(go);
      el.appendChild(f);
      el.appendChild(note);
    }
  }
  function drawFileDrift() {
    const el = E.fdriftEl;
    if (!live(el)) return;
    el.replaceChildren();
    const ents = ((E.fdrift && Array.isArray(E.fdrift.entries)) ? E.fdrift.entries : []).filter((e) => e.into === E.area && e.state !== "same");
    const busy = targetJobActive();
    for (const e of ents) {
      const line = h("div", "ed-driftline");
      const where = E.area + "/" + (e.to || "");
      let text;
      if (e.state === "drifted") text = where + " differs from its source in " + e.source_differs + (e.source_differs === 1 ? " file" : " files") + " — " + e.from;
      else if (e.state === "source_missing") text = where + ": its source is gone — " + e.from;
      else text = where + ": cannot read its source — " + (e.source_error || e.from);
      line.appendChild(h("span", "", text));
      if (e.state === "drifted") {
        const b = armBtn("re-import", e.edited_here ? "Click again: overwrites edits made here" : "Click again to re-import", async () => {
          const r = await call("import_path", { target: E.name, into: e.into, from: e.from, to: e.to || "" });
          if (!r.ok) toast.show(r.msg || "re-import failed");
          E.open = null;
          drawViewer();
          await loadFiles();
          scheduleCheck(0);
        });
        b.disabled = busy;
        line.appendChild(b);
      }
      el.appendChild(line);
    }
  }

  // ── editor: the raw record ──
  function renderJson(body) {
    body.appendChild(h("div", "ed-note", "The whole record. Edits here carry over to the other tabs; nothing is stored until Save."));
    const ta = h("textarea");
    ta.rows = 28; ta.spellcheck = false; ta.value = JSON.stringify(E.rec, null, 2);
    ta.oninput = () => {
      try {
        const o = JSON.parse(ta.value);
        if (!o || typeof o !== "object" || Array.isArray(o)) throw new Error("the record must be a JSON object");
        E.rec = o;
        E.jsonErr = "";
        E.stepIdx = Math.min(E.stepIdx, Math.max(0, stepsOf().length - 1));
        touched();
      } catch (e) {
        E.jsonErr = "JSON: " + e.message;
        updateEditBar();
      }
    };
    body.appendChild(ta);
  }

  $(".dp-mode-run").onclick = () => setMode("run");
  $(".dp-mode-edit").onclick = () => setMode("edit");
  for (const b of host.querySelectorAll(".ed-tabs button")) b.onclick = () => { E.tab = b.dataset.tab; E.jsonErr = ""; renderEdit(); };
  $(".ed-save").onclick = saveEdit;
  $(".ed-discard").onclick = discardEdit;

  // a new target starts as the core libraries with a stage and a rebuild step
  const newForm = $(".dp-newform"), newName = $(".dp-new-name");
  $(".dp-new").onclick = () => { newForm.hidden = !newForm.hidden; if (!newForm.hidden) newName.focus(); };
  newForm.onsubmit = async (ev) => {
    ev.preventDefault();
    const name = newName.value.trim();
    if (!NAME_RE.test(name)) { toast.show("A target name is letters, digits, - and _"); return; }
    if (S.targets.some((t) => t.name === name)) { toast.show("There is already a target named " + name); return; }
    if (mode === "edit" && (dirty() || fileDirty())) { toast.show("Save or discard your changes to " + E.name + " first"); return; }
    const r = await call("save_target", { target: {
      name, desc: "", libs: [], include_core: true,
      steps: [
        { id: "stage", label: "Stage MASTER", kind: "stage", copies: [] },
        { id: "rebuild", label: "newbound rebuild", kind: "rebuild" },
      ],
    } });
    if (!r.ok) { toast.show(r.msg || "could not create the target"); return; }
    newName.value = "";
    newForm.hidden = true;
    await refresh();
    await select(name);
    E.tab = "basics";
    E.name = null;
    await setMode("edit");
  };

  $(".dp-build").onclick = () => start("", "");
  $(".dp-cancel").onclick = async () => {
    const t = cur();
    if (!t || !t.last_job) return;
    const r = await call("cancel", { job: t.last_job.job });
    if (!r.ok) toast.show(r.msg || "could not cancel");
    await refresh();
    await Promise.all([loadJob(), loadHist()]);
  };
  $(".dp-ready-line").onclick = () => { S.showChecks = !S.showChecks; renderReady(); if (S.showChecks) loadPre(); };
  $(".dp-errs").onchange = renderLog;
  $(".dp-search").oninput = renderLog;
  $(".dp-follow").onchange = renderLog;

  const timer = setInterval(async () => {
    if (S.busy || !host.isConnected) return;
    S.busy = true;
    try {
      S.tick++;
      const j = viewing();
      const live = !!(j && ACTIVE.includes(j.state));
      if (live) await loadJob();
      const nowLive = !!(viewing() && ACTIVE.includes(viewing().state));
      if (S.tick % 3 === 0 || (live && !nowLive)) {
        await refresh();
        if (live && !nowLive) await Promise.all([loadHist(), loadPre()]);
        else if (S.tick % 9 === 0) await loadHist();
      }
    } finally { S.busy = false; }
  }, 2000);

  await refresh();
  renderAll();
  return {
    refresh,
    select,
    state: () => S,
    setMode,
    edit: () => E,
    dispose() { clearInterval(timer); },
  };
}

  return init(ME, ME.DATA || {});
})().catch(function (e) {
  console.log("deploy panel failed to start: " + (e && e.message ? e.message : e));
  return null;
});
readyP.then(function (api) { if (api) Object.assign(me, api); });
me.waitReady = function (cb) { readyP.then(function () { cb(me); }); };
