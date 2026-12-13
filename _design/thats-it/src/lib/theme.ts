// ChaptOS paper tokens (app/create/create-paper.css, ivory) and the product's own three faces:
// Bricolage Grotesque (display), Inter (UI), IBM Plex Mono (figures + kickers). Caveat is only the
// doodle world's handwriting. Flat paper, no gradients — grain is the only texture.
import { staticFile } from "remotion";

export const C = {
  paper: "#FFFCF6", paper2: "#FBF5EA", paper3: "#F4ECDD", card: "#FFFFFF",
  ink: "#26211B", ink2: "#544A3F", ink3: "#8A7F71",
  line: "#EBE1CF", line2: "#DCD0B9",
  peach: "#FFD5C4", peachS: "#FFEDE5", peachInk: "#C9542D", peachBd: "#F8D2C2",
  sky: "#CFE2FF", skyS: "#EAF2FF", skyInk: "#2A66C7", skyBd: "#CCDFFB",
  mint: "#C7EFDA", mintS: "#E6F8EF", mintInk: "#1B815B", mintBd: "#BDE7D2",
  butter: "#FFE5A0", butterS: "#FFF6DC", butterInk: "#9C6B08", butterBd: "#F4DFA6",
  lilac: "#E1D8FF", lilacS: "#F1EDFF", lilacInk: "#6244CC", lilacBd: "#DCD2FB",
  rose: "#FFD6E6", roseS: "#FFEDF4", roseInk: "#C23C77", roseBd: "#F8CEE0",
};
export type Tone = "peach" | "sky" | "mint" | "butter" | "lilac" | "rose";
export const tone = (t: Tone) => ({
  fill: C[t], soft: C[`${t}S` as keyof typeof C], ink: C[`${t}Ink` as keyof typeof C], bd: C[`${t}Bd` as keyof typeof C],
});

export const F = {
  display: "'Bricolage Grotesque', Inter, sans-serif",
  ui: "Inter, system-ui, sans-serif",
  mono: "'IBM Plex Mono', ui-monospace, monospace",
  hand: "Caveat, 'Bricolage Grotesque', cursive",
};

const FACES: [string, string, string][] = [
  ["Bricolage Grotesque", "fonts/BricolageGrotesque-200-800.woff2", "200 800"],
  ["Inter", "fonts/Inter-400-800.woff2", "400 800"],
  ["IBM Plex Mono", "fonts/IBMPlexMono-400.woff2", "400"],
  ["IBM Plex Mono", "fonts/IBMPlexMono-500.woff2", "500"],
  ["IBM Plex Mono", "fonts/IBMPlexMono-600.woff2", "600"],
  ["Caveat", "fonts/Caveat-latin.woff2", "500 700"],
];

let fontsP: Promise<void> | null = null;
/** Loads every face once; resolves when they're usable. */
export function fontsReady(): Promise<void> {
  if (fontsP) return fontsP;
  fontsP = Promise.all(
    FACES.map(([family, file, weight]) => {
      const ff = new FontFace(family, `url(${staticFile(file)}) format('woff2')`, { weight, display: "block" });
      return ff.load().then((x) => { document.fonts.add(x); });
    }),
  ).then(() => document.fonts.ready).then(() => undefined);
  return fontsP;
}

const mctx = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
/** Exact text width (fonts are loaded before any scene renders). letterSpacing in em. */
export function measure(text: string, family: string, size: number, weight = 600, letterSpacingEm = 0): number {
  if (!mctx) return text.length * size * 0.5;
  mctx.font = `${weight} ${size}px ${family}`;
  return mctx.measureText(text).width + letterSpacingEm * size * text.length;
}

