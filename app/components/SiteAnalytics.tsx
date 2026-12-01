"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

// Vercel Web Analytics: cookieless visitor + page-view counts, viewed in the
// Vercel dashboard. Every URL is scrubbed before it leaves the browser:
//   - query strings and hashes dropped (auth callback codes, ?section=, etc.)
//   - /join/<token> → /join/[token]  (an invite token IS access to a request)
//   - /org/<slug>   → /org/[slug]    (which orgs exist is customer data)
//   - /fundraisers/<id> → /fundraisers/[id]
// So the dashboard reports "Treasury got 340 views", never which chapter.
function scrub(event: BeforeSendEvent): BeforeSendEvent | null {
  const url = new URL(event.url);
  const path = url.pathname
    .replace(/^\/join\/[^/]+/, "/join/[token]")
    .replace(/^\/org\/[^/]+/, "/org/[slug]")
    .replace(/\/fundraisers\/[^/]+/, "/fundraisers/[id]");
  return { ...event, url: `${url.origin}${path}` };
}

export function SiteAnalytics() {
  return <Analytics beforeSend={scrub} />;
}
