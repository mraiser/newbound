// Compare before/after screenshots inside headless Chrome (canvas), so no
// image library is needed. node pixdiff.mjs job.json out.json
// job: [{key, a: before.png, b: after.png, out: diff.png}]
// out: {key: {changed: 0..1, sizeA: [w,h], sizeB: [w,h], diff: path}}
import { readFileSync, writeFileSync } from 'node:fs';
import { Browser } from './cdp.mjs';

const [jobFile, outFile] = process.argv.slice(2);
const job = JSON.parse(readFileSync(jobFile, 'utf8'));
const browser = await Browser.launch({ width: 800, height: 600 });
const page = await browser.newPage({ width: 800, height: 600 });
const res = {};
for (const j of job) {
  const a = 'data:image/png;base64,' + readFileSync(j.a).toString('base64');
  const b = 'data:image/png;base64,' + readFileSync(j.b).toString('base64');
  const r = await page.eval(`(async () => {
    const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
    const [A, B] = await Promise.all([load(${JSON.stringify(a)}), load(${JSON.stringify(b)})]);
    const w = Math.max(A.width, B.width), h = Math.max(A.height, B.height);
    const ca = new OffscreenCanvas(w, h), cb = new OffscreenCanvas(w, h), cd = new OffscreenCanvas(w, h);
    const xa = ca.getContext('2d'), xb = cb.getContext('2d'), xd = cd.getContext('2d');
    xa.fillStyle = xb.fillStyle = '#ff00ff'; xa.fillRect(0, 0, w, h); xb.fillRect(0, 0, w, h);
    xa.drawImage(A, 0, 0); xb.drawImage(B, 0, 0);
    const da = xa.getImageData(0, 0, w, h).data, db = xb.getImageData(0, 0, w, h).data;
    const out = xd.createImageData(w, h);
    let n = 0;
    for (let i = 0; i < da.length; i += 4) {
      const d = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
      if (d > 48) { n++; out.data[i] = 255; out.data[i + 1] = 40; out.data[i + 2] = 40; out.data[i + 3] = 255; }
      else { const g = (db[i] + db[i + 1] + db[i + 2]) / 3 * 0.35; out.data[i] = out.data[i + 1] = out.data[i + 2] = g; out.data[i + 3] = 255; }
    }
    xd.putImageData(out, 0, 0);
    const blob = await cd.convertToBlob({ type: 'image/png' });
    const buf = new Uint8Array(await blob.arrayBuffer());
    let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return { changed: n / (w * h), sizeA: [A.width, A.height], sizeB: [B.width, B.height], png: btoa(bin) };
  })()`, { timeout: 60000 });
  writeFileSync(j.out, Buffer.from(r.png, 'base64'));
  res[j.key] = { changed: Math.round(r.changed * 10000) / 10000, sizeA: r.sizeA, sizeB: r.sizeB, diff: j.out };
}
writeFileSync(outFile, JSON.stringify(res, null, 1));
await browser.close();
