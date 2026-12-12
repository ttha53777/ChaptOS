import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const r = await fetch("http://localhost:3100/api/auth/me", { headers: { cookie: `${DEV_IMPERSONATE_COOKIE}=${signImpersonation(Number(process.argv[2] ?? 2))}` } });
const j = await r.json() as { org?: { slug?: string; enabledWorkflows?: string[] }; name?: string };
console.log(r.status, j.org?.slug, j.name, (j.org?.enabledWorkflows ?? []).join(","));
