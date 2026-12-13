// Authored pencil paths, all in frame pixels.

/** Map every absolute coordinate pair in a path made of M/L/C/S/Q commands. */
export const mapPath = (d: string, fn: (x: number, y: number) => [number, number]) =>
  d.replace(/(-?\d*\.?\d+)[ ,]+(-?\d*\.?\d+)/g, (_, a, b) => {
    const [x, y] = fn(parseFloat(a), parseFloat(b));
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  });

/** An open, overshooting hand-drawn ellipse around (cx, cy). */
export const ring = (cx: number, cy: number, rx: number, ry: number) =>
  mapPath("M150 14 C 95 0, 22 12, 14 48 C 8 82, 72 96, 122 92 C 172 88, 194 64, 186 38 C 180 18, 150 8, 104 10", (x, y) => [
    cx + ((x - 100) / 86) * rx,
    cy + ((y - 50) / 42) * ry,
  ]);

/** A rounded rectangle traced the way a pencil would: from the top edge, round, past the start. */
export const roundRect = (x: number, y: number, w: number, h: number, r: number) => {
  const x2 = x + w, y2 = y + h, k = r * 0.5523;
  const sx = x + w * 0.62;
  return [
    `M${sx} ${y}`,
    `L${x + r} ${y}`,
    `C${x + r - k} ${y} ${x} ${y + r - k} ${x} ${y + r}`,
    `L${x} ${y2 - r}`,
    `C${x} ${y2 - r + k} ${x + r - k} ${y2} ${x + r} ${y2}`,
    `L${x2 - r} ${y2}`,
    `C${x2 - r + k} ${y2} ${x2} ${y2 - r + k} ${x2} ${y2 - r}`,
    `L${x2} ${y + r}`,
    `C${x2} ${y + r - k} ${x2 - r + k} ${y} ${x2 - r} ${y}`,
    `L${sx - w * 0.1} ${y}`,
  ].join(" ");
};

/** The lasso: a loose ellipse around the whole chorus. */
export const LASSO = "M1080 94 C 700 70, 70 250, 70 520 C 70 790, 520 950, 960 950 C 1400 950, 1860 790, 1850 520 C 1840 260, 1400 92, 930 104";

/** Pencil question mark, drawn at (x, y) top-left, size s. */
export const qmark = (x: number, y: number, s = 1) =>
  mapPath("M0 10 C 0 -10, 52 -10, 52 16 C 52 38, 26 40, 26 66 M26 98 L26 100", (a, b) => [x + a * s, y + b * s]);

/**
 * "e-board" as monoline handwriting. Units: baseline y=0, x-height 40, ascenders 80.
 * Each letter is its own subpath so the pencil lifts between them.
 */
const EBOARD = [
  "M2 -20 L28 -21 C28 -34 19 -42 12 -40 C 2 -38 -2 -26 0 -16 C 2 -4 12 2 22 0 C 26 -1 29 -4 31 -7",
  "M42 -19 L58 -20",
  "M71 -80 C 70 -52 69 -26 69 0 M69 -20 C 73 -37 95 -44 99 -24 C 102 -8 91 2 79 0 C 73 -1 70 -4 69 -8",
  "M128 -39 C 112 -41 106 -25 108 -14 C 110 -2 124 3 132 -2 C 140 -8 142 -24 136 -33 C 133 -38 128 -40 121 -38",
  "M176 -32 C 170 -40 154 -40 150 -26 C 146 -12 154 2 166 0 C 174 -2 178 -12 178 -22 M179 -41 C 178 -26 178 -10 181 0",
  "M196 -40 C 196 -26 196 -12 196 0 M196 -23 C 200 -35 208 -42 220 -38",
  "M258 -32 C 252 -40 236 -40 232 -26 C 228 -12 236 2 248 0 C 256 -2 260 -12 260 -22 M262 -82 C 261 -52 261 -24 264 0",
];

export const eboard = (ox: number, oy: number, s: number) =>
  EBOARD.map((p) => mapPath(p, (x, y) => [ox + (x - y * 0.16) * s, oy + y * s]));
