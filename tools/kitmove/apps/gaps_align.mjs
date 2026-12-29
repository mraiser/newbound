// The kit gaps PR's alignment audit: every new element in every state, both
// looks, at 1440 and 390 (the header at 1023 too). Each number is how far a
// piece sits from where it should, in px; anything over 0.5 fails. Alex spots
// 1 to 3 px misalignments, so this measures centers and edges, not pictures.

const PAGE = '/kmparts/index.html';
let n = 0;
async function fresh(t, hash) {
  await t.open(PAGE + '?align=' + (++n) + (hash ? '#' + hash : ''));
  await t.until(() => t.eval('!!window.kmParts'), 'the parts page', 15000);
  await t.sleep(300);
}
const notNow = async (t) => { if (await t.has('button', 'Not now')) { await t.click('button', 'Not now'); await t.sleep(300); } };
const theme = (t, id) => t.eval(`new Promise((ok) => document.body.ui.theme.set(${JSON.stringify(id)}, ok))`);
// helpers in the page: a box, its words' line box, centers
const H = `const R = (e) => e.getBoundingClientRect(); const mid = (b) => b.top + b.height / 2; const cx = (b) => b.left + b.width / 2;
  const W = (e) => { const g = document.createRange(); g.selectNodeContents(e); const q = [...g.getClientRects()].filter((x) => x.width); return q.length ? q[0] : R(e); };
  const d = (x) => Math.round(Math.abs(x) * 10) / 10;`;

const ACTION = `(() => { ${H}
  const a = document.querySelector('.nb-hdr-action'), bar = a.closest('.nb-hdr-tabrow') || document.querySelector('.nb-hdr'), ic = a.querySelector('.nb-hdr-action-ic'), l = a.querySelector('.nb-hdr-action-label');
  const o = { inBar: d(mid(R(a)) - mid(R(bar)) + 0.5) };  // the bar's 1 px line is under its content
  if (ic.getClientRects().length) o.icon = d(mid(R(ic.firstElementChild || ic)) - mid(R(a)));
  if (R(l).width > 1) o.words = d(mid(W(l)) - mid(R(a)));
  else if (ic.getClientRects().length) o.across = d(cx(R(ic.firstElementChild || ic)) - cx(R(a)));
  return o; })()`;
const SLOT = `(() => { ${H}
  const b = [...document.querySelectorAll('.nb-slot > .nb-banner')].find((x) => !x.hidden); const t0 = b.querySelector('.nb-banner-t');
  // the words' block (two lines on a phone): its own box, not its first line
  const T = R(t0), Wt = { top: T.top, height: T.height, left: W(t0).left }; const W2 = (e) => e === t0 ? Wt : W(e);
  const o = { words: d(mid(T) - mid(R(b)) + 0.5) }; const t = t0;
  const btn = b.querySelector('.nb-banner-acts .nb-btn'); if (btn) o.button = d(mid(R(btn)) - mid(T));
  const x = b.querySelector('.nb-banner-x'); if (x) { o.x = d(mid(R(x.querySelector('img'))) - mid(T)); o.xEdge = d(innerWidth - R(x.querySelector('img')).right - 16); }
  // a dot sits on the words' first line
  const dot = b.querySelector('.nb-dot:not([hidden])'); if (dot) { o.dot = d(mid(R(dot)) - mid(T)); o.dotEdge = d(R(dot).left - 16); } else o.wordsEdge = d(W(t).left - 16);
  if (btn) o.buttonEdge = x ? d(R(x).left - R(btn).right - 8) : d(innerWidth - R(btn).right - 16);
  return o; })()`;
const TWO = `(() => { ${H}
  const tr = document.querySelector('.nb-table-t tbody tr'), td = tr.querySelectorAll('td'), row = R(tr), rowMid = row.top + (row.height - 1) / 2;
  const w = td[0].querySelector('.nb-cell-w'), t1 = td[0].querySelector('.nb-cell-t'), t2 = td[0].querySelector('.nb-cell-s'), more = tr.querySelector('.nb-table-act .nb-ib');
  const th = [...document.querySelectorAll('.nb-table-t th')][0], bs = [...th.querySelectorAll('button, .nb-table-subsep')];
  const base = bs.map((e) => W(e).bottom);
  return { block: d(mid(R(w)) - rowMid), groups: d(mid(W(td[1])) - rowMid), more: more ? d(mid(R(more)) - rowMid) : 0,
    lines: d(W(t1).left - W(t2).left), edge: d(W(t1).left - R(th).left), head: d(Math.max(...base) - Math.min(...base)) }; })()`;
const ICON = `(() => { ${H}
  return [...document.querySelectorAll('.nb-table-t tbody tr')].map((tr) => { const im = tr.querySelector('.nb-cell-ic'), t = tr.querySelector('.nb-cell-t'), row = R(tr);
    const td2 = tr.querySelectorAll('td')[1];
    return { icon: d(mid(R(im)) - mid(W(t))), row: d(mid(R(im)) - (row.top + (row.height - 1) / 2)), gap: d(W(t).left - R(im).right - 12), size: d(mid(W(td2)) - mid(W(t))) }; })
    .reduce((m, x) => { for (const k in x) m[k] = Math.max(m[k] || 0, x[k]); return m; }, {}); })()`;
