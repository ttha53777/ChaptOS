// throwaway: node scripts/_crop.mjs <in.png> <out.png> <top> <height> [width=600]  (top/height in source px)
import sharp from "sharp";
const [i, o, t, h, w = "600"] = process.argv.slice(2);
const m = await sharp(i).metadata();
const top = Math.min(Number(t), m.height - 1), height = Math.min(Number(h), m.height - top);
await sharp(i).extract({ left: 0, top, width: m.width, height }).resize({ width: Number(w) }).toFile(o);
console.log(m.width, m.height);
