// jump — Development's "jump to anything", inside Newbound search (DESIGN.md
// §X.18, the one exception to the launcher rule). Library and control NAMES
// match at once from a list built in the browser; CONTENT hits (command
// source, facets, assets) follow from dev.search.query once the query has 3+
// characters. Newbound search draws them (Ctrl K / ⌘K, arrows, Enter,
// Escape); this control only answers it, as a provider (ui.find.provide).
//
// DATA: {openLib, openControl}.

var me = this;
var ME = document.getElementById(me.UUID);

var MAX_CONTENT = 20;
var CONTENT_MIN = 3;      // dev.search needs 3 bytes to use its masks
var CONTENT_DELAY = 220;  // ms of quiet typing before the backend is asked

const jsonP = (c2, v2) => new Promise((res2) => json(c2, v2, res2));

// Names jump can match without the backend — libraries and controls — built
// once from the platform's own reads (relative paths: tunnel-correct).
var INDEX = null;
var indexP = null;
function searchIndex() {
  if (INDEX) return Promise.resolve(INDEX);
  if (indexP) return indexP;
  indexP = (async () => {
    const libsR = await jsonP("../app/libs", null);
    const libs = libsR.status === "ok" ? (libsR.data ?? []) : [];
    const rows = libs.map((l2) => ({ kind: "lib", name: l2.id, lib: l2.id }));
    await Promise.all(libs.map(async (l2) => {
      const r2 = await jsonP("../app/read", "lib=" + encodeURIComponent(l2.id) + "&id=controls");
      if (r2.status === "ok") {
        for (const c2 of (r2.data.list ?? [])) {
          rows.push({ kind: "ctl", name: c2.name, lib: l2.id, id: c2.id });
        }
      }
    }));
    INDEX = rows;
    redraw();
    return rows;
  })();
  return indexP;
}

// dev.search.query through app/exec; the command id is resolved once.
var QUERY_ID = null;
async function contentQuery(q) {
  if (!QUERY_ID) {
    const index = await searchIndex();
    const ctl = index.find((row) => row.kind === "ctl" && row.lib === "dev" && row.name === "search");
    if (!ctl) return { status: "err", msg: "dev.search is not installed" };
    const rec = await jsonP("../app/read", "lib=dev&id=" + encodeURIComponent(ctl.id));
    const entry = rec.status === "ok" ? (rec.data.cmd ?? []).find((c2) => c2.name === "query") : null;
    if (!entry) return { status: "err", msg: "dev.search.query not found" };
    QUERY_ID = entry.id;
  }
  const args = { lib: "", ctl: "", kinds: "", query: q, limit: MAX_CONTENT };
  return jsonP("../app/exec", "lib=dev&id=" + encodeURIComponent(QUERY_ID)
    + "&args=" + encodeURIComponent(JSON.stringify(args)));
}

var KIND = { command: "cmd", facet: "facet", asset: "asset", control: "ctl" };
function label(m) {
  if (m.kind === "command") return m.ctl + "." + m.cmd;
  if (m.kind === "facet") return m.ctl + " · " + m.facet;
  if (m.kind === "asset") return m.asset || m.name;
  return m.ctl || m.name;
}

// Newbound search asks for its groups on every keystroke, synchronously; the
// content answer comes later, so it is kept per query and the panel is
// asked to draw again when it arrives.
var content = { q: null, state: "", rows: [], more: 0, msg: "" };
var timer = null;
function redraw() {
  const input = document.querySelector(".nb-find-panel input");
  if (input) input.dispatchEvent(new Event("input"));
}
function askContent(raw) {
  if (content.q === raw) return;
  content = { q: raw, state: "searching", rows: [], more: 0, msg: "" };
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const index = await searchIndex();
    const r = await contentQuery(raw);
    if (content.q !== raw) return;
    if (!r || r.status !== "ok") {
      content.state = "err";
      content.msg = r && r.msg ? r.msg : "";
      return redraw();
    }
    const matches = r.matches ?? [];
    const rows = [];
    for (const m of matches) {
      const ctl = m.ctl
        ? index.find((row) => row.kind === "ctl" && row.lib === m.lib && row.name === m.ctl)
        : null;
      rows.push({
        kind: KIND[m.kind] || m.kind, content: true, lib: m.lib,
        id: ctl ? ctl.id : null, name: label(m), line: m.line, ctlName: m.ctl || "",
        facet: m.kind === "facet" ? m.facet : null,
        cmd: m.kind === "command" ? m.cmd : null,
        preview: String(m.preview ?? "").split("\n")[0].trim(),
      });
    }
    content.rows = rows;
    content.more = (r.count ?? matches.length) - matches.length;
    content.state = "done";
    redraw();
  }, CONTENT_DELAY);
}

