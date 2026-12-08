import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/require-user";
import { resolvePermissions } from "@/lib/auth/require-permission";
import { parseAvatarFromMetadata, isUploadedAvatarUrl } from "@/lib/avatar";
import { db } from "@/lib/db"; // lint-modules:ignore (auth bootstrap; runs before buildContext is viable)
import { BillingTier } from "@/lib/state/billing-tier";
import { tierForCount } from "@/lib/billing/tiers";
import { seatCapacity } from "@/lib/billing/plans";
import { countBillableMembers } from "@/lib/billing/seats";
import { ALL_WORKFLOWS } from "@/lib/org-types";
import { SubscriptionStatus } from "@/lib/state/subscription-status";
import { ReimbursementStatus, JoinRequestStatus, TaskEveryone, TaskStatus } from "@/lib/state";
import { computePermissions, hasPermission } from "@/lib/permissions";
import { resolveThresholds } from "@/lib/thresholds";
import { normalizeDashboardLayout } from "@/lib/dashboard-layout";
import { sanitizeFieldDefs, type CustomMemberFieldDef } from "@/lib/custom-member-fields";
import { toResponse } from "@/lib/errors";
import { logError } from "@/lib/observability";
import { resolveProgrammingDisplay } from "@/lib/programming";
import type { Schedule } from "@/lib/calendar-feed/schedule";
import type { MeResponse } from "@/lib/api-types";
import { latestAcceptedTermsVersion, termsStatus } from "@/lib/auth/terms-acceptance";

