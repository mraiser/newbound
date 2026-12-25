// signature — a command's declared params and return type, shown and edited
// as the function header of the command's own language. The store keeps
// Newbound types (String, Integer, JSONObject, ...); each language's builder
// turns them into native ones (flowlang builder/util.rs, python.rs,
// javascript.rs). This control shows the native spelling and stores the
// Newbound type, so what you read is the line the builder generates.
//
// props / set(o): {name, lang, params:[{name,type}], returntype, readOnly,
//                  isAsync, onChange}
// api: set(o), get() -> {params, returntype, error?}, key(), text(),
//      setAsync(bool), focus()

var me = this;
var ME = document.getElementById(me.UUID);

(function () {
  const PARAM_TYPES = ["String", "Integer", "Double", "Float", "Boolean",
                       "JSONObject", "JSONArray", "Any"];
  const RETURN_TYPES = PARAM_TYPES.concat(["File", "FLAT", "NULL"]);

  // ── the builders' type tables ─────────────────────────────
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

  const CANON = { js: "javascript", ts: "typescript", py: "python" };
  const canon = (l) => CANON[l] || l || "";

  const state = { name: "", lang: "rust", params: [], returntype: "String",
                  readOnly: true, isAsync: false };
  let onChange = null;
  let wasSet = false;
  const root = ME.querySelector(".nb-signature");
  const line = ME.querySelector(".sg-line");
  const note = ME.querySelector(".sg-note");

  // The pieces of the header in the command's language. psep wraps a
  // param's type; close wraps the return type.
  function dialect() {
    const a = state.isAsync;
    const n = state.name || "command";
    const fn = a ? "async function" : "function";
    switch (canon(state.lang)) {
      case "rust":
        return { kw: "pub fn", n, ptype: rustT, rtype: rustT,
                 psep: [": ", ""], close: [") -> ", " {"] };
      case "python":
        return { kw: "def", n, ptype: pyP, rtype: pyR,
                 psep: [": ", ""], close: [") -> ", ":"] };
      case "typescript":
        return { kw: fn, n, ptype: tsT, rtype: tsT,
                 psep: [": ", ""], close: [a ? "): Promise<" : "): ", a ? "> {" : " {"] };
      case "javascript":
        // JavaScript carries its types as JSDoc; shown inline as comments
        return { kw: fn, n, ptype: tsT, rtype: tsT,
                 psep: [" /* ", " */"],
                 close: [a ? ") /* Promise<" : ") /* ", a ? "> */ {" : " */ {"] };
      case "flow":
        // a flow's signature is its Case's bars: names only, read here
        return { kw: "flow", n, ptype: same, rtype: same, bare: true, fixed: true,
                 close: [state.returntype ? ") → " : ")", ""],
                 hint: "A flow's signature comes from its input and output bars. Change it in the flow editor." };
      default:
        return { kw: "", n, ptype: same, rtype: same,
                 psep: [": ", ""], close: [") → ", ""] };
    }
  }

  // What a type reads as: its native spelling, plus the Newbound name when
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

  /** The header as plain text. */
  function text() {
    const d = dialect();
    const ps = state.params.map((p) => d.bare ? p.name
      : p.name + d.psep[0] + d.ptype(p.type) + d.psep[1]).join(", ");
    const ret = d.bare && !state.returntype ? "" : d.rtype(state.returntype);
    return (d.kw ? d.kw + " " : "") + d.n + "(" + ps + d.close[0] + ret + d.close[1];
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
    showNote();
    if (typeof onChange === "function") onChange(me);
  }

  function fitInput(inp) {
    inp.style.width = (Math.max(inp.value.length, inp.value ? 1 : 4) + 1) + "ch";
  }
  function fitSelect(sel) {
    const o = sel.options[sel.selectedIndex];
    sel.style.width = ((o ? o.text.length : 3) + 1) + "ch";
  }

  function typeSelect(map, types, value, what, pick) {
    const sel = el("select", "sg-type");
    const list = !value || types.includes(value) ? types : types.concat([value]);
    for (const t of list) {
      const o = el("option", "", typeLabel(map, list, t));
      o.value = t;
      sel.appendChild(o);
    }
    sel.value = value || list[0];
    const describe = () => {
      sel.title = what + ": Newbound type " + sel.value;
      sel.setAttribute("aria-label", what + " (" + sel.value + ")");
      fitSelect(sel);
    };
    describe();
    sel.addEventListener("change", () => { pick(sel.value); describe(); changed(); });
    return sel;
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

  function paramChip(d, p, i) {
    const chip = el("span", "sg-p");
    const inp = el("input", "sg-pname");
    inp.value = p.name || "";
    inp.placeholder = "name";
    inp.spellcheck = false;
    inp.autocomplete = "off";
    inp.setAttribute("aria-label", "parameter " + (i + 1) + " name");
    fitInput(inp);
    const sel = typeSelect(d.ptype, PARAM_TYPES, p.type, "parameter type",
      (v) => { p.type = v; });
    inp.addEventListener("input", () => { p.name = inp.value; fitInput(inp); changed(); });
    inp.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === ",") { e.preventDefault(); addParam(i + 1); }
      else if (e.key === ":" || e.key === " ") { e.preventDefault(); sel.focus(); }
      else if (e.key === "Backspace" && inp.value === "") { e.preventDefault(); removeParam(i); }
    });
    const del = el("button", "sg-del", "×");
    del.type = "button";
    del.title = "remove this parameter";
    del.setAttribute("aria-label", "remove parameter " + (p.name || i + 1));
    del.addEventListener("click", () => removeParam(i));
    chip.append(inp, el("span", "sg-pn", d.psep[0]), sel);
    if (d.psep[1]) chip.append(el("span", "sg-pn", d.psep[1]));
    chip.append(del);
    return chip;
  }

  function render() {
    const d = dialect();
    const ro = state.readOnly || !!d.fixed;
    root.classList.toggle("ro", ro);
    line.replaceChildren();
    if (d.kw) line.append(el("span", "sg-kw", d.kw), " ");
    line.append(el("span", "sg-name", d.n), el("span", "sg-pn", "("));
    state.params.forEach((p, i) => {
      if (i) line.append(el("span", "sg-pn", ", "));
      if (!ro) { line.append(paramChip(d, p, i)); return; }
      const chip = el("span", "sg-p");
      chip.append(el("span", "sg-pname", p.name));
      if (!d.bare) {
        const ty = el("span", "sg-type", d.ptype(p.type));
        ty.title = "Newbound type " + p.type;
        chip.append(el("span", "sg-pn", d.psep[0]), ty);
        if (d.psep[1]) chip.append(el("span", "sg-pn", d.psep[1]));
      }
      line.append(chip);
    });
    if (!ro) {
      const add = el("button", "sg-add", "+");
      add.type = "button";
      add.title = "add a parameter";
      add.setAttribute("aria-label", "add a parameter");
      add.addEventListener("click", () => addParam(state.params.length));
      line.append(add);
    }
    line.append(el("span", "sg-pn", d.close[0]));
    if (ro) {
      if (!(d.bare && !state.returntype)) {
        const ty = el("span", "sg-type", d.rtype(state.returntype));
        ty.title = "Newbound type " + state.returntype;
        line.append(ty);
      }
    } else {
      line.append(typeSelect(d.rtype, RETURN_TYPES, state.returntype, "return type",
        (v) => { state.returntype = v; }));
    }
    if (d.close[1]) line.append(el("span", "sg-pn", d.close[1]));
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
