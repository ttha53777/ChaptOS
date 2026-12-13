// node tools/commons.mjs "query one" "query two" ...  [N=8 env]
// Searches Wikimedia Commons (official MediaWiki API, paced to respect its rate
// limit) for landscape photos whose licence allows use in an ad without
// share-alike: Public domain, CC0, CC BY. Appends hits to assets/cand/hits.jsonl.
import { appendFileSync, mkdirSync } from 'node:fs';
const N = +(process.env.N || 8);
const UA = { 'user-agent': 'live-your-chapter-film/1.0 (asset research script)' };
const wait = ms => new Promise(r => setTimeout(r, ms));
const ok = l => /^(public domain|pd|cc0|cc by)/i.test(l) && !/sa/i.test(l);
const strip = s => (s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
mkdirSync(new URL('../assets/cand/', import.meta.url), { recursive: true });
const log = new URL('../assets/cand/hits.jsonl', import.meta.url);
for (const q of process.argv.slice(2)) {
  const api = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({
    action: 'query', format: 'json', generator: 'search', gsrnamespace: '6', gsrlimit: '50',
    gsrsearch: `${q} filetype:bitmap`, prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '480',
    iiextmetadatafilter: 'LicenseShortName|Artist|ImageDescription',
  });
  let j;
  for (let a = 0; a < 5; a++) {
    const r = await fetch(api, { headers: UA }); const txt = await r.text();
    try { j = JSON.parse(txt); break; } catch { await wait(8000 * (a + 1)); }
  }
  console.log('## ' + q);
  const rows = Object.values(j?.query?.pages || {}).map(p => {
    const ii = p.imageinfo?.[0] || {}, m = ii.extmetadata || {};
    return { q, title: p.title.replace(/^File:/, ''), lic: strip(m.LicenseShortName?.value), by: strip(m.Artist?.value).slice(0, 60), w: ii.width, h: ii.height, desc: strip(m.ImageDescription?.value).slice(0, 100), thumb: ii.thumburl, url: ii.url, page: ii.descriptionurl };
  }).filter(r => ok(r.lic) && r.w >= 1600 && r.w > r.h * 1.15).slice(0, N);
  for (const r of rows) { appendFileSync(log, JSON.stringify(r) + '\n'); console.log([r.lic, `${r.w}x${r.h}`, r.title.slice(0, 70), r.desc.slice(0, 60)].join(' | ')); }
  await wait(2500);
}
