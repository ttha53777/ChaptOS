// Pixel-compare two snapshot dirs: node scripts/_deadcode-pixdiff.mjs <before> <after> name...
import sharp from "sharp";
const [a, b, ...names] = process.argv.slice(2);
for (const n of names) {
  try {
    const [x, y] = await Promise.all([a, b].map(d => sharp(`${d}/${n}.png`).raw().ensureAlpha().toBuffer({ resolveWithObject: true })));
    if (x.info.width !== y.info.width || x.info.height !== y.info.height) { console.log(n, "SIZE DIFFERS"); continue; }
    const w = x.info.width; let cnt = 0, minY = 1e9, maxY = -1, minX = 1e9, maxX = -1;
    for (let i = 0; i < x.data.length; i += 4) {
      if (Math.abs(x.data[i] - y.data[i]) + Math.abs(x.data[i + 1] - y.data[i + 1]) + Math.abs(x.data[i + 2] - y.data[i + 2]) > 24) {
        cnt++; const p = i / 4, py = Math.floor(p / w), px = p % w;
        if (py < minY) minY = py; if (py > maxY) maxY = py; if (px < minX) minX = px; if (px > maxX) maxX = px;
      }
    }
    console.log(n, cnt === 0 ? "IDENTICAL" : `${cnt} px differ, box x ${minX}-${maxX}, y ${minY}-${maxY}`);
  } catch (e) { console.log(n, "ERR", String(e).slice(0, 80)); }
}
