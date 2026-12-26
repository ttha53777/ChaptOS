/**
 * What you'd typed in one of Create's forms, kept when you back out of it: the form comes
 * back as you left it, and its slip says "Draft kept". A form keeps its own fields (its
 * state outlives the closed sheet); this only decides whether to start fresh.
 *
 *   const draft = useKeptDraft({ open, typed: !!title.trim(), onDraft });
 *   useEffect(() => { if (open && !draft.resume()) reset(); }, [open]);
 *   … draft.saved() once it has been sent
 *
 * A draft lasts the day (its dates are relative to it) and belongs to the chapter it was
 * written in. Forms opened anywhere else pass no `onDraft` and always start fresh.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { localDay } from "~/data/home";
import { useEntryOf } from "~/entry/EntryContext";
import type { ArtFrom } from "./sheets";

/** Which day and chapter a draft belongs to. */
export function useDraftScope(): string {
  const org = useEntryOf("ready")?.me.orgId ?? 0;
  return `${org}:${localDay()}`;
}

/** Told when a form closes: the scope of what it kept, or null. */
export type OnDraft = (scope: string | null) => void;

/** What Create hands a form it opens: the drawing for its heading, where that comes from,
 *  and who to tell about a draft. Forms opened anywhere else have none. */
export interface Via { art: ReactNode; from: ArtFrom | null; onDraft?: OnDraft }

export function useKeptDraft({ open, typed, onDraft }: { open: boolean; typed: boolean; onDraft?: OnDraft }) {
  const scope = useDraftScope();
  const kept = useRef<string | null>(null);
  const sent = useRef(false);
  const was = useRef(false);
  useEffect(() => {
    if (open) { was.current = true; sent.current = false; return; }
    if (!was.current || !onDraft) return;
    was.current = false;
    kept.current = typed && !sent.current ? scope : null;
    onDraft(kept.current);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return {
    /** True when the fields should be left as they are. */
    resume: () => !!onDraft && kept.current === scope,
    saved: () => { sent.current = true; },
    /** The server refused something already sent: it's a draft again. */
    keep: () => { sent.current = false; kept.current = scope; onDraft?.(scope); },
  };
}