var KIND_WORD = { lib: "Library", ctl: "Control", cmd: "Command", facet: "Facet", asset: "Asset" };
function groups(qLower) {
  const raw = (document.querySelector(".nb-find-panel input") || {}).value || qLower;
  const q = String(raw).trim();
  const ql = q.toLowerCase();
  if (!ql) return [];
  if (!INDEX) { searchIndex(); return []; }
  const out = [];
  const names = INDEX
    .filter((row) => row.name.toLowerCase().includes(ql))
    .sort((a, b) =>
      a.name.toLowerCase().indexOf(ql) - b.name.toLowerCase().indexOf(ql)
      || a.name.localeCompare(b.name));
  if (names.length) {
    out.push({
      label: "Libraries and controls" + (names.length > 5 ? " · 5 of " + names.length + ", type more to narrow" : ""),
      items: names.slice(0, 5).map((row) => ({
        title: row.name,
        sub: row.kind === "lib" ? "Library" : "Control in " + row.lib,
        ui: row.kind === "lib" ? "folder" : "file",
        pick: () => open(row),
      })),
    });
  }
  if (ql.length < CONTENT_MIN) return out;
  askContent(q);
  if (content.state === "err") {
    out.push({ label: "In the code", items: [{
      title: "Code search isn't available", sub: content.msg || "dev.search didn't answer",
      pick: () => document.body.ui.find.open(q),
    }] });
    return out;
  }
  if (content.state !== "done") {
    if (!names.length) out.push({ label: "In the code", items: [{
      title: "Searching the code…", sub: "Libraries' commands, facets and assets",
      pick: () => document.body.ui.find.open(q),
    }] });
    return out;
  }
  // a control already in the name group isn't listed again as a content hit
  const named = new Set(names.slice(0, 5).filter((row) => row.kind === "ctl").map((row) => row.lib + "|" + row.name));
  const rows = content.rows.filter((row) => !(row.kind === "ctl" && named.has(row.lib + "|" + row.ctlName)));
  const total = rows.length + Math.max(0, content.more);
  if (rows.length) {
    out.push({
      label: "In the code" + (total > 5 ? " · 5 of " + total + ", type more to narrow" : ""),
      items: rows.slice(0, 5).map((row) => ({
        title: row.name,
        sub: (KIND_WORD[row.kind] || row.kind) + " in " + row.lib + (row.preview ? " · " + (row.line ? row.line + ": " : "") + row.preview : ""),
        ui: "search",
        pick: () => open(row),
      })),
    });
  }
  return out;
}

// A content hit opens the control that owns it, then its facet tab or its
// command; an asset opens its library.
function open(row) {
  if (row.kind === "lib" || !row.id) return ME.DATA.openLib(row.lib);
  const before = location.hash;
  ME.DATA.openControl(row.lib, row.id);
  if (!row.facet && !row.cmd) return;
  if (location.hash === before) reveal(row);
  else window.addEventListener("hashchange", () => reveal(row), { once: true });
}

// A control's page takes no facet or command in its route, so the hit is
// shown the way a person would show it: once the page has drawn its tabs,
// press the facet's tab, or the commands tab and then the command's row.
// Gives up quietly after 8 s, or as soon as the user navigates elsewhere.
function reveal(row) {
  const at = location.hash;
  const t0 = Date.now();
  let tabbed = false;
  const tick = () => {
    if (location.hash !== at || Date.now() - t0 > 8000) return;
    const facet = row.cmd ? "cmd" : row.facet;
    const tab = document.querySelector('.ctls-chip[id$="-tab-' + facet + '"]');
    if (!tab) return setTimeout(tick, 60);
    if (!tabbed) { tabbed = true; tab.click(); }
    if (!row.cmd) return;
    const rows = document.querySelector(".ctls-cmd-rows");
    if (rows && rows.hidden) return;   // a command is already open: leave it
    const hit = [...document.querySelectorAll(".ctls-cmd-main")]
      .find((b) => b.querySelector(".cname")?.textContent === row.cmd);
    if (hit) hit.click(); else setTimeout(tick, 60);
  };
  tick();
}

// Register with Newbound search once app.ui is there.
function provide() {
  const ui = document.body.ui;
  if (!ui || !ui.find || !ui.find.provide) return false;
  ui.find.provide(function (q) { return groups(q); });
  searchIndex();
  return true;
}
if (!provide()) document.addEventListener("nb-ui-ready", provide, { once: true });
