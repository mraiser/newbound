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
  // the content's edge: 16 px; Half-Light's banner line is the mockup's, 24 px in (16 on a phone), its
  // last button's words on that edge (its shape reaches 14 px past them), 10 px between the shapes before ✕
  const hl = document.documentElement.getAttribute('data-theme') === 'half-light';
  const E = hl && innerWidth >= 760 ? 24 : 16, reach = hl ? 14 : 0, xGap = hl ? 10 : 8;
  const btn = b.querySelector('.nb-banner-acts .nb-btn'); if (btn) o.button = d(mid(R(btn)) - mid(T));
  const x = b.querySelector('.nb-banner-x'); if (x) { o.x = d(mid(R(x.querySelector('img'))) - mid(T)); o.xEdge = d(innerWidth - R(x.querySelector('img')).right - E); }
  // a dot sits on the words' first line
  const dot = b.querySelector('.nb-dot:not([hidden])'); if (dot) { o.dot = d(mid(R(dot)) - mid(T)); o.dotEdge = d(R(dot).left - E); } else o.wordsEdge = d(W(t).left - E);
  if (btn) o.buttonEdge = x ? d(R(x).left - R(btn).right - xGap) : d(innerWidth - R(btn).right - (E - reach));
  return o; })()`;
const TWO = `(() => { ${H}
  const tr = document.querySelector('.nb-table-t tbody tr'), td = tr.querySelectorAll('td'), row = R(tr), rowMid = row.top + (row.height - 1) / 2;
  const w = td[0].querySelector('.nb-cell-w'), t1 = td[0].querySelector('.nb-cell-t'), t2 = td[0].querySelector('.nb-cell-s'), more = tr.querySelector('.nb-table-act .nb-ib');
  const th = [...document.querySelectorAll('.nb-table-t th')][0], bs = [...th.querySelectorAll('button, .nb-table-subsep')];
  const base = bs.map((e) => W(e).bottom);
  return { block: d(mid(R(w)) - rowMid), groups: d(mid(W(td[1])) - rowMid), more: more ? d(mid(R(more)) - rowMid) : 0,
    lines: d(W(t1).left - W(t2).left), edge: d(W(t1).left - R(th).left - parseFloat(getComputedStyle(th).paddingLeft)), head: d(Math.max(...base) - Math.min(...base)) }; })()`;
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
  return { action: d(mid(R(a)) - mid(R(row)) + 0.5), actionEdge: d(innerWidth - R(a).right - (innerWidth < 760 ? 8 : 24)), firstTab: d(W(tabs[0]).left - (innerWidth < 760 ? 8 : 24) - (parseFloat(getComputedStyle(tabs[0]).paddingLeft))),
    words: d(Math.max(...tabs.map((x) => mid(W(x)))) - Math.min(...tabs.map((x) => mid(W(x))))), // the chosen tab: Graphite underlines it on the row's bottom edge; Half-Light makes it a pill, centered in the row
    line: !on ? 0 : getComputedStyle(on).borderBottomStyle !== 'none' && parseFloat(getComputedStyle(on).borderBottomWidth) > 0 ? d(R(on).bottom - R(row).bottom) : d(mid(R(on)) - mid(R(row)) + 0.5) }; })()`;

// the header row itself: every control on its center line, the title whole, the 24 px edges (8 px on phones)
const HDR = `(() => { ${H}
  const h = document.querySelector('.nb-hdr'), m = mid(R(h)) - 0.5, tl = document.querySelector('.nb-hdr-title');
  const items = [...document.querySelectorAll('.nb-hdr .nb-home, .nb-hdr-title, .nb-hdr-right > *')].filter((e) => e.getClientRects().length);
  return { center: Math.max(...items.map((e) => d(mid(R(e)) - m))), cut: tl.scrollWidth > tl.clientWidth ? 9 : 0,
    edge: d(innerWidth - Math.max(...items.map((e) => R(e).right)) - (innerWidth < 760 ? 8 : 24)), home: d(R(document.querySelector('.nb-hdr .nb-home')).left - (innerWidth < 760 ? 8 : 24)) }; })()`;

