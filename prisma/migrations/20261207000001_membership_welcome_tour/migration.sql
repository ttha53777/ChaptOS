-- Member welcome tour: when this person finished or skipped it in this org.
-- Null = not yet, so the dashboard offers it. Every membership that exists
-- today is backfilled as seen: only people approved from now on get the tour.
ALTER TABLE "Membership" ADD COLUMN "welcomeTourSeenAt" TIMESTAMP(3);
UPDATE "Membership" SET "welcomeTourSeenAt" = CURRENT_TIMESTAMP WHERE "welcomeTourSeenAt" IS NULL;
