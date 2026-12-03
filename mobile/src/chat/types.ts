/**
 * Ask Chapt thread state on the phone. The wire shapes come from @/lib/api-types
 * (chat.ts); these are the client's own records of a turn, persisted per chapter.
 */
import type { AnswerData, ChatGuide, ChatNotice, ChatProposal, EntityRef } from "@/lib/api-types";

export interface LedgerStep {
  id: string;
  verb: string;
  source?: string;
  status: "pending" | "active" | "done";
  finding?: string;
  /** A keyword guess shown while the model decides (~/chat/intent). Never persisted. */
  provisional?: boolean;
}

export type ProposalState = "pending" | "confirming" | "approved" | "discarded" | "error";

export interface ProposalCard extends ChatProposal {
  id: string;
  state: ProposalState;
  resultMessage?: string;
}

export interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  /** User text, or the assistant's streamed plain-text reply. */
  content: string;
  /** User turns: names of files this message was the first to carry. */
  attachments?: string[];
  answer?: AnswerData;
  steps?: LedgerStep[];
  intent?: string;
  composing?: boolean;
  /** The verdict streamed ahead of the answer, shown muted until the answer confirms it; kept after so a matching verdict doesn't enter twice. */
  draft?: string;
  /** Clock when the question went: drives the working line's timer. */
  startedAt?: number;
  /** Question → first thing that replaced the placeholder (or the end, if nothing did). */
  elapsedMs?: number;
  proposals?: ProposalCard[];
  notice?: ChatNotice;
  noteRefs?: Array<{ text: string; ref: EntityRef }>;
  /** The help article behind a how-to answer (the `guide` event). */
  guide?: ChatGuide;
  /** The user stopped it; how many steps had finished. */
  stopped?: boolean;
  /** The stream broke (network, HTTP). `at` = the source the active step was reading. */
  error?: { at?: string; status?: number; message?: string };
  /** Ask-back replies already sent from this answer (so the block reads as answered). */
  replied?: boolean;
}
