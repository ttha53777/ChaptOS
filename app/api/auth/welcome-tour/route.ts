import { NextRequest } from "next/server";
import { buildContext } from "@/lib/context";
import { isSameOrigin } from "@/lib/auth/same-origin";
import { markWelcomeTourSeen } from "@/lib/services/membership-service";
import { toResponse } from "@/lib/errors";
import { logError } from "@/lib/observability";

// POST /api/auth/welcome-tour — the caller finished or skipped the member
// welcome tour in the active org (app/components/welcome-tour). Their own
// Membership only; no body. Idempotent, so retries are harmless.
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return Response.json({ error: "Cross-origin request rejected" }, { status: 403 });
  }
  const { ctx, error } = await buildContext();
  if (error) return error;
  try {
    await markWelcomeTourSeen(ctx);
    return Response.json({ ok: true });
  } catch (e) {
    logError(e, { route: "/api/auth/welcome-tour", method: "POST", userId: ctx.actorId, extra: { requestId: ctx.requestId } });
    return toResponse(e);
  }
}
