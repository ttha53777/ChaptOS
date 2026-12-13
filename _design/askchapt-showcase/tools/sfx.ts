// Synthesizes public/audio/sfx.wav from SOUND_CUES (src/config/sound.ts).
// Pure synthesis: sines, noise and envelopes. No samples, no copyrighted audio.
//   npm run sfx        (re-run after any retime; the cues move with timing.ts)
// It also writes public/audio/cues.json and prints the cue sheet.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SOUND_CUES, type Cue } from "../src/config/sound";
import { TOTAL } from "../src/config/timing";

const SR = 48000;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const len = Math.ceil((TOTAL + 1) * SR);
const L = new Float32Array(len);

let seed = 7;
const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

/** Add a voice: fn(time since start) → sample, for dur seconds. */
function add(t0: number, dur: number, fn: (s: number) => number, gain = 1) {
  const a = Math.floor(t0 * SR);
  const n = Math.floor(dur * SR);
  for (let i = 0; i < n && a + i < len; i++) if (a + i >= 0) L[a + i] += fn(i / SR) * gain;
}
const env = (s: number, atk: number, dec: number) => (s < atk ? s / atk : Math.exp(-(s - atk) / dec));
const tone = (f: number, atk: number, dec: number) => (s: number) => Math.sin(2 * Math.PI * f * s) * env(s, atk, dec);
const bell = (f: number, dec: number) => (s: number) =>
  (Math.sin(2 * Math.PI * f * s) + 0.35 * Math.sin(2 * Math.PI * f * 2.01 * s) + 0.12 * Math.sin(2 * Math.PI * f * 3.02 * s)) * env(s, 0.004, dec);

// One-pole lowpassed noise burst
function burst(t0: number, dur: number, cutoff: number, dec: number, gain: number) {
  let y = 0;
  const k = Math.min(1, (2 * Math.PI * cutoff) / SR);
  add(t0, dur, (s) => ((y += k * (noise() - y)), y * env(s, 0.002, dec)), gain);
}

function sweep(t0: number, dur: number, f0: number, f1: number, gain: number, rising = true) {
  let y = 0;
  add(t0, dur, (s) => {
    const u = s / dur;
    const k = Math.min(1, (2 * Math.PI * (f0 + (f1 - f0) * u)) / SR);
    y += k * (noise() - y);
    const e = rising ? Math.pow(u, 2) * (u < 0.95 ? 1 : (1 - u) / 0.05) : Math.sin(Math.PI * u);
    return y * e;
  }, gain);
}

let notifN = 0;
function voice(c: Cue) {
  const g = c.gain ?? 1;
  switch (c.kind) {
    case "notif": { // muffled tri-tone, pitch climbing with the flood
      const base = 880 * Math.pow(2, notifN++ / 24);
      [1, 1.26, 1.5].forEach((m, i) => add(c.t + i * 0.055, 0.35, bell(base * m, 0.09), 0.12 * g));
      break;
    }
    case "notif-stack":
      for (let i = 0; i < 7; i++) add(c.t + i * 0.012, 0.3, bell(900 + i * 140, 0.08), 0.06);
      break;
    case "merge-whoosh": sweep(c.t, 0.52, 300, 5000, 0.5 * g); break;
    case "silence": break; // the cue IS the cut: nothing plays across it
    case "caret": add(c.t, 0.03, tone(3200, 0.001, 0.006), 0.05 * g); break;
    case "title-tick": burst(c.t, 0.05, 1800, 0.01, 0.12 * g); break;
    case "title-chime":
      add(c.t, 1.4, bell(659.3, 0.5), 0.14); add(c.t + 0.12, 1.4, bell(987.8, 0.55), 0.12); break;
    case "key": burst(c.t, 0.04, 2400 + (c.frame % 7) * 120, 0.008, 0.18 * g); add(c.t, 0.03, tone(180, 0.001, 0.006), 0.05 * g); break;
    case "send": sweep(c.t, 0.22, 600, 4500, 0.22 * g, false); break;
    case "chip": add(c.t, 0.12, tone(1200 + (c.frame % 5) * 160, 0.002, 0.03), 0.08 * g); break;
    case "chip-done": add(c.t, 0.18, bell(1568, 0.05), 0.08 * g); break;
    case "answer-chime": add(c.t, 1.2, bell(783.99, 0.35), 0.13 * g); add(c.t + 0.07, 1.2, bell(1174.7, 0.4), 0.09 * g); break;
    case "card-land": burst(c.t, 0.25, 900, 0.06, 0.18 * g); break;
    case "tap": burst(c.t, 0.03, 4000, 0.005, 0.3 * g); add(c.t, 0.05, tone(900, 0.001, 0.01), 0.06); break;
    case "approve": add(c.t, 0.9, bell(659.3, 0.3), 0.12); add(c.t + 0.1, 0.9, bell(830.6, 0.32), 0.12); break;
    case "stamp": burst(c.t, 0.18, 400, 0.04, 0.4 * g); add(c.t, 0.15, tone(90, 0.002, 0.04), 0.2 * g); break;
    case "reveal-swell": // slow airy pad, A major-ish
      [220, 277.2, 329.6, 440].forEach((f) => add(c.t, 2.6, (s) => Math.sin(2 * Math.PI * f * s) * Math.sin(Math.PI * Math.min(1, s / 2.6)) * 0.5, 0.05));
      sweep(c.t, 1.6, 400, 2500, 0.08, false);
      break;
    case "morning":
      [880, 1108.7, 1318.5, 1760].forEach((f, i) => add(c.t + i * 0.06, 1.4, bell(f, 0.5), 0.05));
      break;
  }
}

// silence before the cut: hard-gate everything ringing across the silence cue for a beat
SOUND_CUES.filter((c) => c.kind !== "caret").forEach(voice);
const silence = SOUND_CUES.find((c) => c.kind === "silence");
if (silence) {
  const a = Math.floor(silence.t * SR);
  for (let i = a; i < a + Math.floor(0.35 * SR) && i < len; i++) L[i] = 0;
}
// the caret ticks are the only thing heard inside the silence
SOUND_CUES.filter((c) => c.kind === "caret").forEach(voice);

// soft limiter + 16-bit stereo WAV
const out = Buffer.alloc(44 + len * 4);
out.write("RIFF", 0); out.writeUInt32LE(36 + len * 4, 4); out.write("WAVE", 8);
out.write("fmt ", 12); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22);
out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34);
out.write("data", 36); out.writeUInt32LE(len * 4, 40);
for (let i = 0; i < len; i++) {
  const v = Math.round(Math.tanh(L[i] * 1.2) * 0.9 * 32767);
  out.writeInt16LE(v, 44 + i * 4); out.writeInt16LE(v, 46 + i * 4);
}
fs.mkdirSync(path.join(root, "public/audio"), { recursive: true });
fs.writeFileSync(path.join(root, "public/audio/sfx.wav"), out);
fs.writeFileSync(path.join(root, "public/audio/cues.json"), JSON.stringify(SOUND_CUES, null, 2));
const shown = SOUND_CUES.filter((c) => c.kind !== "key");
for (const c of shown) console.log(`${String(c.frame).padStart(4)}  ${c.t.toFixed(2)}s  ${c.kind.padEnd(13)} ${c.desc}`);
console.log(`\n${SOUND_CUES.length} cues (${SOUND_CUES.length - shown.length} key clicks not listed) → public/audio/sfx.wav`);
