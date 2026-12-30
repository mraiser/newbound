// DESIGN.md v1.16 (kit, ui.version stays 5): what Alex picked on the moves'
// decision page, Dec 29. On KM Parts (setups.parts_app). Both fail on master.
//
//   kit-one-cancel   a delete confirm in a drawer or popover hides its footer
//                    (Cancel, Save): one Cancel; the footer comes back with it
//   kit-phone-path   on phones an opened item shows only its last step, whole
//                    where it fits ("⌂ My share", not "Fi… ▸ My s…")

const PAGE = '/kmparts/index.html';
const ICON = '../app/asset/app/icons/ui/dark/';
let freshN = 0;
async function fresh(t, hash) {
  await t.open(PAGE + '?v16=' + (++freshN) + (hash ? '#' + hash : ''));
  await t.until(() => t.eval('!!window.kmParts'), 'the parts page', 15000);
  await t.sleep(300);
  if (await t.has('button', 'Not now')) { await t.click('button', 'Not now'); await t.sleep(300); }
}

// What shows in the drawer or popover: its footer and every button on screen
const PANEL = (sel) => `(() => {
  const el = document.querySelector('${sel}'); if (!el) return null;
  const vis = (e) => e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const foot = el.querySelector(':scope > .nb-foot');
  return { foot: vis(foot), confirm: vis(el.querySelector('.nb-cdel')),
    buttons: [...el.querySelectorAll('button')].filter(vis).map((b) => b.getAttribute('aria-label') || b.textContent.trim()),
    focus: document.activeElement && (document.activeElement.getAttribute('aria-label') || document.activeElement.textContent.trim() || document.activeElement.tagName) };
})()`;
const count = (list, name) => list.filter((x) => x === name).length;

// The header Files has on a share (its move, Dec 29): Upload, ? and a path
const FILES_HEADER = (steps) => `(() => {
  const box = document.createElement('div');
  box.innerHTML = '<div class="data-control" data-control=\\'app:header:{"title":"Files","help":"#help","path":${JSON.stringify(steps).replace(/'/g, '&#39;')},"action":{"label":"Upload","icon":"${ICON}upload.svg"}}\\'></div>';
  document.querySelector('.nb-hdr').parentElement.replaceWith(box);
  activateControls(box);
})()`;
// What the header's left side shows: each piece on screen, with its words
const LEFT = `(() => {
  const h = document.querySelector('.nb-hdr'), R = (e) => e.getBoundingClientRect();
  const vis = (e) => { if (!e || !e.getClientRects().length) return false; const r = R(e); return r.width > 2 && r.height > 2; };
  const title = h.querySelector('.nb-hdr-title'), steps = [...h.querySelectorAll('.nb-hdr-steps > *')];
  const shown = [...h.querySelectorAll('.nb-home, .nb-hdr-back, .nb-hdr-title, .nb-hdr-path > .nb-hdr-sep, .nb-hdr-steps > *')].filter(vis).map((e) =>
    e.matches('.nb-home') ? '⌂' : e.matches('.nb-hdr-back') ? '‹' : e.textContent.trim());
  const backB = h.querySelector('.nb-hdr-back'), first = [h.querySelector('.nb-home'), backB].filter(vis)[0];
  const last = steps[steps.length - 1], home = h.querySelector('.nb-home');
  const right = [...h.querySelectorAll('.nb-hdr-right > *')].filter(vis).map(R).reduce((m, r) => Math.min(m, r.left), innerWidth);
  const titleLink = title.querySelector('a');
  return { shown, cut: last ? last.scrollWidth > last.clientWidth : null, lastRight: last && vis(last) ? Math.round(R(last).right) : null,
    rightStart: Math.round(right), h1: title.tagName + ':' + title.textContent, titleTab: titleLink ? titleLink.tabIndex : null,
    home: home && (home.getAttribute('aria-label') || home.title), homeLeft: home && Math.round(R(home).left),
    lastLeft: last && vis(last) ? Math.round(R(last).left) : null, firstLeft: first && Math.round(R(first).left), firstRight: first && Math.round(R(first).right),
    back: backB && vis(backB) ? backB.getAttribute('aria-label') : null, backMid: backB && vis(backB) ? Math.round((R(backB).top + R(backB).height / 2) * 2) / 2 : null,
    lastMid: last && vis(last) ? Math.round((R(last).top + R(last).height / 2) * 2) / 2 : null, hdrMid: Math.round((R(h).top + R(h).height / 2) * 2) / 2 };
})()`;

