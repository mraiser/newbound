// signature — a command's declared params and return type, shown and edited
// as the header the builder writes into the command's generated source file.
// The store keeps Newbound types (String, Integer, JSONObject, ...); each
// language's builder turns them into native ones (flowlang builder/util.rs +
// rust.rs, python.rs, javascript.rs). This control shows the native spelling
// and stores the Newbound type. What you read is the generated text:
//   rust        pub fn name(a: String, n: i64) -> DataObject {
//   python      def name(a: "str", n: "int") -> "Mapping[str, Any]":
//   typescript  export default function name(a: string): T | PromiseLike<T> {
//   javascript  the JSDoc block (@param / @returns) and the function line
// An open type picker adds the Newbound name where several types share one
// native spelling (DataObject · FLAT); closed, it shows the native name only.
//
// props / set(o): {name, lang, params:[{name,type}], returntype, readOnly,
//                  isAsync, onChange}
// api: set(o), get() -> {params, returntype, error?}, key(), text(),
//      setAsync(bool), focus()

var me = this;
var ME = document.getElementById(me.UUID);

(function () {
  const PARAM_TYPES = ["String", "Integer", "Float", "Boolean",
                       "JSONObject", "JSONArray", "Any"];
  const RETURN_TYPES = PARAM_TYPES.concat(["File", "FLAT", "NULL"]);

  // ── the builders' type tables ─────────────────────────────
  // (Double is no longer offered; a stored one still reads as the builder
  // would write it.)
  const RUST = { FLAT: "DataObject", JSONObject: "DataObject", JSONArray: "DataArray",
                 InputStream: "DataBytes", Float: "f64", Integer: "i64",
                 Boolean: "bool", Any: "Data", NULL: "DNull" };
  const PY_PARAM = { String: "str", Integer: "int", Float: "float", Double: "float",
                     Boolean: "bool", JSONObject: "NDataObject", JSONArray: "NDataArray",
                     InputStream: "NDataBytes" };
  const PY_RET = { String: "str", Integer: "int", Float: "float", Double: "float",
                   Boolean: "bool", JSONObject: "Mapping[str, Any]", FLAT: "Mapping[str, Any]",
                   JSONArray: "Sequence[Any]", InputStream: "bytes | NDataBytes" };
  const TS = { String: "string", File: "string", Integer: "number", Float: "number",
               Double: "number", Boolean: "boolean", JSONObject: "Record<string, any>",
               FLAT: "Record<string, any>", JSONArray: "any[]", InputStream: "Uint8Array" };
  const rustT = (t) => RUST[t] || "String";
  const pyP = (t) => PY_PARAM[t] || "Any";
  const pyR = (t) => PY_RET[t] || "Any";
  const tsT = (t) => TS[t] || "any";
  const same = (t) => t;

  // javascript.rs is_identifier: the generated function is named "command"
  // when the command's name can't be a JavaScript function name.
  const JS_RESERVED = new Set(["await", "break", "case", "catch", "class", "const",
    "continue", "debugger", "default", "delete", "do", "else", "enum", "export",
    "extends", "false", "finally", "for", "function", "if", "implements", "import",
    "in", "instanceof", "interface", "let", "new", "null", "package", "private",
    "protected", "public", "return", "static", "super", "switch", "this", "throw",
    "true", "try", "typeof", "var", "void", "while", "with", "yield"]);
  const jsName = (s) => /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(s) && !JS_RESERVED.has(s) ? s : "command";

  const CANON = { js: "javascript", ts: "typescript", py: "python" };
  const canon = (l) => CANON[l] || l || "";

  const state = { name: "", lang: "rust", params: [], returntype: "String",
                  readOnly: true, isAsync: false };
  let onChange = null;
  let wasSet = false;
  let tailEl = null;      // the text after the return type (it can repeat the type)
  let mirrorEl = null;    // javascript: the names in the function line
  let flatEl = null;      // the FLAT tag after the header
  const root = ME.querySelector(".nb-signature");
  const line = ME.querySelector(".sg-line");
  const note = ME.querySelector(".sg-note");

  // The pieces of the header in the command's language. psep wraps a
  // param's type; ret(r) is the text before and after the return type r.
  function dialect() {
    const a = state.isAsync;
    const n = state.name || "command";
    const fn = "export default " + (a ? "async " : "") + "function";
    // javascript.rs returns(): Promise<T> when async, else T | PromiseLike<T>
    const wrap = (r) => a ? ["Promise<", ">"] : ["", " | PromiseLike<" + r + ">"];
    switch (canon(state.lang)) {
      case "rust":
        return { kw: "pub fn", n, ptype: rustT, rtype: rustT,
                 psep: [": ", ""], ret: () => [") -> ", " {"] };
      case "python":
        return { kw: "def", n, ptype: pyP, rtype: pyR,
                 psep: [": \"", "\""], ret: () => [") -> \"", "\":"] };
      case "typescript":
        return { kw: fn, n: jsName(state.name), ptype: tsT, rtype: tsT, psep: [": ", ""],
                 ret: (r) => { const w = wrap(r); return ["): " + w[0], w[1] + " {"]; } };
      case "javascript":
        // types ride a JSDoc block above the function line
        return { kw: fn, n: jsName(state.name), ptype: tsT, rtype: tsT, doc: true,
                 ret: (r) => { const w = wrap(r); return [" * @returns {" + w[0], w[1] + "}"]; } };
      case "flow":
        // a flow's signature is its Case's bars: names only, read here
        return { kw: "flow", n, ptype: same, rtype: same, bare: true, fixed: true,
                 ret: () => [state.returntype ? ") → " : ")", ""],
                 hint: "A flow's signature comes from its input and output bars. Change it in the flow editor." };
      default:
        return { kw: "", n, ptype: same, rtype: same,
                 psep: [": ", ""], ret: () => [") → ", ""] };
    }
  }

  // An open picker's label: the native spelling, plus the Newbound name when
  // several types in the list share that spelling (number · Integer).
  function typeLabel(map, types, t) {
    const native = map(t);
    if (native === t) return native;
    const shared = types.filter((u) => map(u) === native).length > 1;
    return shared ? native + " · " + t : native;
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  const pn = (text) => el("span", "sg-pn", text);

  function cleanParams() {
    return state.params.map((p) => ({ name: String(p.name || "").trim(), type: p.type }));
  }

  /** {params, returntype} as they would be saved; error set when they can't be. */
  function get() {
    const params = cleanParams();
    const out = { params, returntype: state.returntype };
    const seen = new Set();
    for (const p of params) {
      if (!p.name) { out.error = "every parameter needs a name"; break; }
      if (!/^[a-z][a-z0-9_]*$/i.test(p.name)) {
        out.error = "\"" + p.name + "\" is not a parameter name: letters, digits and _ only, starting with a letter";
        break;
      }
      if (seen.has(p.name)) { out.error = "two parameters are named " + p.name; break; }
      seen.add(p.name);
    }
    return out;
  }

  /** A string that changes exactly when the saved signature would. */
  function key() {
    return JSON.stringify([cleanParams().map((p) => [p.name, p.type]), state.returntype]);
  }

  /** The header as plain text (several lines for javascript). */
  function text() {
    const d = dialect();
    const r = d.bare && !state.returntype ? "" : d.rtype(state.returntype);
    const w = d.ret(r);
    const head = (d.kw ? d.kw + " " : "") + d.n + "(";
    if (d.doc) {
      return ["/**"]
        .concat(state.params.map((p) => " * @param {" + d.ptype(p.type) + "} " + p.name))
        .concat([w[0] + r + w[1], " */",
                 head + state.params.map((p) => p.name).join(", ") + ") {"])
        .join("\n");
    }
    const ps = state.params.map((p) => d.bare ? p.name
      : p.name + d.psep[0] + d.ptype(p.type) + d.psep[1]).join(", ");
    return head + ps + w[0] + r + w[1];
  }

  // The parts of the line that repeat something edited elsewhere in it.
  function sync() {
    const d = dialect();
    if (tailEl) tailEl.textContent = d.ret(d.rtype(state.returntype))[1];
    if (mirrorEl) mirrorEl.textContent = state.params.map((p) => p.name).join(", ");
    if (flatEl) flatEl.hidden = state.returntype !== "FLAT";
  }

  function showNote() {
    const d = dialect();
    const editable = !state.readOnly && !d.fixed;
    const err = editable ? get().error : "";
    const names = cleanParams().map((p) => p.name);
    line.querySelectorAll("input.sg-pname").forEach((inp, i) => {
      const nm = names[i] || "";
      inp.classList.toggle("bad", !!err && (!/^[a-z][a-z0-9_]*$/i.test(nm)
        || names.indexOf(nm) !== i));
    });
    const msg = err || d.hint || "";
    note.textContent = msg;
    note.hidden = !msg;
    note.classList.toggle("err", !!err);
    note.setAttribute("role", err ? "alert" : "note");
  }

  function changed() {
    sync();
    showNote();
    if (typeof onChange === "function") onChange(me);
  }

  function fitInput(inp) {
    inp.style.width = (Math.max(inp.value.length, inp.value ? 1 : 4) + 1) + "ch";
  }
  function fitSelect(sel, map) {
    sel.style.width = (map(sel.value).length + 1) + "ch";
  }

  // Closed, the picker reads as the native type alone, like the source file;
  // while it is open its options say which Newbound type each one stores.
  function typeSelect(map, types, value, what, pick) {
    const sel = el("select", "sg-type");
    const list = !value || types.includes(value) ? types : types.concat([value]);
    for (const t of list) {
      const o = el("option", "", map(t));
      o.value = t;
      sel.appendChild(o);
    }
    sel.value = value || list[0];
    const label = (open) => {
      for (const o of sel.options) o.text = open ? typeLabel(map, list, o.value) : map(o.value);
    };
    const describe = () => {
      sel.title = what + ": Newbound type " + sel.value;
      sel.setAttribute("aria-label", what + " (" + sel.value + ")");
      fitSelect(sel, map);
    };
    describe();
    sel.addEventListener("mousedown", () => label(true));
    sel.addEventListener("keydown", (e) => {
      if (e.key === " " || e.key === "Enter" || (e.altKey && /^Arrow(Down|Up)$/.test(e.key))) label(true);
    });
    sel.addEventListener("blur", () => label(false));
    sel.addEventListener("change", () => { label(false); pick(sel.value); describe(); changed(); });
    return sel;
  }

  // A type as the line shows it: a picker when editing, plain text otherwise.
  function typeNode(ro, map, types, value, what, pick) {
    if (!ro) return typeSelect(map, types, value, what, pick);
    const ty = el("span", "sg-type", map(value));
    ty.title = "Newbound type " + value;
    return ty;
  }

  function focusName(i) {
    const inputs = line.querySelectorAll("input.sg-pname");
    const t = inputs[Math.max(0, Math.min(i, inputs.length - 1))] || line.querySelector(".sg-add");
    if (t) t.focus();
  }

  function addParam(i) {
    state.params.splice(i, 0, { name: "", type: "String" });
    render();
    focusName(i);
    changed();
  }

  function removeParam(i) {
    state.params.splice(i, 1);
    render();
    focusName(i - 1);
    changed();
  }

  // A parameter's name: an input when editing, plain text otherwise.
  function nameNode(ro, p, i, sel) {
    if (ro) return el("span", "sg-pname", p.name);
    const inp = el("input", "sg-pname");
    inp.value = p.name || "";
    inp.placeholder = "name";
    inp.spellcheck = false;
    inp.autocomplete = "off";
    inp.setAttribute("aria-label", "parameter " + (i + 1) + " name");
    fitInput(inp);
    inp.addEventListener("input", () => { p.name = inp.value; fitInput(inp); changed(); });
    inp.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === ",") { e.preventDefault(); addParam(i + 1); }
      else if (e.key === ":" || e.key === " ") { e.preventDefault(); sel.focus(); }
      else if (e.key === "Backspace" && inp.value === "") { e.preventDefault(); removeParam(i); }
    });
    return inp;
  }

  function delButton(p, i) {
    const del = el("button", "sg-del", "×");
    del.type = "button";
    del.title = "remove this parameter";
    del.setAttribute("aria-label", "remove parameter " + (p.name || i + 1));
    del.addEventListener("click", () => removeParam(i));
    return del;
  }

  function addButton() {
    const add = el("button", "sg-add", "+");
    add.type = "button";
    add.title = "add a parameter";
    add.setAttribute("aria-label", "add a parameter");
    add.addEventListener("click", () => addParam(state.params.length));
    return add;
  }

  // before · return type · after, appended to `into`
  function appendReturn(into, d, ro) {
    const w = d.ret(d.rtype(state.returntype));
    into.append(pn(w[0]));
    if (!(d.bare && !state.returntype)) {
      into.append(typeNode(ro, d.rtype, RETURN_TYPES, state.returntype, "return type",
        (v) => { state.returntype = v; }));
    }
    tailEl = pn(w[1]);
    into.append(tailEl);
    // FLAT and JSONObject generate the same native type; a tag after the
    // header says which one this is (a flow already reads FLAT).
    if (!d.bare) {
      flatEl = el("span", "sg-flat", "FLAT");
      flatEl.title = "Return type FLAT: the returned object is the whole response, not wrapped under \"data\".";
      flatEl.hidden = state.returntype !== "FLAT";
      into.append(flatEl);
    }
  }

  function row() {
    const r = el("div", "sg-row");
    r.append.apply(r, arguments);
    return r;
  }

  // javascript: the JSDoc block, then the function line with bare names
  function renderDoc(d, ro) {
    line.append(row(pn("/**")));
    state.params.forEach((p, i) => {
      const ty = typeNode(ro, d.ptype, PARAM_TYPES, p.type, "parameter type",
        (v) => { p.type = v; });
      const r = row(pn(" * @param {"), ty, pn("} "), nameNode(ro, p, i, ty));
      r.classList.add("sg-p");
      if (!ro) r.append(delButton(p, i));
      line.append(r);
    });
    if (!ro) line.append(row(pn(" * "), addButton()));
    const rr = row();
    appendReturn(rr, d, ro);
    line.append(rr, row(pn(" */")));
    mirrorEl = el("span", "sg-mirror");
    line.append(row(el("span", "sg-kw", d.kw), " ", el("span", "sg-name", d.n),
      pn("("), mirrorEl, pn(") {")));
  }

  function render() {
    const d = dialect();
    const ro = state.readOnly || !!d.fixed;
    root.classList.toggle("ro", ro);
    line.classList.toggle("doc", !!d.doc);
    line.replaceChildren();
    tailEl = null;
    mirrorEl = null;
    flatEl = null;
    if (d.doc) { renderDoc(d, ro); sync(); showNote(); return; }
    if (d.kw) line.append(el("span", "sg-kw", d.kw), " ");
    line.append(el("span", "sg-name", d.n), pn("("));
    state.params.forEach((p, i) => {
      if (i) line.append(pn(", "));
      const chip = el("span", "sg-p");
      if (d.bare) { chip.append(el("span", "sg-pname", p.name)); line.append(chip); return; }
      const ty = typeNode(ro, d.ptype, PARAM_TYPES, p.type, "parameter type",
        (v) => { p.type = v; });
      chip.append(nameNode(ro, p, i, ty), pn(d.psep[0]), ty);
      if (d.psep[1]) chip.append(pn(d.psep[1]));
      if (!ro) chip.append(delButton(p, i));
      line.append(chip);
    });
    if (!ro) line.append(addButton());
    appendReturn(line, d, ro);
    showNote();
  }

  /** Load a signature (any subset of the props). Does not fire onChange. */
  me.set = function (o) {
    o = o || {};
    wasSet = true;
    if (o.name !== undefined) state.name = String(o.name || "");
    if (o.lang !== undefined) state.lang = String(o.lang || "");
    if (o.params !== undefined) {
      state.params = (o.params || []).map((p) => ({ name: String(p.name || ""), type: p.type || "String" }));
    }
    if (o.returntype !== undefined) state.returntype = String(o.returntype || "");
    if (o.readOnly !== undefined) state.readOnly = !!o.readOnly;
    if (o.isAsync !== undefined) state.isAsync = !!o.isAsync;
    if (o.onChange !== undefined) onChange = o.onChange;
    render();
    return me;
  };
  me.get = get;
  me.key = key;
  me.text = text;
  /** JavaScript / TypeScript: whether the body awaits (the header gains async). */
  me.setAsync = function (b) {
    b = !!b;
    if (b === state.isAsync) return;
    state.isAsync = b;
    if (["javascript", "typescript"].includes(canon(state.lang))) render();
  };
  me.focus = function () { focusName(0); };
  me.PARAM_TYPES = PARAM_TYPES;
  me.RETURN_TYPES = RETURN_TYPES;

  me.ready = function () { if (!wasSet) { me.set(ME.DATA || {}); wasSet = false; } };
  render();
})();
