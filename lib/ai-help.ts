// ────────────────────────────────────────────────────────────────────────────
// Help-centre search for Ask Chapt: how the app works, from the articles that
// were checked against the real screens (app/help/content.ts), instead of the
// model's guess.
//
// Local and free: a small BM25-style keyword score over 49 articles, built once
// per server process. No embeddings, no vector store, no API call. The model
// gets at most two articles back, trimmed to what answers a how-to (the click
// path, who can, the steps, the warnings, the passages that match) — a few
// hundred tokens on the turns that need it, nothing on the turns that don't.
//
// Two ways in:
//   • `search_help`, a read tool the model calls for a product question.
//   • `helpPreseed`, which the chat route runs itself when the question plainly
//     reads as a how-to, so the article arrives with the question and the model
//     answers in one round instead of spending one to ask for it.
//
// The link under the answer ("Read the guide") is picked by the server from
// what this search returned, never named by the model.
// ────────────────────────────────────────────────────────────────────────────

import { ARTICLES, type Article, type Block } from "@/app/help/content";

// ── Text ────────────────────────────────────────────────────────────────────

const STOPWORDS = new Set([
  "a", "an", "the", "and", "or", "but", "of", "to", "in", "on", "at", "for", "with", "by", "from", "into", "as",
  "is", "are", "was", "were", "be", "been", "it", "its", "this", "that", "these", "those", "there", "here",
  "i", "me", "my", "we", "us", "our", "you", "your", "they", "them", "their", "he", "she", "his", "her",
  "do", "does", "did", "can", "could", "would", "should", "will", "shall", "may", "might", "must",
  "how", "what", "where", "when", "why", "who", "which", "if", "then", "so", "not", "no", "yes",
  "have", "has", "had", "get", "got", "just", "also", "any", "some", "all", "about", "up", "out",
  "want", "need", "way", "thing", "things", "someone", "somebody", "something", "make", "go", "see", "find",
  "mean", "means", "myself", "ourselves", "chapter", "org", "organization", "club", "group", "app", "chaptos", "chapt", "ask", "please", "tell", "show", "help",
]);

/** Crude English stem: enough that invite/invites/inviting/invited meet. */
export function stem(w: string): string {
  let s = w;
  if (s.length > 4 && s.endsWith("ies")) s = s.slice(0, -3) + "y";
  else if (s.length > 4 && /(sh|ch|x|ss)es$/.test(s)) s = s.slice(0, -2);
  else if (s.length > 3 && s.endsWith("s") && !s.endsWith("ss")) s = s.slice(0, -1);
  if (s.length > 5 && s.endsWith("ing")) s = s.slice(0, -3);
  else if (s.length > 4 && s.endsWith("ed")) s = s.slice(0, -2);
  if (s.length > 3 && s.endsWith("e")) s = s.slice(0, -1);
  return s;
}

