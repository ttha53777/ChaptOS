// Ask Chapt's daily allowance: model turns per member, per org, per day (the
// org's own calendar day). Only turns that reach the model count — the fast
// path and "where is X" answers never call takeChatTurn, so they stay free and
// keep working after the cap. Token usage lands on the same row, which is what
// shows where the spend actually goes.

import type { RequestContext } from "@/lib/context";
import { todayIn } from "@/lib/media/calendar";

export const DEFAULT_DAILY_TURNS = 60;

/**
 * Pure: the cap from ASK_CHAPT_DAILY_TURNS. Unset or junk → the default;
 * "0" → no cap (turns are still counted). Exported for tests.
 */
export function dailyTurnLimit(raw: string | undefined = process.env.ASK_CHAPT_DAILY_TURNS): number | null {
  if (raw === undefined || raw.trim() === "") return DEFAULT_DAILY_TURNS;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0) return DEFAULT_DAILY_TURNS;
  return n === 0 ? null : n;
}

/** Pure: the org's calendar day as a DATE column value. Exported for tests. */
export function usageDay(timeZone: string | null | undefined, now: Date): Date {
  return new Date(`${todayIn(timeZone, now)}T00:00:00Z`);
}

export interface ChatTurn {
  ok: boolean;
  /** Turns today, this one included. */
  used: number;
  limit: number | null;
  day: Date;
  timeZone: string | null;
}

/** Count one model turn for the asker; ok=false once they're past the day's cap. */
export async function takeChatTurn(ctx: RequestContext, now = new Date()): Promise<ChatTurn> {
  const org = await ctx.db.organization.findFirst({ select: { timeZone: true } });
  const timeZone = org?.timeZone ?? null;
  const day = usageDay(timeZone, now);
  const used = await ctx.db.aiUsage.forMember(ctx.actorId).takeTurn(day);
  const limit = dailyTurnLimit();
  return { ok: limit === null || used <= limit, used, limit, day, timeZone };
}

/** Add a finished turn's token usage to its day. */
export async function recordChatTokens(ctx: RequestContext, day: Date, t: { prompt: number; cached: number; completion: number }): Promise<void> {
  if (t.prompt + t.cached + t.completion === 0) return;
  await ctx.db.aiUsage.forMember(ctx.actorId).addTokens(day, t);
}

/** Pure: what the asker reads instead of an answer once they're over the cap. Exported for tests. */
export function capReply(limit: number, timeZone: string | null, now = new Date()): string {
  let zone = "UTC";
  if (timeZone) {
    try {
      zone = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "short" }).formatToParts(now).find(p => p.type === "timeZoneName")?.value ?? timeZone;
    } catch { zone = "UTC"; }
  }
  return `You've asked ${limit} questions today, which is Ask Chapt's daily limit. It resets at midnight (${zone}). Quick answers like “where is Treasury?” still work in the meantime.`;
}
