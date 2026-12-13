// node render.mjs sheet [t1 t2 ...]   → out/sheet.png (contact sheet of frames)
// node render.mjs shot t              → out/shot-<t>.png (single full-res frame)
// node render.mjs film [workers]      → out/chaptos-live-your-chapter-16x9.mp4 (1080p60 + score)
// Frames are streamed straight into ffmpeg (no PNGs on disk).
import { createServer } from 'node:http';
import { readFile, mkdir, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire('/Users/thalhat/figurints/package.json');
const { chromium } = require('playwright');

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = join(ROOT, 'out');
await mkdir(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try { const p = join(ROOT, decodeURIComponent(req.url.split('?')[0])); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); res.end(await readFile(p)); }
  catch { res.writeHead(404); res.end(); }
}).listen(0);
const URL_ = `http://127.0.0.1:${server.address().port}/film.html?render=1`;
const FPS = 60, DUR = 45;

async function page(browser) {
  const p = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  p.on('pageerror', e => console.error('PAGE ERROR', e.message));
  await p.goto(URL_); await p.evaluate(() => window.__ready);
  return p;
}
const shot = async (p, t, type = 'png') => { await p.evaluate(t => window.seek(t), t); return p.screenshot({ type, quality: type === 'jpeg' ? 95 : undefined }); };
const run = (args, input) => new Promise((ok, no) => { const f = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: [input ? 'pipe' : 'ignore', 'inherit', 'inherit'] }); f.on('exit', c => c ? no(new Error('ffmpeg ' + c)) : ok()); if (input) input(f.stdin); });

const mode = process.argv[2] || 'sheet';
const browser = await chromium.launch();
try {
  if (mode === 'shot') {
    const p = await page(browser); const t = +process.argv[3];
    await (await import('node:fs/promises')).writeFile(join(OUT, `shot-${t}.png`), await shot(p, t));
  } else if (mode === 'sheet') {
    let times = process.argv.slice(3).map(Number);
    if (!times.length) times = Array.from({ length: 72 }, (_, i) => i * .625 + .3);
    const p = await page(browser);
    const cols = 6;
    await run(['-f', 'image2pipe', '-c:v', 'mjpeg', '-i', '-', '-vf', `scale=480:270,tile=${cols}x${Math.ceil(times.length / cols)}:padding=4:color=gray`, '-frames:v', '1', join(OUT, 'sheet.png')], async stdin => {
      for (const t of times) stdin.write(await shot(p, t, 'jpeg'));
      stdin.end();
    });
    console.log('times:', times.join(' '));
  } else if (mode === 'film') {
    const N = +(process.argv[3] || 5), frames = FPS * DUR, per = Math.ceil(frames / N);
    const t0 = Date.now(); let done = 0;
    await Promise.all(Array.from({ length: N }, async (_, w) => {
      const p = await page(browser);
      const a = w * per, b = Math.min(frames, a + per);
      await run(['-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-profile:v', 'high', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-tag:v', 'avc1', join(OUT, `seg${w}.mp4`)], async stdin => {
        for (let f = a; f < b; f++) {
          const buf = await shot(p, f / FPS, 'jpeg');
          if (!stdin.write(buf)) await new Promise(r => stdin.once('drain', r));
          if (++done % 120 === 0) console.log(`${done}/${frames}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
        }
        stdin.end();
      });
    }));
    const list = Array.from({ length: N }, (_, w) => `file 'seg${w}.mp4'`).join('\n');
    await (await import('node:fs/promises')).writeFile(join(OUT, 'segs.txt'), list);
    const audio = join(OUT, 'score.wav');
    await run(['-f', 'concat', '-safe', '0', '-i', join(OUT, 'segs.txt'), '-i', audio, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', join(OUT, 'chaptos-live-your-chapter-16x9.mp4')]);
    for (let w = 0; w < N; w++) await rm(join(OUT, `seg${w}.mp4`));
    console.log('done in', ((Date.now() - t0) / 1000).toFixed(0), 's');
  }
} finally { await browser.close(); server.close(); }
