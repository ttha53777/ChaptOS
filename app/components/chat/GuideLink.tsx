// "Read the guide": the help-centre article behind a how-to answer, linked
// under it. The server picks the article from what its help search returned
// (the `guide` stream event, lib/ai-help guideFor); the model never names it.
// The path is site-absolute (/help/<slug>), so it opens as is, in a new tab,
// leaving the conversation where it was.

import type { ChatGuide } from "@/lib/api-types";
import "./guide-link.css";

export function GuideLink({ guide }: { guide: ChatGuide }) {
  // Belt and braces: only ever a help page, whatever arrived on the wire.
  if (!/^\/help\/[a-z0-9-]+$/.test(guide.path)) return null;
  return (
    <a className="cs-guide" href={guide.path} target="_blank" rel="noopener">
      <svg className="gl" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M2.5 3.2c1.8-.6 3.7-.4 5.5.8 1.8-1.2 3.7-1.4 5.5-.8v9.6c-1.8-.6-3.7-.4-5.5.8-1.8-1.2-3.7-1.4-5.5-.8z" />
        <path d="M8 4v9.6" />
      </svg>
      <span className="lbl">Guide</span>
      <span className="t">{guide.title}</span>
      <svg className="out" width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4.5 2.5h5v5M9.5 2.5 3 9" />
      </svg>
    </a>
  );
}