export const alignTasks = [
  {
    id: 'kit-gaps-align', group: 'parts', features: [], timeout: 2400,
    title: 'Alignment audit of the kit gaps\' new elements in every state, both looks, 1440, 1023, 820, 800, 760 and 390: the busy action\'s ring and words, the spot\'s banner (words, buttons, ✕, dot, edges), the two-line cell and its header, icon cells, the phone list, the tight tab row; nothing more than 0.5 px off',
    run: async (t) => {
      const out = {}, bad = [];
      const put = (k, o) => { out[k] = o; for (const [x, v] of Object.entries(o)) if (v > 0.5) bad.push(`${k}.${x} ${v}`); };
      try {
        for (const look of ['graphite', 'half-light']) {
          await t.viewport(1440, 900, false);
          await fresh(t, 'part=count');
          await theme(t, look);
          for (const [w, h, mobile] of [[1440, 900, false], [1023, 800, false], [820, 800, false], [800, 800, false], [760, 800, false], [390, 844, true]]) {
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
          // Automations' four tabs and its action: the tab row of pick A (820, 800, 760) and the tight phone row (390, 375)
          for (const [w, mobile] of [[820, false], [800, false], [760, false], [390, true], [375, true]]) {
            await t.viewport(w, 812, mobile);
            await fresh(t, 'part=state&kind=empty');
            await t.eval(`(() => { const box = document.createElement('div');
              box.innerHTML = '<div class="data-control" data-control=\\'app:header:{"title":"Automations","tabs":[{"id":"all","label":"All"},{"id":"runs","label":"Runs"},{"id":"credentials","label":"Credentials"},{"id":"connections","label":"Connections"}],"active":"all","action":{"label":"New automation","icon":"../app/asset/app/icons/ui/dark/add.svg"},"settings":true}\\'></div>';
              document.querySelector('.nb-hdr').parentElement.replaceWith(box); activateControls(box); })()`);
            await t.until(() => t.eval(`document.querySelectorAll('.nb-hdr-tab').length === 4 && !!document.querySelector('.nb-hdr .nb-find')`), 'Automations\' header', 15000);
            await t.sleep(600);
            // at 820, 800 and 760 pick A puts the tabs in their own row; kit-tabs-row checks that, this measures it
            const inRow = await t.eval(`document.querySelectorAll('.nb-hdr-tabrow:not([hidden]) .nb-hdr-tab').length === 4`);
            // A goes by fit: with a mouse (narrower right side) the compact header can fit at 820 with its
            // tabs; then they stay in the header. Measure whichever layout is on screen; HDR checks the title isn't cut.
            if (inRow) put(look + '-' + w + ' tab row', await t.eval(TABROW));
            else {
              out[look + '-' + w + ' four tabs fit in the header'] = { title: 0 };
              put(look + '-' + w + ' header, four tabs', await t.eval(HDR));
              // a header that needs the row here with a mouse too: five tabs
              await t.eval(`(() => { const box = document.createElement('div');
                box.innerHTML = '<div class="data-control" data-control=\\'app:header:{"title":"Automations","tabs":[{"id":"all","label":"All"},{"id":"runs","label":"Runs"},{"id":"credentials","label":"Credentials"},{"id":"connections","label":"Connections"},{"id":"schedules","label":"Schedules"}],"active":"all","action":{"label":"New automation","icon":"../app/asset/app/icons/ui/dark/add.svg"},"settings":true}\\'></div>';
                document.querySelector('.nb-hdr').parentElement.replaceWith(box); activateControls(box); })()`);
              await t.until(() => t.eval(`document.querySelectorAll('.nb-hdr-tab').length === 5 && !!document.querySelector('.nb-hdr .nb-find')`), 'five tabs', 15000);
              await t.sleep(600);
              if (!(await t.eval(`document.querySelectorAll('.nb-hdr-tabrow:not([hidden]) .nb-hdr-tab').length === 5`))) bad.push(look + '-' + w + ': five tabs aren\'t in their own row');
              else put(look + '-' + w + ' tab row, five tabs', await t.eval(TABROW));
            }
            put(look + '-' + w + ' header', await t.eval(HDR));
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
