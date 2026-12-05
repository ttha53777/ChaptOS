-- Ask Chapt daily usage: one row per member per org per day, counting model
-- turns (for the daily cap) and summing tokens (to see where AI spend goes).
--
-- Additive: one new table, nothing existing is touched.
--
-- Access: an org-scoped tenant table, isolated from day one by org_isolation
-- (no permissive policy). figurints_app gets the table and its sequence; the
-- Supabase Data API roles get nothing. Both foreign keys cascade, so it never
-- blocks deleting an org or erasing a member.
--
-- Rollback: DROP TABLE "AiUsage";

-- CreateTable
CREATE TABLE "AiUsage" (
    "id" SERIAL NOT NULL,
    "organizationId" INTEGER NOT NULL,
    "brotherId" INTEGER NOT NULL,
    "day" DATE NOT NULL,
    "turns" INTEGER NOT NULL DEFAULT 0,
    "promptTokens" INTEGER NOT NULL DEFAULT 0,
    "cachedTokens" INTEGER NOT NULL DEFAULT 0,
    "completionTokens" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiUsage_pkey" PRIMARY KEY ("id"),
    CONSTRAINT ai_usage_nonnegative CHECK ("turns" >= 0 AND "promptTokens" >= 0 AND "cachedTokens" >= 0 AND "completionTokens" >= 0)
);

-- CreateIndex
CREATE UNIQUE INDEX "AiUsage_organizationId_brotherId_day_key" ON "AiUsage"("organizationId", "brotherId", "day");

-- CreateIndex
CREATE INDEX "AiUsage_organizationId_day_idx" ON "AiUsage"("organizationId", "day");

-- AddForeignKey
ALTER TABLE "AiUsage" ADD CONSTRAINT "AiUsage_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiUsage" ADD CONSTRAINT "AiUsage_brotherId_fkey" FOREIGN KEY ("brotherId") REFERENCES "Brother"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- No permissive policy: isolated from day one.
ALTER TABLE "AiUsage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AiUsage" FORCE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON "AiUsage" USING ("organizationId" = NULLIF(current_setting('app.org_id', true), '')::integer) WITH CHECK ("organizationId" = NULLIF(current_setting('app.org_id', true), '')::integer);

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'figurints_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON "AiUsage" TO figurints_app;
    GRANT USAGE, SELECT ON SEQUENCE "AiUsage_id_seq" TO figurints_app;
  END IF;
END $$;

DO $$
DECLARE api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    CONTINUE WHEN NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role);
    EXECUTE format('REVOKE ALL ON "AiUsage" FROM %I', api_role);
    EXECUTE format('REVOKE ALL ON SEQUENCE "AiUsage_id_seq" FROM %I', api_role);
  END LOOP;
END $$;
