// v1.16's alignment audit: the drawer and popover with a delete confirm open
// (footer hidden) and closed again, and the header with a path, both looks,
// at 1440, 1023 and 390 (the phone path at 375 too). Each number is how far a
// piece sits from where it should, in px; anything over 0.5 fails.

const PAGE = '/kmparts/index.html';
let n = 0;
async function fresh(t, hash) {
  await t.open(PAGE + '?align16=' + (++n) + (hash ? '#' + hash : ''));
  await t.until(() => t.eval('!!window.kmParts'), 'the parts page', 15000);
  await t.sleep(300);
  if (await t.has('button', 'Not now')) { await t.click('button', 'Not now'); await t.sleep(300); }
}
const theme = (t, id) => t.eval(`new Promise((ok) => document.body.ui.theme.set(${JSON.stringify(id)}, ok))`);
const H = `const R = (e) => e.getBoundingClientRect(); const mid = (b) => b.top + b.height / 2;
  const W = (e) => { const g = document.createRange(); g.selectNodeContents(e); const q = [...g.getClientRects()].filter((x) => x.width); return q.length ? q[0] : R(e); };
  const d = (x) => Math.round(Math.abs(x) * 10) / 10;`;

// a panel with the confirm open: its row on one line, its edges on the body's,
// the body down to the panel's bottom (no empty footer space)
const CONFIRM = (sel) => `(() => { ${H}
  const p = document.querySelector('${sel}'), b = p.querySelector('.nb-pop-b, .nb-drawer-b'), c = p.querySelector('.nb-cdel');
  const row = c.querySelector('.nb-cdel-row'), i = row.querySelector('.nb-input'), bs = [...row.querySelectorAll('.nb-btn')];
  const pad = parseFloat(getComputedStyle(b).paddingLeft), lbl = c.querySelector('.nb-cdel-l'), bB = parseFloat(getComputedStyle(p).borderBottomWidth);
  return { buttons: Math.max(...bs.map((x) => d(mid(R(x)) - mid(R(i))))), labelEdge: d(W(lbl).left - (R(b).left + pad)), fieldEdge: Math.min(d(R(i).left - (R(b).left + pad)), d(R(i).left + parseFloat(getComputedStyle(i).paddingLeft) + parseFloat(getComputedStyle(i).borderLeftWidth) - (R(b).left + pad))), // the field's box on the edge, or its words (Half-Light: the shape reaches past)
    rowEnd: R(row).right > R(b).right - pad + 0.5 ? d(R(row).right - (R(b).right - pad)) : 0,
    bodyToBottom: d(R(p).bottom - bB - R(b).bottom), noFoot: p.querySelector(':scope > .nb-foot').getClientRects().length ? 9 : 0 }; })()`;
// the footer back: its buttons on one line, 16 px from the panel's right edge
// (Half-Light: 20, the mockup's panel side)
const FOOT = (sel) => `(() => { ${H}
  const p = document.querySelector('${sel}'), f = p.querySelector(':scope > .nb-foot'), bs = [...f.querySelectorAll('.nb-btn')], cs = getComputedStyle(p);
  const side = document.documentElement.getAttribute('data-theme') === 'half-light' ? 20 : 16;
  // from the panel's inside edges: its own 1 px border isn't a misalignment
  return { buttons: Math.max(...bs.map((x) => d(mid(R(x)) - mid(R(f)) - 0.5))), edge: d(R(p).right - parseFloat(cs.borderRightWidth) - R(bs[bs.length - 1]).right - side),
    atBottom: d(R(p).bottom - parseFloat(cs.borderBottomWidth) - R(f).bottom) }; })()`;
