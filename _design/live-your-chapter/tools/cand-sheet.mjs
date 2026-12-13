// node tools/cand-sheet.mjs [filterRegex] → assets/cand/sheet-<n>.png (numbered thumbs) + assets/cand/index.json
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire('/Users/thalhat/figurints/package.json');
const { chromium } = require('playwright');
const dir = new URL('../assets/cand/', import.meta.url).pathname;
const re = new RegExp(process.argv[2] || '.', 'i');
const seen = new Set();
const hits = readFileSync(dir + 'hits.jsonl', 'utf8').trim().split('\n').map(l => JSON.parse(l))
  .filter(h => !seen.has(h.title) && seen.add(h.title) && re.test(h.q + ' ' + h.title));
writeFileSync(dir + 'index.json', JSON.stringify(hits.map((h, i) => ({ i, ...h })), null, 1));
const PER = 42, COLS = 7;
const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 2100, height: 1400 } });
for (let s = 0; s * PER < hits.length; s++) {
  const cells = hits.slice(s * PER, (s + 1) * PER).map((h, k) => `<figure><img src="${h.thumb}"><b>${s * PER + k}</b><figcaption>${h.title.slice(0, 38)}</figcaption></figure>`).join('');
  await p.setContent(`<style>body{margin:0;background:#222;font:13px sans-serif;color:#eee;display:grid;grid-template-columns:repeat(${COLS},1fr);gap:6px;padding:6px}figure{margin:0;position:relative}img{width:100%;height:190px;object-fit:cover;display:block}b{position:absolute;left:0;top:0;background:#ff0;color:#000;font-size:22px;padding:2px 8px}figcaption{white-space:nowrap;overflow:hidden}</style>${cells}`);
  await p.waitForLoadState('networkidle').catch(() => {});
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${dir}sheet-${s}.png`, fullPage: true });
  console.log(`sheet-${s}.png`);
}
await browser.close();