/** Inline markup out ([label](/x) → label, **b** → b), lowercased, stemmed, stopwords dropped. */
export function tokens(text: string): string[] {
  return plain(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter(w => w.length > 1 && !STOPWORDS.has(w))
    .map(stem);
}

/** Article markup → readable text. Keeps **bold**: those are the real button labels. */
function plain(t: string): string {
  return t.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/`([^`]+)`/g, "$1");
}

/** The org's own words for things are the user's words too. */
const SYNONYMS: Record<string, string[]> = {
  brother: ["member"], brotherhood: ["member"], sister: ["member"], roster: ["member"],
  kick: ["remov"], boot: ["remov"], delet: ["remov"],
  money: ["treasury"], finance: ["treasury"], budget: ["treasury"],
  semester: ["term"], quarter: ["term"],
  officer: ["role"], position: ["role"], permission: ["role"],
  meeting: ["minut"], minut: ["meeting"],
  calendar: ["event"], deadlin: ["task"], poll: ["task"],
  rename: ["vocabulary"], terminology: ["vocabulary"],
  logo: ["icon"], instagram: ["media"], pric: ["cost"], pay: ["billing"],
};

// ── Index ───────────────────────────────────────────────────────────────────

type Field = "title" | "keywords" | "blurb" | "lede" | "body";
const WEIGHT: Record<Field, number> = { title: 4, keywords: 3, blurb: 2, lede: 1.5, body: 1 };

interface Doc {
  article: Article;
  tf: Record<Field, Map<string, number>>;
  /** Multi-word keywords, stemmed and space-joined, for a phrase bonus. */
  phrases: string[];
}

function count(words: string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const w of words) m.set(w, (m.get(w) ?? 0) + 1);
  return m;
}

function blockText(b: Block): string {
  switch (b.k) {
    case "p": case "h": return b.t;
    case "steps": case "list": return b.items.join(" ");
    case "note": return `${b.h} ${b.t}`;
    case "table": return b.rows.map(r => r.join(" ")).join(" ");
    case "where": return b.path.join(" ");
  }
}

let INDEX: { docs: Doc[]; idf: Map<string, number> } | null = null;

function index() {
  if (INDEX) return INDEX;
  const docs: Doc[] = ARTICLES.map(a => ({
    article: a,
    tf: {
      title: count(tokens(`${a.title} ${a.hi ?? ""}`)),
      keywords: count(a.keywords.flatMap(tokens)),
      blurb: count(tokens(a.blurb)),
      lede: count(tokens(`${a.lede} ${a.who}`)),
      body: count(a.body.flatMap(b => tokens(blockText(b)))),
    },
    phrases: a.keywords.map(k => tokens(k).join(" ")).filter(p => p.includes(" ")),
  }));
  const df = new Map<string, number>();
  for (const d of docs) {
    const seen = new Set<string>();
    for (const f of Object.values(d.tf)) for (const w of f.keys()) seen.add(w);
    for (const w of seen) df.set(w, (df.get(w) ?? 0) + 1);
  }
  const n = docs.length;
  const idf = new Map<string, number>();
  for (const [w, c] of df) idf.set(w, Math.log(1 + (n - c + 0.5) / (c + 0.5)));
  INDEX = { docs, idf };
  return INDEX;
}

// ── Search ──────────────────────────────────────────────────────────────────

export interface HelpScore {
  slug: string;
  score: number;
  /** Share of the question's words the article has anywhere, 0–1. */
  coverage: number;
  /** The same, counting only what the article is about (title, keywords, blurb, lede). */
  aboutCoverage: number;
}

/** Below this the best article is a guess, and the model is better off without it. */
export const MIN_SCORE = 3;
/** A second article only rides along when it's nearly as good as the first. */
const SECOND_RATIO = 0.7;

/** Pure: articles ranked for a query, best first, with their scores. Exported for tests. */
export function rankHelp(query: string): HelpScore[] {
  const { docs, idf } = index();
  const base = [...new Set(tokens(query))];
  if (base.length === 0) return [];
  // Synonyms count, at half weight, and never twice for a word already asked.
  const terms = new Map<string, number>(base.map(t => [t, 1]));
  for (const t of base) for (const s of SYNONYMS[t] ?? []) if (!terms.has(s)) terms.set(s, 0.5);
  const joined = ` ${base.join(" ")} `;

  const scored = docs.map(d => {
    let score = 0;
    let anchored = false;
    for (const [t, tw] of terms) {
      const w = idf.get(t);
      if (!w) continue;
      for (const f of Object.keys(WEIGHT) as Field[]) {
        const tf = d.tf[f].get(t);
        if (!tf) continue;
        score += tw * w * WEIGHT[f] * (tf / (tf + 1.2));
        if (f === "title" || f === "keywords") anchored = true;
      }
    }
    for (const p of d.phrases) if (joined.includes(` ${p} `)) score += 3;
    // An article that only mentions the words in passing isn't about them, and
    // one that has every word asked beats one that has one of them a lot:
    // "delete a transaction" is about the ledger, not deleting your account.
    const has = (t: string) => (Object.keys(WEIGHT) as Field[]).some(f => d.tf[f].has(t) || (SYNONYMS[t] ?? []).some(s => d.tf[f].has(s)));
    const inHead = (t: string) => d.tf.title.has(t) || d.tf.keywords.has(t);
    const coverage = base.filter(has).length / base.length;
    const about = (t: string) => (["title", "keywords", "blurb", "lede"] as Field[]).some(f => d.tf[f].has(t) || (SYNONYMS[t] ?? []).some(s => d.tf[f].has(s)));
    const aboutCoverage = base.filter(about).length / base.length;
    const headCoverage = base.filter(inHead).length / base.length;
    score *= (0.4 + 0.6 * coverage) * (1 + 0.3 * headCoverage);
    return { slug: d.article.slug, score: anchored ? score : score * 0.5, coverage, aboutCoverage };
  });
  return scored.filter(s => s.score > 0).sort((a, b) => b.score - a.score);
}

/** The articles worth sending: the best, and a close second. */
export function pickHelp(query: string): { articles: Article[]; sure: boolean; about: number } {
  const ranked = rankHelp(query);
  if (!ranked.length || ranked[0].score < MIN_SCORE) return { articles: [], sure: false, about: 0 };
  const picks = [ranked[0]];
  if (ranked[1] && ranked[1].score >= ranked[0].score * SECOND_RATIO) picks.push(ranked[1]);
  return { articles: picks.map(p => ARTICLES.find(a => a.slug === p.slug)!), sure: ranked[0].aboutCoverage === 1, about: ranked[0].aboutCoverage };
}

// ── What the model sees ─────────────────────────────────────────────────────

export interface HelpHit {
  slug: string;
  title: string;
  /** Who can do it — the article's "Who can" fact. */
  who: string;
  /** The click path, when the article has one ("Settings › Operations › Thresholds"). */
  where?: string;
  summary: string;
  steps?: string[];
  /** The passages that best match the question, plus any warning notes. */
  points: string[];
}

export interface HelpResult {
  articles: HelpHit[];
  /**
   * The best article has every word the question asked: confident enough to
   * link under the answer. Without it the model still reads the articles, but
   * no "Read the guide" link goes out ("delete a transaction" is not answered
   * by the article on deleting your account).
   */
  sure?: true;
  /** For the model when nothing matched well enough. */
  hint?: string;
  /** Preseed only: the how-to playbooks the question fits (the chat route adds these). */
  playbooks?: string[];
  /** Preseed only: what to do with them. */
  note?: string;
}

const MAX_POINTS = 4;
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** Pure: an article trimmed to what answers a how-to, passages ranked by the query. */
export function trimArticle(a: Article, query: string): HelpHit {
  const q = new Set(tokens(query));
  const where = a.body.find((b): b is Extract<Block, { k: "where" }> => b.k === "where");
  // Every steps block: an article can hold several how-tos (Polls and Tasks).
  const stepItems = a.body.flatMap(b => (b.k === "steps" ? b.items : []));

  const passages: Array<{ text: string; score: number }> = [];
  for (const b of a.body) {
    if (b.k === "p") passages.push({ text: b.t, score: 0 });
    else if (b.k === "list") for (const it of b.items) passages.push({ text: it, score: 0 });
    else if (b.k === "note") passages.push({ text: `${b.h}: ${b.t}`, score: b.tone === "warn" || b.tone === "flag" ? 0.5 : 0 });
    else if (b.k === "table") for (const [k, v] of b.rows) passages.push({ text: `${k}: ${v}`, score: 0 });
  }
  for (const p of passages) p.score += tokens(p.text).filter(t => q.has(t)).length;
  const points = passages
    .filter(p => p.score > 0)
    .sort((x, y) => y.score - x.score)
    .slice(0, MAX_POINTS)
    .map(p => clip(plain(p.text), 320));

  return {
    slug: a.slug,
    title: a.title,
    who: a.who,
    ...(where ? { where: where.path.join(" › ") } : {}),
    summary: clip(plain(a.lede), 400),
    ...(stepItems.length ? { steps: stepItems.slice(0, 10).map(s => clip(plain(s), 220)) } : {}),
    points,
  };
}

/** The search_help tool. */
export function searchHelp(query: string): HelpResult {
  const { articles: picks, sure } = pickHelp(query);
  if (!picks.length) {
    return { articles: [], hint: "No help article covers this. Answer only from what you are sure exists in the app, or say you're not sure and point to the closest page." };
  }
  return { articles: picks.map(a => trimArticle(a, query)), ...(sure ? { sure: true as const } : {}) };
}

// ── Preseed: the how-to the route answers for the model ─────────────────────

// Reads as a question about using the app, not about the chapter's records.
// "How do I add a role", "can members see dues", "what does the at-risk flag
// mean". Questions about records ("how many…", "who…", "when is…") don't match.
const HOWTO = /^(how (do|can|would|should|to)\b|how does\b|where (do|can|would|should) (i|we)\b|can (i|we|members|officers|admins|everyone|people|anyone)\b|is (it|there) (a way|possible)\b|what (does|do|is|are) (the )?[a-z -]{2,40} (mean|do|for)\b|what happens (if|when)\b|why (can t|cant|can not|cannot|don t|dont|isn t|is not)\b|who can\b)/;

/** Pure: should the route run the help search before the model sees the question? */
export function looksLikeHowTo(question: string): boolean {
  const q = question.toLowerCase().replace(/[^a-z0-9 -]+/g, " ").replace(/\s+/g, " ").trim();
  return HOWTO.test(q);
}

/**
 * For the chat route: the help result to hand the model with the question, or
 * null when the question isn't a how-to or nothing matches well. A null costs
 * nothing — the model can still call search_help itself.
 */
export function helpPreseed(question: string): { args: { query: string }; result: HelpResult } | null {
  if (!looksLikeHowTo(question)) return null;
  // Spent without being asked for, so it has to fit: most of what the question
  // says must be what the article is about. "How do I bake bread" shares one
  // word with the bake-sale article and gets nothing.
  if (pickHelp(question).about < PRESEED_ABOUT) return null;
  const result = searchHelp(question);
  return result.articles.length ? { args: { query: question }, result } : null;
}

/** Share of the question's words the best article must be about for a preseed. */
const PRESEED_ABOUT = 0.6;

/** The article a turn's help reads point to, for the link under the answer. */
export function guideFor(result: unknown): { slug: string; title: string; path: string } | null {
  const r = result as HelpResult | null;
  if (!r?.sure) return null;
  const a = r.articles?.[0];
  if (!a || typeof a.slug !== "string" || !ARTICLES.some(x => x.slug === a.slug)) return null;
  return { slug: a.slug, title: a.title, path: `/help/${a.slug}` };
}

/** The Guide link for an article named by the server (a playbook's own article). */
export function guideForSlug(slug: string | null | undefined): { slug: string; title: string; path: string } | null {
  const a = slug ? ARTICLES.find(x => x.slug === slug) : undefined;
  return a ? { slug: a.slug, title: a.title, path: `/help/${a.slug}` } : null;
}