// the header with a path: everything on the center line, the first button
// 24 px in (8 px on phones), the step 4 px after it (phones, v1.23), the same right edge
const PATH = `(() => { ${H}
  const h = document.querySelector('.nb-hdr'), m = mid(R(h)) - 0.5;
  const vis = (e) => e.getClientRects().length && R(e).width > 2;
  const items = [...h.querySelectorAll('.nb-home, .nb-hdr-back, .nb-hdr-title, .nb-hdr-path > .nb-hdr-sep, .nb-hdr-steps > *, .nb-hdr-right > *')].filter(vis);
  const first = [...h.querySelectorAll('.nb-home, .nb-hdr-back')].filter(vis)[0], steps = [...h.querySelectorAll('.nb-hdr-steps > *')].filter(vis);
  const text = steps.filter((e) => !e.matches('.nb-hdr-sep'));
  const o = { center: Math.max(...items.filter((e) => !e.matches('.nb-hdr-sep')).map((e) => d(mid(R(e)) - m))), first: d(R(first).left - (innerWidth < 760 ? 8 : 24)),
    edge: d(innerWidth - Math.max(...items.map((e) => R(e).right)) - (innerWidth < 760 ? 8 : 24)),
    words: Math.max(...text.map((e) => d(mid(W(e)) - mid(W(text[text.length - 1])))), ...[h.querySelector('.nb-hdr-title')].filter(vis).map((e) => d(mid(W(e)) - mid(W(text[0]))))) };
  const img = first.querySelector('img'); if (img) o.icon = d(mid(R(img)) - mid(R(first))) + d((R(img).left + R(img).width / 2) - (R(first).left + R(first).width / 2));
  if (items.length && !h.querySelector('.nb-hdr-title').getClientRects().length || R(h.querySelector('.nb-hdr-title')).width <= 2) o.gap = d(R(text[0]).left - R(first).right - 4);
  return o; })()`;

export const v16AlignTasks = [
  {
    id: 'kit-v16-align', group: 'parts', features: [], timeout: 1800,
    title: 'Alignment audit of v1.16: the drawer and popover with the delete confirm open (no footer) and closed (footer back), the header with a path (‹ and the last step on phones), Graphite and Half-Light, 1440, 1023, 390 (and 375); nothing more than 0.5 px off',
    run: async (t) => {
      const out = {}, bad = [];
      const put = (k, o) => { out[k] = o; for (const [x, v] of Object.entries(o)) if (v > 0.5) bad.push(`${k}.${x} ${v}`); };
      try {
        for (const look of ['graphite', 'half-light']) {
          await t.viewport(1440, 900, false);
          await fresh(t, 'part=count');
          await theme(t, look);
          for (const [w, h, mobile] of [[1440, 900, false], [1023, 800, false], [390, 844, true], [375, 812, true]]) {
            await t.viewport(w, h, mobile);
            const tag = look + '-' + w;
            if (w !== 375) {
              for (const [btn, sel, del, name] of [['Edit user…', '.nb-drawer', 'Delete user…', 'carol'], ['Camera settings', '.nb-pop', 'Remove camera…', 'Kitchen']]) {
                await fresh(t, 'part=deldrawer');
                await t.click('button', btn);
                await t.sleep(300);
                put(tag + ' ' + sel + ' footer', await t.eval(FOOT(sel)));
                await t.click('button', del);
                await t.find('textbox', 'Type “' + name + '” to delete it.');
                await t.sleep(200);
                put(tag + ' ' + sel + ' confirm', await t.eval(CONFIRM(sel)));
                if (sel === '.nb-drawer') await t.shot('align-' + tag + '-confirm', { keepFocus: true });
                await t.press('Escape');
                put(tag + ' ' + sel + ' footer again', await t.eval(FOOT(sel)));
              }
            }
            for (const kind of ['one', 'two', 'long']) {
              await fresh(t, 'part=path&kind=' + kind);
              await t.until(() => t.eval('!!window.kmParts.pathSet'), 'the path');
              await t.sleep(400);
              put(tag + ' path ' + kind, await t.eval(PATH));
              if (kind === 'two') await t.shot('align-' + tag + '-path');
            }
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