const LIST = `(() => { ${H}
  return [...document.querySelectorAll('.nb-table-li')].map((li) => { const w = li.querySelector('.nb-table-w'), im = li.querySelector('.nb-cell-ic'), more = li.querySelector(':scope > .nb-ib');
    const o = { more: more ? d(mid(R(more)) - mid(R(w))) : 0 }; if (im) { o.icon = d(mid(R(im)) - mid(R(w))); o.iconEdge = d(R(im).left - 16); } else o.edge = d(W(li.querySelector('.nb-table-t1')).left - 16);
    const s = li.querySelector('.nb-table-t2 .nb-cell-s'); if (s) o.sub = d(W(s).left - W(li.querySelector('.nb-table-t1')).left);
    return o; }).reduce((m, x) => { for (const k in x) m[k] = Math.max(m[k] || 0, x[k]); return m; }, {}); })()`;
const TABROW = `(() => { ${H}
  const row = document.querySelector('.nb-hdr-tabrow'), a = row.querySelector('.nb-hdr-action'), tabs = [...row.querySelectorAll('.nb-hdr-tab')];
  const on = tabs.find((x) => x.getAttribute('aria-current') === 'page');
  return { action: d(mid(R(a)) - mid(R(row)) + 0.5), actionEdge: d(innerWidth - R(a).right - 16), firstTab: d(W(tabs[0]).left - 16 - (parseFloat(getComputedStyle(tabs[0]).paddingLeft))),
    words: d(Math.max(...tabs.map((x) => mid(W(x)))) - Math.min(...tabs.map((x) => mid(W(x))))), // the chosen tab: Graphite underlines it on the row's bottom edge; Half-Light makes it a pill, centered in the row
    line: !on ? 0 : getComputedStyle(on).borderBottomStyle !== 'none' && parseFloat(getComputedStyle(on).borderBottomWidth) > 0 ? d(R(on).bottom - R(row).bottom) : d(mid(R(on)) - mid(R(row)) + 0.5) }; })()`;

export const alignTasks = [
  {
    id: 'kit-gaps-align', group: 'parts', features: [], timeout: 900,
    title: 'Alignment audit of the kit gaps\' new elements in every state, both looks, 1440, 1023 and 390: the busy action\'s ring and words, the spot\'s banner (words, buttons, ✕, dot, edges), the two-line cell and its header, icon cells, the phone list, the tight tab row; nothing more than 0.5 px off',
    run: async (t) => {
      const out = {}, bad = [];
      const put = (k, o) => { out[k] = o; for (const [x, v] of Object.entries(o)) if (v > 0.5) bad.push(`${k}.${x} ${v}`); };
      try {
        for (const look of ['graphite', 'half-light']) {
          await t.viewport(1440, 900, false);
          await fresh(t, 'part=count');
          await theme(t, look);
          for (const [w, h, mobile] of [[1440, 900, false], [1023, 800, false], [390, 844, true]]) {
            await t.viewport(w, h, mobile);
            const tag = look + '-' + w;
            // the page action: at rest (Save + its icon), busy, busy with the keyboard on it
            await fresh(t, 'part=action');
            await notNow(t);
            await t.until(async () => (await t.eval(`document.querySelector('.nb-hdr-action-label').textContent`)) === 'Save', 'Save', 8000);
            put(tag + ' action', await t.eval(ACTION));
            await fresh(t, 'part=action&kind=busy');
            await t.until(async () => (await t.eval(`document.querySelector('.nb-hdr-action').getAttribute('aria-busy')`)) === 'true', 'busy', 8000);
            put(tag + ' busy', await t.eval(ACTION));
            await t.eval(`document.querySelector('.nb-hdr-action').focus()`);
            await t.press('Shift');
            put(tag + ' busy focused', await t.eval(ACTION));
            if (w === 1023) continue;
            // the spot: a banner with a title, a button and ✕; one with a dot and a button
            await fresh(t, 'part=slot&kind=missed');
            put(tag + ' slot missed', await t.eval(SLOT));
            await t.eval(`window.kmParts.offline()`);
            await t.sleep(200);
            put(tag + ' slot dot', await t.eval(SLOT));
            // tables
            await fresh(t, 'part=people');
            await t.page.hover(4, h - 4);
            put(tag + (mobile ? ' list two' : ' table two'), await t.eval(mobile ? LIST : TWO));
            await fresh(t, 'part=files');
            await t.page.hover(4, h - 4);
            put(tag + (mobile ? ' list icon' : ' table icon'), await t.eval(mobile ? LIST : ICON));
          }
          // the tight phone tab row (Automations' four tabs and its action)
          for (const w of [390, 375]) {
            await t.viewport(w, 812, true);
            await fresh(t, 'part=state&kind=empty');
            await t.eval(`(() => { const box = document.createElement('div');
              box.innerHTML = '<div class="data-control" data-control=\\'app:header:{"title":"Automations","tabs":[{"id":"all","label":"All"},{"id":"runs","label":"Runs"},{"id":"credentials","label":"Credentials"},{"id":"connections","label":"Connections"}],"active":"all","action":{"label":"New automation","icon":"../app/asset/app/icons/ui/dark/add.svg"},"settings":true}\\'></div>';
              document.querySelector('.nb-hdr').parentElement.replaceWith(box); activateControls(box); })()`);
            await t.until(() => t.eval(`document.querySelectorAll('.nb-hdr-tabrow .nb-hdr-tab').length === 4`), 'the tab row', 15000);
            await t.sleep(400);
            put(look + '-' + w + ' tab row', await t.eval(TABROW));
          }
        }
      } finally {
        await t.viewport(1440, 900, false);
        await fresh(t, 'part=count');
        await theme(t, 'graphite');
      }
      t.ctx.note = JSON.stringify(out);
      t.expect(!bad.length, 'off by more than 0.5 px: ' + bad.join('; '));
    },
  },
];
