import type { BrotherStatus, TaskStatus } from "../../data";

export const BROTHER_STYLES: Record<BrotherStatus, { badge: string; row: string }> = {
  "Good":    { badge: "bg-emerald-500/15 text-emerald-400 ring-1 ring-inset ring-emerald-500/25", row: "border-l-emerald-400" },
  "Watch":   { badge: "bg-amber-500/15 text-amber-400 ring-1 ring-inset ring-amber-500/25",       row: "border-l-amber-400"   },
  "At Risk": { badge: "bg-red-500/15 text-red-400 ring-1 ring-inset ring-red-500/25",             row: "border-l-red-500"     },
};

export const TASK_STYLES: Record<TaskStatus, string> = {
  "Urgent":   "bg-red-500/15 text-red-400 ring-1 ring-inset ring-red-500/25",
  "Due Soon": "bg-amber-500/15 text-amber-400 ring-1 ring-inset ring-amber-500/25",
  "Upcoming": "bg-slate-500/15 text-slate-400 ring-1 ring-inset ring-slate-500/20",
  "Complete": "bg-emerald-500/15 text-emerald-400 ring-1 ring-inset ring-emerald-500/25",
};

// Badge styling for the new Task model: a "done" task shows a single Done badge;
// an open task shows its COMPUTED urgency. Keyed by `${status}:${urgency}` resolved
// in TaskUrgencyBadge.
export const TASK_URGENCY_STYLES: Record<string, { label: string; cls: string }> = {
  done:       { label: "Done",     cls: "bg-emerald-500/15 text-emerald-400 ring-1 ring-inset ring-emerald-500/25" },
  overdue:    { label: "Overdue",  cls: "bg-red-500/15 text-red-400 ring-1 ring-inset ring-red-500/25" },
  upcoming:   { label: "Upcoming", cls: "bg-slate-500/15 text-slate-400 ring-1 ring-inset ring-slate-500/20" },
  none:       { label: "Open",     cls: "bg-slate-500/15 text-slate-400 ring-1 ring-inset ring-slate-500/20" },
};

export const SECTION_IDS: Record<string, string> = {
  Dashboard: "sec-dashboard",
  Brothers:  "sec-brothers",
  Deadlines: "sec-deadlines",
  Instagram: "sec-instagram",
  Treasury:  "sec-treasury",
  Parties:   "sec-parties",
};

export const inputCls = "ui-inp w-full rounded-lg border border-white/[0.08] bg-[#0a0d14] px-3 py-2 text-[13px] text-white placeholder:text-slate-500 focus:border-indigo-500/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/15";

/** Dusk-themed sibling of `inputCls` — warm paper, violet focus. For forms that
 *  live inside the Chapter Ledger redesign (Meetings page, dusk modals) so inputs
 *  match the surrounding palette instead of the cold-slate operations theme. */
export const inputDuskCls = "ui-inp w-full rounded-lg border border-[rgba(var(--ink-rgb),0.12)] bg-[color:var(--paper)] px-3 py-2 text-[13px] text-[color:var(--ink)] placeholder:text-[color:var(--faint)] focus:border-[color:var(--vio)]/60 focus:outline-none focus:ring-2 focus:ring-[color:var(--vio)]/15";

/** Dusk-themed buttons for forms/modals in the Chapter Ledger redesign. The
 *  full-width primary mirrors `.adf-submit`; the ghost/primary pair mirrors the
 *  ConfirmDialog footer so shared forms read as dusk wherever they're mounted. */
export const btnDuskPrimaryCls = "ui-btn-primary w-full rounded-lg bg-[color:var(--vio)] px-4 py-2.5 text-[13px] font-semibold text-[color:var(--paper)] hover:bg-[color:var(--vio-hi)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
export const btnDuskGhostCls = "ui-btn-ghost rounded-lg border border-[rgba(var(--ink-rgb),0.12)] px-4 py-1.5 text-[13px] text-[color:var(--muted)] hover:border-[rgba(var(--ink-rgb),0.24)] hover:text-[color:var(--ink)] transition-colors disabled:opacity-50";
export const btnDuskActionCls = "ui-btn-primary rounded-lg bg-[color:var(--vio)] px-4 py-1.5 text-[13px] font-semibold text-[color:var(--paper)] hover:bg-[color:var(--vio-hi)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed";

/** Frosted header CTA — matches Brothers, Instagram, Treasury toolbar buttons */
export const headerActionBtnCls =
  "flex h-8 items-center gap-1.5 rounded-full border border-indigo-500/20 bg-white/[0.04] px-3.5 text-[12px] font-semibold text-indigo-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-all hover:border-indigo-400/35 hover:bg-indigo-500/[0.08] hover:text-white";

export const tooltipStyle = {
  background: "rgba(20, 25, 37, 0.95)",
  backdropFilter: "blur(8px)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: 10,
  boxShadow: "0 8px 24px -8px rgba(var(--shade-rgb),calc(0.6*var(--shade-k)))",
  fontSize: 11,
  color: "#cbd5e1",
};
