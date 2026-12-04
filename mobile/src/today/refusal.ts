/**
 * Why the server said no to a check-in, in words a member can act on. `short` goes under
 * the button. Shared by the full-screen check-in (app/checkin.tsx) and the Timeline's
 * tear-off strip under today's ticket.
 */
import { ApiError, NetworkError, errorMessage } from "~/api/errors";

export function checkInRefusal(e: unknown): { title: string; detail: string; short: string } {
  if (e instanceof NetworkError) {
    return { title: "You're offline", detail: "Nothing was recorded. Check in again once you're connected.", short: "Not sent: you're offline." };
  }
  if (e instanceof ApiError) {
    if (e.status === 409) return { title: "You're already accounted for", detail: e.message, short: e.message };
    if (e.status === 400 && /not open|closed/i.test(e.message)) {
      return { title: "Check-in closed first", detail: "The window closed before your tap reached the server. Nothing was recorded.", short: "The window had closed." };
    }
    if (e.status === 404) return { title: "That meeting is gone", detail: "It may have been deleted. Nothing was recorded.", short: "The meeting is gone." };
  }
  const msg = errorMessage(e, "Couldn't check you in.");
  return { title: "Couldn't check you in", detail: msg, short: msg };
}
