import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
async function main() {
  for (const [slug, id] of [["ok-today", 2], ["ok-today", 12], ["dl-today", 14]] as const) {
    const t0 = Date.now();
    const r = await fetch(`http://localhost:3100/api/dashboard?today=2026-11-19`, { redirect: "manual", headers: { cookie: `${DEV_IMPERSONATE_COOKIE}=${signImpersonation(id)}`, "x-org-slug": slug } });
    const txt = await r.text();
    let out: string;
    try { const j = JSON.parse(txt); out = JSON.stringify(r.ok ? Object.fromEntries(Object.entries(j).map(([k, v]) => [k, Array.isArray(v) ? v.length : v === null ? null : typeof v === "object" ? "obj" : v])) : j); } catch { out = `${r.headers.get("location") ?? ""} ${txt.slice(0, 200)}`; }
    console.log(slug, id, r.status, Date.now() - t0, "ms", out);
  }
}
main();
