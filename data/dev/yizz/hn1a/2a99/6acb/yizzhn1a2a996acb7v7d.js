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
      b.onclick = () => { if (t.name !== S.sel) select(t.name); };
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