// The app's paper UI, scoped to .ui and authored at app size (1rem = 16px) — values lifted from
// create-paper.css and welcome-tour.css. Scenes scale these up as whole objects.
export const UI_CSS = `
.ui{--paper:${C.paper};--paper-2:${C.paper2};--paper-3:${C.paper3};--card:#fff;--ink:${C.ink};--ink-2:${C.ink2};--ink-3:${C.ink3};
  --line:${C.line};--line-2:${C.line2};
  --peach:${C.peach};--peach-soft:${C.peachS};--peach-ink:${C.peachInk};--peach-bd:${C.peachBd};
  --sky:${C.sky};--sky-soft:${C.skyS};--sky-ink:${C.skyInk};--sky-bd:${C.skyBd};
  --mint:${C.mint};--mint-soft:${C.mintS};--mint-ink:${C.mintInk};--mint-bd:${C.mintBd};
  --butter:${C.butter};--butter-soft:${C.butterS};--butter-ink:${C.butterInk};--butter-bd:${C.butterBd};
  --lilac:${C.lilac};--lilac-soft:${C.lilacS};--lilac-ink:${C.lilacInk};--lilac-bd:${C.lilacBd};
  --rose:${C.rose};--rose-soft:${C.roseS};--rose-ink:${C.roseInk};--rose-bd:${C.roseBd};
  --sh-1:0 1px 2px rgba(38,33,27,.05), 0 3px 10px rgba(38,33,27,.045);
  --sh-2:0 1px 2px rgba(38,33,27,.05), 0 10px 26px -8px rgba(38,33,27,.14);
  --sh-3:0 2px 4px rgba(38,33,27,.05), 0 26px 60px -18px rgba(38,33,27,.22);
  font-family:${F.ui};font-size:15px;line-height:1.55;letter-spacing:-.005em;color:var(--ink);-webkit-font-smoothing:antialiased}
.ui *{box-sizing:border-box}
.ui p,.ui h1,.ui h2,.ui h3,.ui h6{margin:0}
.ui .ic{width:18px;height:18px;flex:none;display:block}
.ui .kick{display:inline-flex;align-items:center;gap:9px;font-family:${F.mono};font-size:.7rem;letter-spacing:.09em;text-transform:uppercase;color:var(--ink-3);font-weight:600}
.ui .kick .chip{padding:2px 9px;border-radius:999px;background:var(--card);border:1.5px solid var(--line-2);color:var(--ink-2);letter-spacing:.06em}
.ui .q{font-family:${F.display};font-weight:600;letter-spacing:-.034em;line-height:1.05;font-size:2.1rem}
.ui .hi{position:relative;white-space:nowrap;z-index:0}
.ui .hi i{position:absolute;z-index:-1;left:-.12em;right:-.12em;bottom:.04em;height:.5em;background:var(--mark,var(--butter));border-radius:.4em .55em .38em .6em;transform-origin:left center;opacity:.85}
.ui .namein{font-family:${F.display};font-weight:600;font-size:2.9rem;letter-spacing:-.035em;color:var(--ink);white-space:nowrap;line-height:1.15}
.ui .slugline{font-family:${F.mono};font-size:.78rem;color:var(--ink-3)}
.ui .slugline b{color:var(--ink);font-weight:600}
.ui .slugline .res{display:inline-flex;align-items:center;gap:5px;margin-left:6px;color:var(--mint-ink)}
.ui .mark{width:66px;height:66px;border-radius:19px;display:grid;place-items:center;background:var(--mk,var(--butter));color:var(--ink);border:2px solid var(--ink);
  font-family:${F.display};font-weight:700;font-size:1.45rem;letter-spacing:-.04em;box-shadow:3px 3px 0 var(--mks,var(--peach))}
.ui .btn{--hs:var(--lilac);display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:10px 17px;border-radius:999px;border:1.5px solid var(--ink);
  background:var(--ink);color:var(--paper);font-weight:600;font-size:.88rem;letter-spacing:-.01em;box-shadow:2.5px 2.5px 0 var(--hs);white-space:nowrap}
.ui .btn--lg{padding:13px 22px;font-size:.95rem}
.ui .btn .ic{width:15px;height:15px}
.ui .note{font-size:.8rem;color:var(--ink-3)}
.ui kbd{font-family:${F.mono};font-size:.7rem;padding:1px 6px;border-radius:6px;border:1.5px solid var(--line-2);background:var(--card);color:var(--ink-2)}
/* conversation */
.ui .msg{display:grid;grid-template-columns:32px minmax(0,1fr);gap:11px;align-items:start}
.ui .chapt{width:32px;height:32px;border-radius:10px;display:grid;place-items:center;background:var(--lilac-soft);border:1.5px solid var(--lilac-bd);color:var(--lilac-ink);transform:rotate(-4deg)}
.ui .chapt .ic{width:15px;height:15px}
.ui .msg.q p{font-family:${F.display};font-weight:500;font-size:1.2rem;letter-spacing:-.02em;line-height:1.35;color:var(--ink);padding-top:3px}
.ui .msg.q p em{font-style:normal;font-weight:600}
.ui .msg.bot p{font-size:.94rem;color:var(--ink-2);line-height:1.5;padding-top:5px}
.ui .msg.bot p b{color:var(--ink);font-weight:600}
.ui .me{display:flex;justify-content:flex-end}
.ui .me p{max-width:300px;padding:8px 14px 9px;border-radius:5px 13px 7px 12px;background:var(--butter);color:var(--ink);box-shadow:var(--sh-1);font-size:.92rem;font-weight:550;line-height:1.4}
.ui .opts{display:flex;flex-wrap:wrap;gap:8px}
.ui .opt{--hs:var(--lilac);display:inline-flex;align-items:center;gap:7px;padding:8px 14px;border-radius:999px;border:1.5px solid var(--ink);background:var(--card);color:var(--ink);
  font-size:.86rem;font-weight:600;box-shadow:2px 2px 0 var(--hs);white-space:nowrap}
.ui .opt.soft{border-color:var(--line-2);box-shadow:none;color:var(--ink-2);font-weight:550}
.ui .opt .tsm{font-family:${F.mono};font-size:.62rem;color:var(--ink-3);font-weight:500;margin-left:2px}
.ui .act{position:relative;display:grid;grid-template-columns:34px minmax(0,1fr) 20px;gap:11px;align-items:center;padding:11px 12px;text-align:left;
  border-radius:16px;border:1.5px solid var(--line-2);background:var(--card);color:var(--ink-2);font-size:.88rem;font-weight:550}
.ui .act .tile{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:var(--p-bg);border:1.5px solid var(--p-bd);color:var(--p-fg)}
.ui .act .tile .ic{width:17px;height:17px}
.ui .act .bx{width:20px;height:20px;border-radius:6px;border:1.5px solid var(--line-2);display:grid;place-items:center;color:transparent}
.ui .act .bx .ic{width:12px;height:12px}
.ui .act.on{border-color:var(--ink);background:var(--p-bg);color:var(--ink);box-shadow:3px 3px 0 var(--p-hs)}
.ui .act.on .bx{background:var(--ink);border-color:var(--ink);color:var(--paper)}
.ui .act .to{display:inline-flex;align-items:center;gap:4px;margin-top:3px;padding:1px 6px;border-radius:6px;border:1px solid var(--p-bd);background:var(--card);font-family:${F.mono};font-size:.6rem;font-weight:500;color:var(--p-fg)}
.ui .act .to .ic{width:9px;height:9px}
.ui .t-peach{--p-bg:var(--peach-soft);--p-fg:var(--peach-ink);--p-bd:var(--peach-bd);--p-hs:var(--peach)}
.ui .t-sky{--p-bg:var(--sky-soft);--p-fg:var(--sky-ink);--p-bd:var(--sky-bd);--p-hs:var(--sky)}
.ui .t-mint{--p-bg:var(--mint-soft);--p-fg:var(--mint-ink);--p-bd:var(--mint-bd);--p-hs:var(--mint)}
.ui .t-butter{--p-bg:var(--butter-soft);--p-fg:var(--butter-ink);--p-bd:var(--butter-bd);--p-hs:var(--butter)}
.ui .t-lilac{--p-bg:var(--lilac-soft);--p-fg:var(--lilac-ink);--p-bd:var(--lilac-bd);--p-hs:var(--lilac)}
.ui .t-rose{--p-bg:var(--rose-soft);--p-fg:var(--rose-ink);--p-bd:var(--rose-bd);--p-hs:var(--rose)}
/* charter */
.ui .charter{position:relative;background:var(--card);border:1.5px solid var(--ink);border-radius:6px 18px 10px 16px;box-shadow:5px 5px 0 var(--butter);overflow:hidden}
.ui .charter .holes{position:absolute;left:16px;top:0;bottom:0;width:16px;z-index:1}
.ui .charter .holes i{position:absolute;left:2px;width:12px;height:12px;border-radius:50%;background:var(--paper-3);border:1px solid var(--line-2)}
.ui .charter .margin{position:absolute;left:42px;top:0;bottom:0;width:1.5px;background:var(--rose);opacity:.55}
.ui .ch-hd{position:relative;padding:16px 18px 14px 58px;border-bottom:1.5px solid var(--line)}
.ui .ch-k{display:flex;align-items:center;gap:8px;font-family:${F.mono};font-size:.6rem;font-weight:600;letter-spacing:.13em;text-transform:uppercase;color:var(--ink-3)}
.ui .ch-k .st{margin-left:auto;padding:1px 7px;border-radius:6px;border:1px dashed var(--line-2)}
.ui .ch-k .st.ok{border-style:solid;border-color:var(--mint-bd);background:var(--mint-soft);color:var(--mint-ink)}
.ui .ch-org{margin-top:12px;display:flex;align-items:center;gap:13px;min-width:0}
.ui .ch-org .mark{width:46px;height:46px;border-radius:14px;font-size:1rem;box-shadow:2px 2px 0 var(--mks,var(--peach))}
.ui .ch-org b{display:block;font-family:${F.display};font-weight:600;font-size:1.3rem;letter-spacing:-.03em;line-height:1.1}
.ui .ch-org small{display:block;margin-top:2px;font-family:${F.mono};font-size:.68rem;color:var(--ink-3)}
.ui .ch-sec{position:relative;padding:13px 18px 14px 58px;border-bottom:1px dashed var(--line-2)}
.ui .ch-sec h6{display:flex;align-items:center;gap:8px;margin:0 0 8px;font-family:${F.mono};font-size:.6rem;font-weight:600;letter-spacing:.13em;text-transform:uppercase;color:var(--ink-3)}
.ui .ch-sec h6 i{font-style:normal;margin-left:auto;letter-spacing:.04em}
.ui .ch-sec h6 span{position:relative;z-index:0}
.ui .ch-sec h6 span u{position:absolute;z-index:-1;left:-4px;right:-4px;bottom:0;height:.75em;background:var(--butter);border-radius:3px;transform-origin:left}
.ui .chips{display:flex;flex-wrap:wrap;gap:6px}
.ui .chip{display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:999px;border:1.5px solid var(--line-2);background:var(--card);font-size:.76rem;font-weight:550;color:var(--ink-2);white-space:nowrap}
.ui .chip .ic{width:12px;height:12px;color:var(--ink-3)}
.ui .chip.lock{background:var(--paper-2);border-color:var(--line)}
.ui .chip.pin{background:var(--p-bg);border-color:var(--p-bd);color:var(--ink)}
.ui .chip.pin .ic{color:var(--p-fg)}
.ui .words{font-size:.86rem;color:var(--ink-2);line-height:1.65}
.ui .words b{color:var(--ink);font-weight:600;padding:0 2px;box-shadow:inset 0 -.5em 0 rgba(255,229,160,.7)}
.ui .seatln{display:grid;grid-template-columns:10px minmax(0,1fr) auto;gap:9px;align-items:center;padding:4px 0;font-size:.84rem}
.ui .seatln .sw2{width:10px;height:10px;border-radius:3px;background:var(--sc);border:1.5px solid var(--ink);transform:rotate(-8deg)}
.ui .seatln b{font-weight:600}
.ui .seatln small{font-family:${F.mono};font-size:.66rem;color:var(--ink-3)}
.ui .ch-ft{position:relative;padding:14px 18px 16px 58px;border-top:1.5px solid var(--line);background:var(--paper-2);display:flex;align-items:flex-end;gap:12px}
.ui .sig{flex:1;min-width:0}
.ui .sig .ln{display:block;font-family:${F.display};font-style:italic;font-weight:500;font-size:1.05rem;letter-spacing:-.01em;color:var(--ink);padding:0 2px 3px;border-bottom:1.5px solid var(--ink-3);min-height:1.6em}
.ui .sig small{display:block;margin-top:4px;font-family:${F.mono};font-size:.6rem;letter-spacing:.1em;text-transform:uppercase;color:var(--ink-3)}
.ui .ch-ft .date{font-family:${F.mono};font-size:.68rem;color:var(--ink-3);text-align:right;white-space:nowrap}
.ui .stamp{position:absolute;z-index:3;padding:9px 14px 8px;border:3px solid var(--rose-ink);border-radius:10px;color:var(--rose-ink);font-family:${F.mono};text-transform:uppercase;text-align:center;line-height:1.1;
  background:rgba(255,237,244,.4);box-shadow:inset 0 0 0 2px #fff, inset 0 0 0 3.5px var(--rose-ink);mix-blend-mode:multiply}
.ui .stamp b{display:block;font-size:1.22rem;font-weight:700;letter-spacing:.14em}
.ui .stamp small{display:block;font-size:.58rem;font-weight:600;letter-spacing:.12em;margin-top:3px}
/* sign-in ticket */
.ui .ticket{position:relative;width:460px;background:var(--card);border:1.5px solid var(--ink);border-radius:20px;box-shadow:6px 6px 0 var(--lilac)}
.ui .tk-top{padding:28px 28px 22px;text-align:center}
.ui .tk-top .mark{margin:0 auto;width:62px;height:62px;font-size:1.3rem}
.ui .tk-top .ch-k{justify-content:center;margin-top:16px}
.ui .tk-top h2{margin-top:8px;font-family:${F.display};font-weight:600;font-size:1.75rem;letter-spacing:-.034em;line-height:1.1}
.ui .tk-top p{margin-top:8px;font-size:.92rem;color:var(--ink-2)}
.ui .perf{position:relative;height:0;border-top:2px dashed var(--line-2);margin:0 18px}
.ui .perf i{position:absolute;top:-12px;width:22px;height:22px;border-radius:50%;background:var(--paper);border:1.5px solid var(--ink)}
.ui .tk-b{padding:22px 28px 24px;display:grid;gap:12px}
.ui .agree{position:relative;display:flex;gap:11px;align-items:flex-start;padding:12px 13px;border-radius:12px;background:var(--butter-soft);border:1.5px solid var(--butter-bd);font-size:.82rem;line-height:1.5;color:var(--ink-2);text-align:left}
.ui .agree.on{background:var(--mint-soft);border-color:var(--mint-bd)}
.ui .agree-box{flex:none;width:20px;height:20px;margin-top:1px;border-radius:6px;border:1.5px solid var(--ink);background:var(--card);display:grid;place-items:center;color:var(--paper)}
.ui .agree.on .agree-box{background:var(--ink)}
.ui .agree-box .ic{width:13px;height:13px}
.ui .agree b{color:var(--ink);font-weight:600}
.ui .agree u{color:var(--ink);text-decoration:underline;text-decoration-color:var(--line-2)}
.ui .gbtn{display:flex;align-items:center;justify-content:center;gap:11px;width:100%;padding:12px 18px;border-radius:999px;border:1.5px solid var(--ink);background:#fff;color:var(--ink);font-weight:600;font-size:.95rem;box-shadow:3px 3px 0 var(--sky)}
.ui .gbtn svg{width:18px;height:18px}
.ui .fine{font-size:.76rem;color:var(--ink-3);text-align:center;line-height:1.5}
.ui .price{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));border:1.5px solid var(--line);border-radius:12px;overflow:hidden}
.ui .price div{padding:9px 12px;font-size:.78rem;color:var(--ink-3)}
.ui .price div + div{border-left:1.5px dashed var(--line-2)}
.ui .price b{display:block;font-family:${F.display};font-weight:600;font-size:1.05rem;color:var(--ink);letter-spacing:-.02em}
/* build */
.ui .ln2{display:flex;align-items:center;gap:10px;font-family:${F.mono};font-size:.82rem;color:var(--ink-2)}
.ui .ln2 .tk{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;border:1.5px solid var(--line-2);color:transparent;background:var(--card);flex:none}
.ui .ln2.done .tk{background:var(--mint-soft);border-color:var(--mint-bd);color:var(--mint-ink)}
.ui .ln2 .tk .ic{width:12px;height:12px}
/* welcome card + tour note (welcome-tour.css) */
.ui .wt-card{position:relative;background:var(--card);border:1.5px solid var(--ink)}
.ui .wt-welcome{width:510px;padding:30px 28px 24px;border-radius:26px;text-align:center;box-shadow:5px 5px 0 var(--butter), var(--sh-3)}
.ui .wt-tape{position:absolute;top:-12px;left:50%;width:96px;height:24px;transform:translateX(-50%) rotate(-3deg);background:var(--peach);opacity:.8;border-radius:2px}
.ui .wt-seal{position:relative;width:78px;height:78px;margin:4px auto 0;display:grid;place-items:center}
.ui .wt-k{margin-top:18px;font-family:${F.mono};font-size:.68rem;letter-spacing:.12em;font-weight:600;color:var(--ink-3)}
.ui .wt-welcome h2{font-family:${F.display};font-weight:600;font-size:2.15rem;letter-spacing:-.035em;line-height:1.06;margin-top:8px}
.ui .wt-p{margin:10px auto 0;font-size:.98rem;line-height:1.5;color:var(--ink-2);max-width:34ch}
.ui .wt-built{margin-top:22px;padding:14px 12px 12px;border-radius:18px;background:var(--paper-2);border:1.5px solid var(--line)}
.ui .wt-built .h{font-family:${F.mono};font-size:.6rem;letter-spacing:.14em;font-weight:600;color:var(--ink-3)}
.ui .wt-tags{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;margin-top:10px}
.ui .wt-tag{display:inline-flex;align-items:center;gap:7px;padding:6px 11px 6px 7px;border-radius:12px;background:var(--card);border:1.5px solid var(--p-bd);font-size:.8rem;font-weight:600}
.ui .wt-tag small{font-weight:500;color:var(--ink-3)}
.ui .wt-tag .tile{width:22px;height:22px;border-radius:7px;display:grid;place-items:center;background:var(--p-bg);color:var(--p-fg)}
.ui .wt-tag .tile .ic{width:13px;height:13px}
.ui .wt-go{margin-top:22px;display:grid;justify-items:center;gap:10px}
.ui .wt-btn{--hs:var(--peach);display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:10px 17px;border-radius:999px;border:1.5px solid var(--ink);background:var(--card);color:var(--ink);font-weight:600;font-size:.88rem;box-shadow:2.5px 2.5px 0 var(--hs);white-space:nowrap}
.ui .wt-btn.solid{background:var(--ink);color:var(--paper)}
.ui .wt-btn.lg{padding:13px 24px;font-size:.95rem}
.ui .wt-btn.sm{padding:8px 14px;font-size:.84rem}
.ui .wt-btn .ic{width:15px;height:15px}
.ui .wt-lnk{font-size:.84rem;font-weight:600;color:var(--ink-3)}
.ui .wt-note{width:350px;border-radius:22px;box-shadow:4px 4px 0 var(--mint), var(--sh-3);padding:18px 18px 16px;text-align:left}
.ui .wt-note .wt-tape{width:70px;height:20px;top:-10px;left:34px;transform:rotate(-4deg);background:var(--mint)}
.ui .wt-top{display:flex;align-items:center;gap:10px}
.ui .wt-count{font-family:${F.mono};font-size:.66rem;letter-spacing:.1em;font-weight:600;color:var(--ink-3)}
.ui .wt-bars{display:flex;gap:4px}
.ui .wt-bars i{width:16px;height:4px;border-radius:3px;background:var(--line-2)}
.ui .wt-bars i.on{background:var(--ink);width:22px}
.ui .wt-skip{margin-left:auto;font-size:.8rem;font-weight:600;color:var(--ink-3)}
.ui .wt-note h3{font-family:${F.display};font-weight:600;font-size:1.32rem;letter-spacing:-.028em;line-height:1.12;margin-top:12px}
.ui .wt-note p{font-size:.9rem;line-height:1.5;color:var(--ink-2);margin-top:6px}
.ui .wt-ill{margin-top:14px;height:104px;border-radius:16px;background:var(--paper-2);border:1.5px solid var(--line);position:relative;overflow:hidden}
.ui .wt-foot{margin-top:14px;display:flex;align-items:center;gap:8px}
/* sidebar (paper) */
.ui .sb{width:250px;background:var(--paper-2);border:1.5px solid var(--line);border-radius:22px;padding:14px 10px;box-shadow:var(--sh-2)}
.ui .sb-org{display:flex;align-items:center;gap:10px;padding:4px 6px 12px;border-bottom:1.5px solid var(--line)}
.ui .sb-org .mark{width:36px;height:36px;border-radius:11px;font-size:.85rem;box-shadow:2px 2px 0 var(--mks)}
.ui .sb-org b{display:block;font-family:${F.display};font-weight:600;font-size:1rem;letter-spacing:-.02em;line-height:1.1}
.ui .sb-org small{display:block;font-family:${F.mono};font-size:.62rem;color:var(--ink-3)}
.ui .sb-h{margin:12px 8px 4px;font-family:${F.mono};font-size:.58rem;letter-spacing:.14em;font-weight:600;color:var(--ink-3);display:flex;align-items:center;gap:7px}
.ui .sb-h::before{content:'';width:12px;height:1.5px;background:var(--line-2)}
.ui .sb-i{display:flex;align-items:center;gap:11px;padding:8px 10px;border-radius:12px;font-size:.9rem;font-weight:550;color:var(--ink-2)}
.ui .sb-i .ic{width:17px;height:17px;color:var(--ink-3)}
.ui .sb-i.on{background:var(--card);border:1.5px solid var(--ink);color:var(--ink);box-shadow:2px 2px 0 var(--butter);padding:6.5px 8.5px}
/* join band */
.ui .jr-band{width:420px;background:var(--card);border:1.5px solid var(--ink);border-radius:20px;box-shadow:4px 4px 0 var(--sky);padding:16px 16px 10px}
.ui .jr-head{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;align-items:center}
.ui .jr-ic{width:30px;height:30px;border-radius:9px;display:grid;place-items:center;background:var(--sky-soft);border:1.5px solid var(--sky-bd);color:var(--sky-ink);grid-row:span 2}
.ui .jr-ic .ic{width:16px;height:16px}
.ui .jr-title{font-family:${F.display};font-weight:600;font-size:1.15rem;letter-spacing:-.025em}
.ui .jr-sub{font-size:.76rem;color:var(--ink-3);line-height:1.35}
.ui .jr-row{display:grid;grid-template-columns:34px 1fr auto;gap:10px;align-items:center;padding:10px 2px;border-top:1px dashed var(--line-2)}
.ui .jr-row:first-of-type{margin-top:10px}
.ui .jr-av{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:.85rem;border:1.5px solid var(--ink)}
.ui .jr-name{display:block;font-weight:600;font-size:.88rem}
.ui .jr-via{display:flex;align-items:center;gap:4px;font-family:${F.mono};font-size:.62rem;color:var(--ink-3)}
.ui .jr-via .ic{width:10px;height:10px}
.ui .jr-go{display:inline-flex;align-items:center;gap:6px;padding:6px 11px;border-radius:999px;border:1.5px solid var(--ink);background:var(--ink);color:var(--paper);font-size:.74rem;font-weight:600;box-shadow:2px 2px 0 var(--mint);white-space:nowrap}
.ui .jr-go .ic{width:12px;height:12px}
.ui .jr-go.ok{background:var(--mint-soft);color:var(--mint-ink);border-color:var(--mint-bd);box-shadow:none}
`;
