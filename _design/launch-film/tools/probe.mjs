// node tools/probe.mjs <t> "<js expression>"  — evaluate in the film at time t
import { chromium } from "/Users/thalhat/figurints/node_modules/playwright/index.mjs";
const root = new URL("..", import.meta.url).pathname;
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on("pageerror", e => console.log("ERR", e)); 
await p.goto(`file://${root}film/index.html`); await p.evaluate(() => window.READY);
await p.evaluate(t => window.seek(t), +process.argv[2]);
console.log(JSON.stringify(await p.evaluate(process.argv[3]), null, 1));
await b.close();
