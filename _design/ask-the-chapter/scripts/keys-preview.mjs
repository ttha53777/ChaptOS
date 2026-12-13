// Audition the keystroke bank: every variation in turn, then a short typed phrase.
// node scripts/keys-preview.mjs -> out/keys-bank.wav
import fs from "node:fs";
process.env.KEYS_PREVIEW = "1";
const { BANK, SR } = await import("./synth.mjs");
const order = [...BANK.key.map((x) => [x, 0.2]), [null, 0.4], ...BANK.space.map((x) => [x, 0.25]), [null, 0.4], ...BANK.back.map((x) => [x, 0.2]), [null, 0.4], ...BANK.enter.map((x) => [x, 0.35])];
const total = Math.round(order.reduce((t, [, g]) => t + g, 0.5) * SR);
const out = new Float32Array(total);
let t = 0;
for (const [x, g] of order) { if (x) for (let i = 0; i < x.length; i++) out[Math.round(t * SR) + i] += x[i] * 0.5; t += g; }
const buf = Buffer.alloc(44 + total * 2);
buf.write("RIFF", 0); buf.writeUInt32LE(36 + total * 2, 4); buf.write("WAVEfmt ", 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(total * 2, 40);
for (let i = 0; i < total; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, out[i])) * 32767), 44 + i * 2);
fs.writeFileSync(new URL("../out/keys-bank.wav", import.meta.url), buf);
console.log("out/keys-bank.wav");
