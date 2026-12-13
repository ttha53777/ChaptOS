// ─────────────────────────────────────────────────────────────────────────────
// THEME: every design token in the film.
//
// Colours come from the app's paper palette (app/paper-aesthetic.css, light
// mode). Shapes and type come from the Ask Chapt paper skin
// (app/paper-chat.css, app/paper-chat-kit.css, app/components/chat/working-line.css).
// Each film value is the real CSS value × FILM_SCALE unless a comment says
// otherwise. The few exceptions keep small labels legible on a phone.
// ─────────────────────────────────────────────────────────────────────────────

/** Real CSS px → film px. The brief asks for ~2x. Small labels need a bit more to stay ≥ ~30px. */
export const FILM_SCALE = 2.4;
export const px = (cssPx: number) => Math.round(cssPx * FILM_SCALE * 10) / 10;

export const C = {
  // Surfaces
  paper: "#FFFCF6",
  paper2: "#FBF5EA",
  card: "#FFFFFF",
  card2: "#FBF5EA",
  card3: "#F4ECDD",
  // Ink
  ink: "#26211B",
  inkSoft: "#544A3F",
  muted: "#8A7F71",
  faint: "#998D7C",
  // Rules
  line: "#EBE1CF",
  lineSoft: "#F4ECDD",
  lineMed: "#DCD0B9",
  // Pastels: base / soft / ink / border (--pp-*)
  peach: "#FFD5C4", peachSoft: "#FFEDE5", peachInk: "#C9542D", peachBd: "#F8D2C2",
  sky: "#CFE2FF", skySoft: "#EAF2FF", skyInk: "#2A66C7", skyBd: "#CCDFFB",
  mint: "#C7EFDA", mintSoft: "#E6F8EF", mintInk: "#1B815B", mintBd: "#BDE7D2",
  butter: "#FFE5A0", butterSoft: "#FFF6DC", butterInk: "#9C6B08", butterBd: "#F4DFA6",
  lilac: "#E1D8FF", lilacSoft: "#F1EDFF", lilacInk: "#6244CC", lilacBd: "#DCD2FB",
  rose: "#FFD6E6", roseSoft: "#FFEDF4", roseInk: "#C23C77", roseBd: "#F8CEE0",
  noteInk: "#26211B",
  markOpacity: 0.85, // --pp-mark-op: the highlighter swipe
  // The 2am phone (collapse scene only)
  night: "#07080C",
  nightGlow: "#1B2340",
  bannerGlass: "rgba(245,245,250,0.80)",
  bannerText: "#111114",
  bannerMuted: "rgba(17,17,20,0.55)",
  imessage: "#34C759",
  // Morning handoff
  sun: "#FFD89A",
  sunCore: "#FFF4DA",
} as const;

export const FONT = {
  /** --font-fraunces: the paper skin's editorial serif (titles, verdicts, writ names). */
  serif: "Fraunces, Georgia, serif",
  /** --font-geist-sans: all UI text. */
  sans: "Geist, -apple-system, Helvetica, sans-serif",
  /** --font-geist-mono / --mono: kickers, figures, stamps. */
  mono: "'Geist Mono', ui-monospace, monospace",
  /** iOS banner text (system face stand-in). */
  ios: "Geist, -apple-system, Helvetica, sans-serif",
} as const;

/** Motion curves, same as the app's CSS (paper-aesthetic.css). */
export const EASE = {
  spring: [0.16, 0.9, 0.3, 1.02] as const, // --pp-ease-spring
  out: [0.22, 0.72, 0.24, 1] as const, // --pp-ease-out
};

/** Frame geometry (1080×1920). Keep key content out of the bottom 20% and right 12%. */
export const FRAME = {
  W: 1080,
  H: 1920,
  safeBottom: 1536, // 80% of the height
  safeRight: 950, // 88% of the width
};

/**
 * The Ask Chapt sheet: the paper card the spotlight draws (white, ink border,
 * hard lilac shadow: `.cs-spot`). Centred slightly left of the frame so the
 * right 12% stays clear.
 */
export const SHEET = {
  x: 64,
  y: 196,
  w: 872,
  h: 1300, // bottom edge at y = 1496 (safe line 1536)
  radius: px(20),
  border: 3, // 1.5px × 2: a 1.5px hairline at 2.4x reads too heavy, so it's held at 3
  shadow: px(5), // `box-shadow: 5px 5px 0 var(--pp-lilac)`
  padX: 44,
  barH: 112, // `.cs-bar` 11px 14px padding + 30px mark
} as const;

/** The composer (`.cs-dock .composer`, paper). Its position is the locked anchor for every match cut. */
export const COMPOSER = {
  h: 128,
  radius: px(14),
  padL: px(15),
  send: px(36) - 10, // the 36px ink send button (held a touch smaller so the field reads as the hero)
  sendRadius: px(10),
  text: 38, // textarea 14.5px → 38 (2.6x: the prompt is the hero)
  /** Composer's top edge inside the sheet. */
  top: SHEET.h - 44 - 128,
} as const;

/** Thread type sizes (film px). */
export const TYPE = {
  bubble: 37, // .msg.user 13.5px
  who: 30, // .who 9px mono caps: raised to stay legible
  status: 34, // .wl-roll 13.5px 600
  statusDone: 31, // settled line 12.5px
  chip: 31, // .wl-chip 12px: raised to stay legible
  verdict: 44, // .verdict 18.5px Fraunces 500
  rowTitle: 37,
  rowSub: 31,
  quote: 39, // .qt blockquote 16.5px Fraunces 500
  kicker: 28, // .shp-kicker 9.9px mono caps: raised to stay legible
  writTitle: 40, // .writ .what 16px Fraunces 600
  writKey: 31, // .wrow .wk 12.5px
  writVal: 35, // .wrow .wv 14px
  button: 34, // .wbtn 13px 600
  slipTitle: 34,
  slipBody: 31,
  asker: 34,
} as const;