export async function GET() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    // Hoisted above the fan-out because it decides whether to make one more
    // query. Billing is org-admin authority, not a permission bit — the same
    // rule assertCanManageBilling applies (lib/services/billing-service.ts) —
    // and a member who cannot act on a billing problem must not be told the org
    // has one.
    const isOrgAdmin =
      user.memberships.find(m => m.organizationId === user.orgId)?.isOrgAdmin ?? false;
    const elevated = user.isPlatformAdmin || isOrgAdmin;

    // Same shape, for the join-request queue. Gated on MANAGE_BROTHERS rather
    // than admin authority, because that's what GET /api/join-requests enforces
    // — a badge counting rows the viewer would get a 403 for is worse than no
    // badge. Resolved from roleRows here rather than from `perms` below because
    // it decides whether to add a query to that same fan-out.
    const roles = user.roleRows.filter(r => r.organizationId === user.orgId);
    const canManageBrothers = elevated || hasPermission(computePermissions(roles), "MANAGE_BROTHERS");
    // Same again for the wrap-up queue: MANAGE_EVENTS is what moving an event to
    // Done requires, so nobody else is told an event is waiting on them.
    const canManageEvents = elevated || hasPermission(computePermissions(roles), "MANAGE_EVENTS");
    // And for fundraisers waiting to be counted: wrapping one up needs MANAGE_FUNDRAISING.
    const canManageFundraising = elevated || hasPermission(computePermissions(roles), "MANAGE_FUNDRAISING");

    // Wrap-up candidates are cut on the SERVER's date plus a day of slack, and
    // the client's needsWrapUp() makes the final call against the viewer's own
    // local date. UTC runs ahead of the Americas and behind Asia/Oceania; the
    // slack keeps every event that's past for ANY viewer in the candidate set.
    const wrapUpHorizon = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

    // One transaction for the whole bootstrap fan-out, not seven.
    //
    // Under RLS_SET_ORG_ID=1 every ctx.db call is its own implicit transaction:
    // BEGIN + SET LOCAL + query + COMMIT, four wire round-trips to a remote
    // pooled Postgres for one read (measured ~570ms per wrapped call, against
    // ~100ms bare). This route fires on EVERY page load and made six such calls,
    // so it paid that fixed overhead six times over — seconds of pure wrapper
    // cost before any query did work. `Promise.all` overlapped them, but six
    // concurrent transactions also means six pooler checkouts per page load,
    // which is what turns a slow link into contention.
    //
    // Sharing one transaction pays the overhead once and gives every read a
    // single budget. The reads stay in `Promise.all` inside it: they are
    // mutually independent, and Prisma pipelines them onto the one connection.
    // `.onTx(tx)` keeps each one going through its scoped delegate, so the
    // organizationId injection is byte-identical to before — a raw `tx` client
    // here would make the org filter something a caller could forget.
    //
    // resolvePermissions is deliberately NOT in here: it does no I/O (it filters
    // roleRows that requireUser already loaded), so it needs no transaction.
    // Terms acceptance lives on a global table only the privileged client can
    // read (lib/auth/terms-acceptance.ts), so it can't join the scoped
    // transaction below; it runs alongside it instead, costing no extra wait.
    const acceptedTermsPromise = latestAcceptedTermsVersion(user.authUserId);
    // Awaited below; this only stops a rejection that lands while the
    // transaction is still running from being reported as unhandled.
    acceptedTermsPromise.catch(() => {});
    const heldRoleIds = roles.map(r => r.id);
    const { brother, org, metricDefinitionCount, pendingReimbursementCount, pendingJoinRequestCount, subscription, wrapUpRows, billableMembers, fundraiserRows, myTaskRows, memberTour } =
      await db(user.orgId).$transaction(async tx => {
        const scoped = db(user.orgId);
        const [brother, org, metricDefinitionCount, pendingReimbursementCount, pendingJoinRequestCount, subscription, wrapUpRows, billableMembers, fundraiserRows, myTaskRows, myMembership] = await Promise.all([
          scoped.identity.onTx(tx).findByBrotherId(user.id),
          scoped.organization.onTx(tx).findUnique({
            where: { id: user.orgId },
            select: {
              name: true,
              slug: true,
              // The org-type registry key (lib/org-types.ts) chosen at creation. The
              // onboarding AI interview uses it as a starting prior so its questions
              // and proposal begin from that template instead of cold.
              orgType: true,
              // Org profile picture for the sidebar/login badge — null falls back to
              // the gradient initials badge. Pulled in the same round-trip as name.
              logoUrl: true,
              timeZone: true,
              // The sidebar and onboarding picker filter surfaces by the org's
              // enabled workflows. Pull it in the same round-trip as the org name.
              config: { select: { enabledWorkflows: true, vocabularyOverrides: true, thresholds: true, disabledFeatures: true, customMemberFields: true, navOrder: true, dashboardLayout: true, instagramHandle: true, onboardingCompletedAt: true } },
              // The active term (attendance, excuses and check-in all need one), so a
              // client can say "no active term" quietly instead of meeting a 400.
              semesters: { where: { isActive: true }, select: { label: true, startDate: true, endDate: true }, orderBy: { id: "desc" }, take: 1 },
            },
          }),
          scoped.orgMetricDefinition.onTx(tx).count({ where: { deletedAt: null } }),
          // The Sidebar's Treasury badge is a COUNT of pending reimbursement tickets.
          // It used to derive that from the full reimbursementList, which forced
          // /api/reimbursements into the bootstrap fan-out on every page even though
          // only the treasury page reads the list itself. One count in this
          // already-parallel batch is far cheaper than a whole extra request.
          scoped.reimbursement.onTx(tx).count({ where: { status: ReimbursementStatus.Pending } }),
          // People waiting on an officer to let them in — drives the Brotherhood
          // count badge in the sidebar. Same argument as the reimbursement count: it
          // renders on every page, so it rides along here instead of costing a
          // separate request. Zero for anyone who couldn't act on it anyway — and
          // still skipped entirely, so joining the shared transaction never adds a
          // query for a viewer who would only be told zero.
          canManageBrothers
            ? scoped.joinRequest.onTx(tx).count({ where: { status: JoinRequestStatus.Pending } })
            : 0,
          // Billing state, for admins only, so a failed card can be surfaced where
          // people actually look. Until now it rendered on exactly one screen —
          // Settings → Billing — with no sidebar entry and nothing on the dashboard,
          // and the app sends no email of any kind, so an org whose card expired
          // found out by hitting the 402 wall days later.
          //
          // One indexed read of a row we already keep current, and deliberately NO
          // Stripe call: this runs on every page load. The billing page still owns
          // the authoritative pull (refreshIfStale).
          elevated
            ? scoped.subscription.onTx(tx).findFirst({ select: { status: true, billableMembers: true, billingMode: true, selectedPlan: true } })
            : null,
          // Confirmed events whose date has come and gone — the sidebar's Events
          // dot and the dashboard's "Needs attention" rows. Same ride-along
          // argument as the counts above, but rows rather than a count because
          // the dashboard names each event.
          canManageEvents
            ? scoped.programmingEvent.onTx(tx).findMany({
                where: {
                  stage: "confirmed",
                  date: { not: null, lte: wrapUpHorizon },
                },
                orderBy: [{ date: "asc" }, { id: "asc" }],
                select: { id: true, title: true, collabOrg: true, date: true, schedule: true },
                take: 50,
              })
            : [],
          // Live billable headcount for the seats line, admins only. Live rather
          // than Subscription.billableMembers because a free org may have no
          // subscription row at all, and the cache lags a just-approved member.
          elevated
            ? countBillableMembers({ member: scoped.member.onTx(tx) })
            : null,
          // Fundraisers whose day has come and that nobody has counted yet — the
          // sidebar's Fundraisers dot and an "On your plate" row. Same horizon slack.
          canManageFundraising
            ? scoped.fundraiser.onTx(tx).findMany({
                where: { wrappedAt: null, calendarEvent: { date: { lte: wrapUpHorizon } } },
                select: { id: true, calendarEvent: { select: { title: true, date: true } } },
                take: 50,
              })
            : [],
          // The viewer's own dated tasks that are due (or about to be) — the
          // sidebar's Tasks badge on every page, where the task list itself only
          // loads on a few. Same ride-along argument and horizon slack as above.
          scoped.task.onTx(tx).findMany({
            where: {
              status: TaskStatus.Open,
              dueDate: { not: null, lte: wrapUpHorizon },
              OR: [
                { everyone: TaskEveryone.Any },
                { everyone: TaskEveryone.Each, completions: { none: { brotherId: user.id } } },
                { assignments: { some: { brotherId: user.id } } },
                ...(heldRoleIds.length ? [{ assignments: { some: { roleId: { in: heldRoleIds } } } }] : []),
              ],
            },
            select: { id: true, dueDate: true },
            take: 50,
          }),
          // Whether the viewer has had the member welcome tour in this org.
          scoped.member.onTx(tx).findFirst({ where: { brotherId: user.id }, select: { welcomeTourSeenAt: true } }),
        ]);
        // Only for someone who hasn't had it (a just-approved member): who let
        // them in, for "Maya approved your request". Null when the approver's
        // account is gone or they arrived some other way.
        let memberTour: MeResponse["memberTour"] = null;
        if (myMembership && myMembership.welcomeTourSeenAt == null) {
          const request = await scoped.joinRequest.onTx(tx).findFirst({
            where: { authUserId: user.authUserId, status: JoinRequestStatus.Approved },
            orderBy: { decidedAt: "desc" },
            select: { decidedById: true },
          });
          const approver = request?.decidedById
            ? await scoped.member.onTx(tx).findFirst({ where: { brotherId: request.decidedById }, select: { name: true, brother: { select: { name: true } } } })
            : null;
          const approverName = approver?.name ?? approver?.brother.name ?? null;
          memberTour = { approvedBy: approverName ? approverName.trim().split(/\s+/)[0]! : null };
        }
        return { brother, org, metricDefinitionCount, pendingReimbursementCount, pendingJoinRequestCount, subscription, wrapUpRows, billableMembers, fundraiserRows, myTaskRows, memberTour };
      });

    const perms = await resolvePermissions(user);
    const acceptedTermsVersion = await acceptedTermsPromise;

    // requireUser() already verified the session with Supabase and surfaced the
    // auth user's metadata — no second auth.getUser() network round-trip needed.
    const meta = parseAvatarFromMetadata(user.userMetadata);

    // Elevate permissions for the elevated tiers so the CLIENT permission
    // snapshot matches what buildContext() actually enforces server-side. An
    // org admin (Membership.isOrgAdmin for the active org) holds every
    // permission within that org even without an all-bits role; without this,
    // resolvePermissions() would report only their explicit role bits and the
    // UI would hide controls for actions the server permits. Platform admins are
    // already elevated inside resolvePermissions().
    // (isOrgAdmin / elevated are computed above, before the fan-out.)
    const effectivePermissions = elevated ? (~0 >>> 0) : perms.permissions;
    const effectiveMaxRank = elevated ? Number.POSITIVE_INFINITY : perms.maxRank;

    // The persisted Brother.avatarUrl is the source of truth — it's written on
    // every upload/remove via syncBrotherAvatar and survives Supabase re-syncing
    // Google's OAuth claims into user_metadata on token refresh/re-login (which
    // would otherwise clobber a custom avatar_url and make the photo "disappear").
    // Fall back to metadata only when the column is null (e.g. pre-backfill rows).
    // The same goes for "is it custom?": the session's metadata is the snapshot
    // taken when its token was issued (verification is local — see
    // getVerifiedAuthUser), so right after a removal it would still claim a
    // custom photo. Read it off the persisted URL when there is one.
    const avatarUrl = brother?.avatarUrl ?? meta.avatarUrl;
    const hasCustomAvatar = brother?.avatarUrl ? isUploadedAvatarUrl(brother.avatarUrl) : meta.hasCustomAvatar;

    // Backfill: brothers linked before the email column existed have a null email.
    // First time they hit /me after this ships, persist the session email so it
    // shows up in Settings without forcing a relink.
    if (brother && !brother.email && user.email) {
      db(user.orgId).identity.setEmail(user.id, user.email)
        .catch(e => logError(e, { route: "/api/auth/me", method: "GET", userId: user.id, extra: { stage: "email_backfill" } }));
    }

    // What, if anything, needs an admin's attention about billing.
    //
    // Only states a person can actually DO something about. `past_due`/`unpaid`
    // mean a card needs fixing. `canceled` only counts when the org is above the
    // free band — a cancelled four-person chapter owes nothing and needs no
    // banner. Everything else, including a healthy subscription and a free org
    // inside its allowance, is silent.
    //
    // billableMembers is the cached headcount the seat sync keeps current, so
    // this costs no extra query. It's a nudge, not a gate: the seat guard still
    // does its own live count.
    const billingAlert: "past_due" | "unpaid" | "canceled" | null = !subscription
      ? null
      : subscription.status === SubscriptionStatus.PastDue ? "past_due"
      : subscription.status === SubscriptionStatus.Unpaid  ? "unpaid"
      : subscription.status === SubscriptionStatus.Canceled
        && tierForCount(subscription.billableMembers).id !== BillingTier.Free ? "canceled"
      : null;

    return Response.json({
      id: user.id,
      // requireUser() already resolved the ACTIVE ORG's display name (the
      // Membership.name for this org, falling back to Brother.name), so prefer
      // it — the raw brother.name below would ignore a per-org name.
      name: user.name ?? brother?.name ?? user.email ?? "Unknown",
      role: user.role,
      isAdmin: user.isAdmin,
      email: user.email ?? "",
      avatarUrl,
      hasCustomAvatar,
      org: org
        ? {
            name: org.name,
            slug: org.slug,
            orgType: org.orgType ?? null,
            logoUrl: org.logoUrl ?? null,
            timeZone: org.timeZone ?? null,
            instagramHandle: org.config?.instagramHandle ?? null,
            // Fall back to the full set when a config row is somehow absent (the
            // Milestone-1 migration backfills every org, so this is belt-and-
            // suspenders) — showing all pages is the safe default, hiding them is not.
            enabledWorkflows: org.config?.enabledWorkflows ?? [...ALL_WORKFLOWS],
            vocabularyOverrides: (org.config?.vocabularyOverrides ?? {}) as Record<string, string>,
            // Always emit a complete, in-range object so the client never has to
            // merge against defaults — resolveThresholds fills any missing key.
            thresholds: resolveThresholds(org.config?.thresholds),
            // OPT-OUT map of hidden page sections. Empty {} (or a missing config
            // row) means every feature is on — the safe default, same as workflows.
            disabledFeatures: (org.config?.disabledFeatures ?? {}) as Record<string, string[]>,
            // Admin-chosen sidebar order (nav labels). Empty [] (or missing
            // config) means the default order — the sidebar's applyNavOrder
            // no-ops on an empty list.
            navOrder: org.config?.navOrder ?? [],
            // Every member renders the same arrangement, so this goes to
            // everyone. Normalized so a stale stored blob can't drop a card.
            dashboardLayout: normalizeDashboardLayout(org.config?.dashboardLayout),
            // Org-defined extra fields. Empty [] means no custom fields — roster
            // and drawer render identically to today. Sanitized through the same
            // helper used by the service so the client always gets a clean list.
            customMemberFields: sanitizeFieldDefs(
              Array.isArray(org.config?.customMemberFields) ? org.config.customMemberFields as unknown as CustomMemberFieldDef[] : [],
            ),
            // Count of active metric definitions — used by MemberSpotlight to decide
            // whether to fetch metric rows for About (avoids a wasted API call).
            metricDefinitionCount,
            // Pending reimbursement tickets — drives the Sidebar's Treasury count
            // badge without pulling the whole list into every page load.
            pendingReimbursementCount,
            // Join requests awaiting review. Always 0 for viewers without
            // MANAGE_BROTHERS, so the badge never advertises work they can't do.
            pendingJoinRequestCount,
            // Confirmed events that may be over and still need wrapping up.
            // Always [] without MANAGE_EVENTS. Candidates only — the client
            // filters with needsWrapUp() against the viewer's local date.
            wrapUpsDue: wrapUpRows.map(r => ({
              id: r.id,
              title: resolveProgrammingDisplay(r).title,
              dueDate: r.date,
              schedule: (r.schedule ?? null) as Schedule | null,
              stage: "confirmed" as const,
            })),
            // Unwrapped fundraisers that may be over. Always [] without MANAGE_FUNDRAISING.
            fundraisersToWrap: fundraiserRows
              .map(r => ({ id: r.id, name: r.calendarEvent.title, date: r.calendarEvent.date }))
              .sort((a, b) => a.date.localeCompare(b.date)),
            // The viewer's due-ish tasks. Candidates — the sidebar counts the ones
            // before the viewer's local today.
            myTasksDue: myTaskRows.map(r => ({ id: r.id, dueDate: r.dueDate as string })),
            // False until the founder finishes or skips the first-day welcome
            // tour on the dashboard (app/components/welcome-tour). provisionOrg
            // leaves it unset; orgs created before the tour were stamped at
            // creation. A missing config row reads as not-yet-complete.
            onboardingComplete: org.config?.onboardingCompletedAt != null,
            // The active term, or null when the chapter hasn't started one.
            activeTerm: org.semesters[0] ?? null,
            // Billing trouble worth a banner, or null. Admin-only by
            // construction: `subscription` above is only read when elevated.
            billingAlert,
            // Seats filled / seats the org can hold without a billing change —
            // the dashboard roster's "52 members · 68 seats left". Admin-only
            // for the same reason as billingAlert; null for everyone else.
            seats: billableMembers === null ? null : {
              used: billableMembers,
              capacity: seatCapacity(billableMembers, subscription),
            },
          }
        : null,
      orgId: user.orgId,
      memberships: user.memberships,
      permissions: effectivePermissions,
      maxRank: Number.isFinite(effectiveMaxRank) ? effectiveMaxRank : null,
      roles: perms.roles,
      terms: termsStatus(acceptedTermsVersion),
      memberTour,
    } satisfies MeResponse);
  } catch (e) {
    logError(e, { route: "/api/auth/me", method: "GET", userId: user?.id });
    return toResponse(e);
  }
}