export const v16Tasks = [
  // ---------------------------------------------------------------- one Cancel
  {
    id: 'kit-one-cancel', group: 'parts', features: [], timeout: 180,
    title: 'One Cancel while deleting (v1.16, §X.12): a delete confirm in a drawer hides the drawer\'s Cancel and Save; Escape or the confirm\'s Cancel brings them back, the drawer stays; the same in a popover and on a phone',
    run: async (t) => {
      const bad = [];
      for (const [w, phone] of [[1440, false], [390, true]]) {
        await t.viewport(w, phone ? 844 : 900, phone);
        await fresh(t, 'part=deldrawer');
        await t.click('button', 'Edit user…');
        await t.find('dialog', 'Edit user');
        let p = await t.eval(PANEL('.nb-drawer'));
        if (!p.foot || count(p.buttons, 'Cancel') !== 1 || count(p.buttons, 'Save') !== 1) bad.push(w + ' before: ' + JSON.stringify(p));
        await t.click('button', 'Delete user…');
        await t.find('textbox', 'Type “carol” to delete it.');
        await t.sleep(200);
        p = await t.eval(PANEL('.nb-drawer'));
        if (p.foot || count(p.buttons, 'Cancel') !== 1 || count(p.buttons, 'Save') !== 0 || count(p.buttons, 'Delete') !== 1) bad.push(w + ' confirm open: ' + JSON.stringify(p));
        await t.shot('one-cancel-' + w, { keepFocus: true });
        // Escape closes only the confirm: the footer comes back, the drawer stays
        await t.press('Escape');
        p = await t.eval(PANEL('.nb-drawer'));
        if (!p || !p.foot || p.confirm || count(p.buttons, 'Cancel') !== 1 || count(p.buttons, 'Save') !== 1 || p.focus !== 'Delete user…') bad.push(w + ' after Escape: ' + JSON.stringify(p));
        // the confirm's own Cancel does the same
        await t.click('button', 'Delete user…');
        await t.find('textbox', 'Type “carol” to delete it.');
        await t.click('button', 'Cancel');
        p = await t.eval(PANEL('.nb-drawer'));
        if (!p || !p.foot || p.confirm || count(p.buttons, 'Save') !== 1) bad.push(w + ' after its Cancel: ' + JSON.stringify(p));
        // a delete that fails keeps the confirm, and the footer stays hidden
        await t.eval('window.kmParts.failDelete = true');
        await t.click('button', 'Delete user…');
        await t.fill('textbox', 'Type “carol” to delete it.', 'carol');
        await t.click('button', 'Delete');
        await t.see('Couldn’t delete: Kitchen Pi didn’t answer.');
        p = await t.eval(PANEL('.nb-drawer'));
        if (!p || p.foot || !p.confirm) bad.push(w + ' after a failed delete: ' + JSON.stringify(p));
        // the page removes the confirm itself (as Security's drawer does when it's
        // opened again): the footer still comes back
        await t.eval(`(() => { const b = document.querySelector('.nb-drawer .nb-btn.danger'); b.nbConfirm.remove(); b.nbConfirm = null; b.hidden = false; })()`);
        p = await t.eval(PANEL('.nb-drawer'));
        if (!p || !p.foot) bad.push(w + ' after the page removed it: ' + JSON.stringify(p));
        // and one that works closes the drawer (the page's choice), Save never pressed
        await t.eval('window.kmParts.failDelete = false');
        await t.click('button', 'Delete user…');
        await t.fill('textbox', 'Type “carol” to delete it.', 'carol');
        await t.click('button', 'Delete');
        await t.until(async () => (await t.eval('window.kmParts.log.join(",")')) === 'deleted carol', 'the delete');
        await t.until(async () => !(await t.eval(`!!document.querySelector('.nb-drawer')`)), 'the drawer closed');
        // a popover with a delete confirm: the same
        await fresh(t, 'part=deldrawer');
        await t.click('button', 'Camera settings');
        await t.find('dialog', 'Camera settings');
        await t.click('button', 'Remove camera…');
        await t.find('textbox', 'Type “Kitchen” to delete it.');
        p = await t.eval(PANEL('.nb-pop'));
        if (!p || p.foot || count(p.buttons, 'Cancel') !== 1 || count(p.buttons, 'Save') !== 0) bad.push(w + ' popover: ' + JSON.stringify(p));
        await t.shot('one-cancel-pop-' + w, { keepFocus: true });
        await t.press('Escape');
        p = await t.eval(PANEL('.nb-pop'));
        if (!p || !p.foot || count(p.buttons, 'Save') !== 1) bad.push(w + ' popover after Escape: ' + JSON.stringify(p));
      }
      // a drawer with no delete keeps its footer (KM Parts' Edit user)
      await t.viewport(1440, 900, false);
      await fresh(t, 'part=pop');
      await t.click('button', 'Edit user…');
      await t.find('dialog', 'Edit user');
      const plain = await t.eval(PANEL('.nb-drawer'));
      if (!plain.foot) bad.push('a drawer with no delete: ' + JSON.stringify(plain));
      t.expect(!bad.length, bad.join(' | '));
    },
  },

  // ---------------------------------------------------------------- the phone path
  {
    id: 'kit-phone-path', group: 'parts', features: [], timeout: 240,
    title: 'Phones show the last step, whole (v1.16, §X.2): "‹ My share" at 390 and 375 px, not "Fi… ▸ My s…" (‹ in ⌂\'s place goes back a step: option A, waits for Alex); the title stays the heading for screen readers; a name too long ends with "…" before the header\'s right side; wide windows keep the whole path',
    run: async (t) => {
      const bad = [];
      for (const w of [390, 375]) {
        await t.viewport(w, 812, true);
        // KM Parts' own header (Automations' right side: little room) with two
        // steps and a long one; Files' "My share" below
        for (const kind of ['two', 'long']) {
          await fresh(t, 'part=path&kind=' + kind);
          await t.until(() => t.eval('!!window.kmParts.pathSet'), 'the path');
          await t.sleep(300);
          const l = await t.eval(LEFT);
          const want = kind === 'two' ? 'Logs' : null;
          // A (waits for Alex): ‹ in ⌂'s place, named for the step before
          const ok = l.shown.length === 2 && l.shown[0] === '‹' && (want ? l.shown[1] === want && !l.cut : l.cut)
            && l.back === (kind === 'two' ? 'Back to My share' : 'Back to Automations') && l.firstLeft === 16
            && l.lastRight <= l.rightStart - 12 && l.lastLeft === l.firstRight + 12 && l.titleTab === -1 && /^H1:/.test(l.h1)
            && Math.abs(l.lastMid - l.hdrMid) <= 1 && Math.abs(l.backMid - l.hdrMid) <= 1;
          if (!ok) bad.push(w + ' ' + kind + ': ' + JSON.stringify(l));
          await t.shot('path-' + kind + '-' + w);
          // ‹ goes back one step: the step before, or the app's list (the title)
          await t.eval(`window.kmParts.steps = []`);
          await t.eval(`document.querySelector('.nb-hdr-back').click()`);
          const went = await t.eval(`window.kmParts.steps.join(',')`);
          if (went !== (kind === 'two' ? 'step 0' : 'title')) bad.push(w + ' ' + kind + ' ‹ sent ' + JSON.stringify(went));
        }
        // Files' header on a share, with Upload
        await fresh(t, 'part=state&kind=empty');
        await t.eval(FILES_HEADER([{ label: 'My share' }]));
        await t.until(() => t.eval("!!document.querySelector('.nb-hdr .nb-find') && document.querySelectorAll('.nb-hdr-steps > *').length === 1"), 'Files\' header', 15000);
        await t.sleep(500);
        const f = await t.eval(LEFT);
        // v1.17 puts ⚙ in every app, phones too: with it, Files' header (Upload,
        // no settings of its own) has 40 px less, and "My share" ends with "…"
        // (Alex accepted that for phones, the ⚙-everywhere mockup); it still
        // stops 12 px before the right side
        const gear = await t.eval(`(() => { const g = document.querySelector('.nb-hdr .nb-hdr-gear'); return !!g && !g.hidden && g.getClientRects().length > 0; })()`);
        const whole = f.shown.join('|') === '‹|My share' && !f.cut;
        const cut = gear && f.shown[0] === '‹' && f.shown[1] === 'My share' && f.cut;
        if (!((whole || cut) && f.lastRight <= f.rightStart - 12 && f.back === 'Back to Files' && /Files/.test(f.h1))) bad.push(w + ' Files: ' + JSON.stringify(f));
        if (cut) t.ctx.note = (t.ctx.note ? t.ctx.note + '; ' : '') + w + ': “My share” ends with “…” beside ⚙ (v1.17)';
        await t.shot('path-files-' + w);
        // back on the list (no path): the title comes back
        await t.eval(`document.querySelector('.nb-hdr').parentElement.api.setPath([])`);
        await t.sleep(200);
        const back = await t.eval(LEFT);
        if (!(back.shown.join('|') === '⌂|Files' && back.titleTab === null && back.home === 'All apps' && !back.back)) bad.push(w + ' list again: ' + JSON.stringify(back));
      }
      // a wide window keeps the whole path, with the title as the step back
      await t.viewport(1440, 900, false);
      await fresh(t, 'part=path&kind=two');
      await t.until(() => t.eval('!!window.kmParts.pathSet'), 'the path');
      await t.sleep(300);
      const wide = await t.eval(LEFT);
      if (!(wide.shown.length === 6 && wide.shown[0] === '⌂' && wide.shown[3] === 'My share' && wide.shown[5] === 'Logs' && wide.titleTab !== -1 && !wide.back)) bad.push('1440: ' + JSON.stringify(wide));
      await t.shot('path-two-1440');
      t.expect(!bad.length, bad.join(' | '));
    },
  },

  // ---------------------------------------------------------------- ‹ in a list-and-detail app
  {
    id: 'kit-phone-back', group: 'parts', features: [], timeout: 300,
    title: 'Option A in a Peerchat/Calls-style app (v1.16, §X.4): on a phone a chat opens full screen as "‹ Marc"; ‹ ("Back to Automations", the title) goes back to the list, by touch and by keyboard, where ⌂ is back; a long name ends with "…"; Graphite and Half-Light at 390 and 375; a wide window keeps ⌂ and the whole path',
    run: async (t) => {
      const bad = [];
      const theme = (id) => t.eval(`new Promise((ok) => document.body.ui.theme.set(${JSON.stringify(id)}, ok))`);
      const listShown = () => t.eval(`(() => { const n = document.querySelector('.km-chats .nb-side'); return !!n && n.getClientRects().length > 0; })()`);
      try {
        for (const look of ['graphite', 'half-light']) {
          for (const w of [390, 375]) {
            await t.viewport(w, 812, true);
            await fresh(t, 'part=chats');
            await theme(look);
            await t.sleep(300);
            const tag = look + ' ' + w;
            let l = await t.eval(LEFT);
            if (!(l.shown.join('|') === '⌂|Automations' && (await listShown()))) bad.push(tag + ' list: ' + JSON.stringify(l));
            await t.click('button', /^Marc/);
            await t.sleep(400);
            l = await t.eval(LEFT);
            if (!(l.shown.join('|') === '‹|Marc' && !l.cut && l.back === 'Back to Automations' && l.firstLeft === 16 && !(await listShown()))) bad.push(tag + ' Marc: ' + JSON.stringify(l));
            await t.shot('back-marc-' + look + '-' + w);
            // ‹ by touch: back to the list, ⌂ again
            await t.click('button', 'Back to Automations');
            await t.sleep(400);
            l = await t.eval(LEFT);
            if (!(l.shown.join('|') === '⌂|Automations' && (await listShown()) && (await t.eval('window.kmParts.backs')) === 1)) bad.push(tag + ' after ‹: ' + JSON.stringify(l));
            // a long name: "…" before the header's right side
            await t.click('button', /^Family photos/);
            await t.sleep(400);
            l = await t.eval(LEFT);
            if (!(l.shown[0] === '‹' && l.cut && l.lastRight <= l.rightStart - 12)) bad.push(tag + ' long: ' + JSON.stringify(l));
            await t.shot('back-long-' + look + '-' + w);
            // ‹ by keyboard: it's in the tab order, with a focus ring, and Enter works
            await t.eval(`document.querySelector('.nb-hdr-back').focus()`);
            await t.press('Shift');
            const ring = await t.eval(`(() => { const b = document.querySelector('.nb-hdr-back'), c = getComputedStyle(b); return { focused: document.activeElement === b, ring: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 2 || c.boxShadow !== 'none', tab: b.tabIndex }; })()`);
            if (!(ring.focused && ring.ring && ring.tab === 0)) bad.push(tag + ' ‹ focus: ' + JSON.stringify(ring));
            await t.shot('back-focus-' + look + '-' + w, { keepFocus: true });
            await t.press('Enter');
            await t.sleep(400);
            if (!((await listShown()) && (await t.eval('window.kmParts.backs')) === 2)) bad.push(tag + ' Enter on ‹ didn\'t go back');
          }
        }
        // a wide window: ⌂, the title, ▸ and the chat, no ‹
        await t.viewport(1440, 900, false);
        await fresh(t, 'part=chats');
        await t.click('button', /^Marc/);
        await t.sleep(400);
        const wide = await t.eval(LEFT);
        if (!(wide.shown.join('|') === '⌂|Automations|▸|Marc' && !wide.back)) bad.push('1440: ' + JSON.stringify(wide));
        await t.shot('back-marc-1440');
      } finally {
        await t.viewport(1440, 900, false);
        await fresh(t, 'part=count');
        await theme('graphite');
      }
      t.expect(!bad.length, bad.join(' | '));
    },
  },
];
