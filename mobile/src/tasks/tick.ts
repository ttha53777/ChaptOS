/**
 * The one way a task gets ticked, from Today's plate or from Tasks (deck or board):
 *
 *   1. optimistic: the cached task list flips (an "each" task bumps its count) and, on a
 *      tick, the row leaves Today's plate, so both screens agree before the server answers
 *   2. success haptic + toast with the 10s Undo ring (a reopen gets a plain toast)
 *   3. PATCH /api/tasks/[id] { status }, serialised per task, so an Undo tapped mid-flight
 *      waits for the tick it undoes
 *   4. the answer replaces the cached row; Today re-reads quietly; an "each" task's crowd
 *      (TaskDetail.parts) is re-read
 *
 * A refusal restores both caches, plays an error haptic, says why in a toast, and tells
 * subscribers (onTickReverted) so the screen on top can play its motion backwards. The
 * list is re-read a moment later, after the backwards motion has had time to read. The
 * toast's Undo tells them too, so a row comes back the moment Undo is tapped.
 *
 * With `until` (a row's DONE flight, the sheet's stamp), the PATCH still goes out on the
 * tap; only the cache change, which removes the row, waits for the motion to finish.
 */
import type { Task } from "@/lib/api-types";
import { errorMessage } from "~/api/errors";
import { dropFromPlate, refreshHome } from "~/data/home";
import { patchTaskInCache, refreshTaskDetail, refreshTasks, setTaskDone, tickedLocally } from "~/data/tasks";
import { haptics } from "~/motion/haptics";
import { toast } from "~/shell/toast";

const inflight = new Map<number, Promise<unknown>>();

function after<T>(id: number, f: () => Promise<T>): Promise<T> {
  const p = (inflight.get(id) ?? Promise.resolve()).catch(() => {}).then(f);
  inflight.set(id, p);
  return p;
}

export type TickRevert = "refused" | "undone";
const reverted = new Set<(taskId: number, why: TickRevert) => void>();
/** Hear about a tick that's been taken back: the server refused it, or the toast's Undo
 *  ran. The screen on top plays its motion backwards (the board's row flies back in, Home
 *  puts the plate row back) instead of waiting for the next read. */
export function onTickReverted(fn: (taskId: number, why: TickRevert) => void): () => void {
  reverted.add(fn);
  return () => { reverted.delete(fn); };
}
/** Refusals only (the deck flies the card back). */
export function onTickRefused(fn: (taskId: number) => void): () => void {
  return onTickReverted((id, why) => { if (why === "refused") fn(id); });
}

/** A row that's about to mount because its tick was taken back, so it should arrive with
 *  the backwards motion rather than just appear. Read once by the row (takeReturn). */
const returning = new Map<number, TickRevert>();
export function announceReverted(id: number, why: TickRevert) {
  returning.set(id, why);
  setTimeout(() => { if (returning.get(id) === why) returning.delete(id); }, 2000);
  reverted.forEach(f => f(id, why));
}
export function takeReturn(id: number): TickRevert | null {
  const why = returning.get(id) ?? null;
  returning.delete(id);
  return why;
}

/** After a refusal the cache is back to what it was; re-read once the motion has played. */
const rereadSoon = () => setTimeout(() => { void refreshTasks(); void refreshHome(); }, 1500);

function landed(t: Task) {
  patchTaskInCache(t.id, t);
  void refreshHome();
  if (t.everyone === "each") void refreshTaskDetail(t.id);
}

export interface TickOpts {
  /** The motion on screen: the cached list (which removes the row) waits for it, while
   *  the PATCH goes out at once, so a tick is never lost to a page closing mid-flight. */
  until?: Promise<unknown>;
  /** The screen plays the success haptic itself, on its stamp's impact. */
  quiet?: boolean;
}

/** One tick in flight: lets the toast's Undo cancel a cache change that hasn't happened. */
interface Pending { applied: boolean; dead: boolean; restore: () => void }

export function tickTask(task: Task, done: boolean, opts: TickOpts = {}): void {
  const plateKey = `task-${task.id}`;
  const pend: Pending = { applied: false, dead: false, restore: () => {} };
  const apply = () => {
    if (pend.dead) return;
    pend.restore = patchTaskInCache(task.id, t => tickedLocally(t, done));
    pend.applied = true;
  };
  if (opts.until) void opts.until.then(apply, apply); else apply();
  const restorePlate = done ? dropFromPlate(plateKey) : () => {};

  if (done) {
    if (!opts.quiet) haptics.success();
    toast.show(task.everyone === "each" ? "Your part's done" : "Done", { detail: task.title, undo: () => untick(task, plateKey, restorePlate, pend) });
  } else {
    haptics.tap();
    toast.show("Reopened", { detail: task.title, tone: "butter", icon: "refresh" });
  }

  const write = after(task.id, () => setTaskDone(task.id, done));
  Promise.all([write, opts.until]).then(([t]) => { if (!pend.dead) landed(t); }, e => {
    // `until` never rejects; this is the write
    if (pend.dead) return; // undone already: the undo's own write decides
    pend.dead = true;
    if (pend.applied) pend.restore();
    restorePlate();
    haptics.error();
    toast.error(done ? "Couldn't tick that off" : "Couldn't reopen that", { detail: errorMessage(e) });
    announceReverted(task.id, "refused");
    rereadSoon();
  });
}

/** The toast's Undo: the reverse write, through the same queue. */
function untick(task: Task, plateKey: string, putBackOnPlate: () => void, pend: Pending) {
  // Undo tapped while the row is still flying: the tick's cache change never lands.
  const wasApplied = pend.applied;
  pend.dead = true;
  const restore = wasApplied ? patchTaskInCache(task.id, t => tickedLocally(t, false)) : () => {};
  putBackOnPlate();
  announceReverted(task.id, "undone");
  // The toast's Undo press gives the tap.
  after(task.id, () => setTaskDone(task.id, false)).then(landed, e => {
    restore();
    dropFromPlate(plateKey);
    haptics.error();
    toast.error("Couldn't take that back", { detail: errorMessage(e) });
    rereadSoon();
  });
}
