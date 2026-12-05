/**
 * RLS-enforced tenancy tests.
 *
 * Unlike org-isolation.test.ts (which runs as the schema owner and validates the
 * *application* wrapper), this suite connects as `figurints_test_app`
 * (NOBYPASSRLS) and exercises the Postgres RLS policies directly. It proves the
 * DB-layer backstop works *independent of* the app-layer WHERE injection — the
 * gap the Phase 1 audit flagged as "zero tests would catch an RLS regression".
 *
 * Each test installs the enforcing policies (the exact shapes Phase 3 ships),
 * seeds via the owner client, then reads/writes via the app client through
 * asOrg(). Teardown restores permissive allow_all so other suites are unaffected.
 *
 * Requires the `figurints_test_app` role (tests/setup/init-app-role.sql, created
 * at container init). If the role is missing the whole suite fails loudly rather
 * than silently passing as the owner.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { testPrisma, resetDb } from "../setup/prisma";
import { appPrisma, asOrg, applyEnforcingRls, dropEnforcingRls } from "../setup/rls";
import { createOrg, createBrother, createCalendarEvent, createTransaction, createSemester } from "../setup/factories";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
import { _dbWithClient } from "../../lib/db/tenant";

beforeAll(async () => {
  await applyEnforcingRls();
});

afterAll(async () => {
  await dropEnforcingRls();
  await appPrisma.$disconnect();
  await testPrisma.$disconnect();
});

beforeEach(async () => {
  await resetDb();
});

describe("RLS: the app role is genuinely NOBYPASSRLS", () => {
  it("reports rolbypassrls = false (else every RLS test is a false pass)", async () => {
    const rows = await appPrisma.$queryRawUnsafe<{ rolbypassrls: boolean }[]>(
      `SELECT rolbypassrls FROM pg_roles WHERE rolname = current_user`,
    );
    expect(rows[0]?.rolbypassrls).toBe(false);
  });
});

describe("RLS: org-column tables (direct organizationId scoping)", () => {
  it("a read with app.org_id set returns only that org's rows", async () => {
    const a = await createOrg("Alpha", "alpha");
    const b = await createOrg("Beta", "beta");
    await createBrother({ orgId: a.id, name: "A1" });
    await createBrother({ orgId: a.id, name: "A2" });
    await createBrother({ orgId: b.id, name: "B1" });

    const fromA = await asOrg(a.id, tx => tx.brother.findMany());
    expect(fromA.map(r => r.name).sort()).toEqual(["A1", "A2"]);

    const fromB = await asOrg(b.id, tx => tx.brother.findMany());
    expect(fromB.map(r => r.name)).toEqual(["B1"]);
  });

  it("a read with NO app.org_id returns ZERO rows (the prod failure the revert documents)", async () => {
    const a = await createOrg("Alpha", "alpha");
    await createBrother({ orgId: a.id, name: "A1" });

    // null → app.org_id stays '' → NULLIF('','') → NULL → organizationId = NULL → no rows.
    const rows = await asOrg(null, tx => tx.brother.findMany());
    expect(rows).toEqual([]);
  });

  it("count is org-scoped under RLS", async () => {
    const a = await createOrg("Alpha", "alpha");
    const b = await createOrg("Beta", "beta");
    await createBrother({ orgId: a.id });
    await createBrother({ orgId: a.id });
    await createBrother({ orgId: b.id });

    expect(await asOrg(a.id, tx => tx.brother.count())).toBe(2);
    expect(await asOrg(b.id, tx => tx.brother.count())).toBe(1);
  });

  // EventFieldDefinition ships with org_isolation and no allow_all (it was
  // created after the Phase 4 revert), so it is enforcing in production from
  // day one. It carries an org's field VOCABULARY — the labels every event
  // answers against — so a leak here would show one chapter another chapter's
  // internal taxonomy.
  it("EventFieldDefinition is isolated by organizationId", async () => {
    const a = await createOrg("Alpha", "alpha");
    const b = await createOrg("Beta", "beta");
    await testPrisma.eventFieldDefinition.createMany({
      data: [
        { organizationId: a.id, slug: "bus-company", label: "Bus company", kind: "text", displayOrder: 0 },
        { organizationId: a.id, slug: "chaperone",   label: "Chaperone",   kind: "person", displayOrder: 1 },
        { organizationId: b.id, slug: "beneficiary", label: "Beneficiary", kind: "text", displayOrder: 0 },
      ],
    });

    // Provisioning seeds the ten built-ins per org, so compare the CUSTOM rows:
    // those are the ones an org actually authored and the ones a leak would
    // expose.
    const customFor = async (orgId: number | null) =>
      (await asOrg(orgId, tx => tx.eventFieldDefinition.findMany()))
        .filter(r => !r.builtin)
        .map(r => r.slug)
        .sort();

    expect(await customFor(a.id)).toEqual(["bus-company", "chaperone"]);
    expect(await customFor(b.id)).toEqual(["beneficiary"]);

    // With no app.org_id the policy matches nothing at all — built-ins included.
    expect(await asOrg(null, tx => tx.eventFieldDefinition.findMany())).toEqual([]);
  });
});

describe("RLS: relation-scoped join tables (parent subquery)", () => {
  it("AttendanceRecord is isolated via its CalendarEvent parent's org", async () => {
    const a = await createOrg("Alpha", "alpha");
    const b = await createOrg("Beta", "beta");
    const aSem = await createSemester({ orgId: a.id });
    const bSem = await createSemester({ orgId: b.id });
    const aEvent = await createCalendarEvent({ orgId: a.id, title: "A event" });
    const bEvent = await createCalendarEvent({ orgId: b.id, title: "B event" });
    const aBro = await createBrother({ orgId: a.id });
    const bBro = await createBrother({ orgId: b.id });
    // Seed records as owner (bypasses RLS) so the test data exists regardless.
    // createMany takes scalar FKs (no required relation object).
    await testPrisma.attendanceRecord.createMany({
      data: [
        { calendarEventId: aEvent.id, brotherId: aBro.id, semesterId: aSem.id, attended: true },
        { calendarEventId: bEvent.id, brotherId: bBro.id, semesterId: bSem.id, attended: true },
      ],
    });

    const fromA = await asOrg(a.id, tx => tx.attendanceRecord.findMany());
    expect(fromA).toHaveLength(1);
    expect(fromA[0]?.calendarEventId).toBe(aEvent.id);

    const fromB = await asOrg(b.id, tx => tx.attendanceRecord.findMany());
    expect(fromB).toHaveLength(1);
    expect(fromB[0]?.calendarEventId).toBe(bEvent.id);
  });
});

describe("RLS: WITH CHECK rejects cross-org writes", () => {
  it("inserting a row for another org is blocked even with an explicit organizationId", async () => {
    const a = await createOrg("Alpha", "alpha");
    const b = await createOrg("Beta", "beta");

    // Acting as org A, try to plant a transaction in org B. WITH CHECK evaluates
    // organizationId = app.org_id (= A), so a row tagged B violates the policy.
    await expect(
      asOrg(a.id, tx =>
        tx.transaction.create({
          data: {
            organizationId: b.id,
            type: "income", category: "Dues", amount: 100,
            amountCents: BigInt(10000), date: "2026-05-01", description: "cross-org",
          },
        }),
      ),
    ).rejects.toThrow();

    // And nothing landed in B.
    expect(await testPrisma.transaction.count({ where: { organizationId: b.id } })).toBe(0);
  });

  it("inserting a row for the active org succeeds", async () => {
    const a = await createOrg("Alpha", "alpha");
    const created = await asOrg(a.id, tx =>
      tx.transaction.create({
        data: {
          organizationId: a.id,
          type: "income", category: "Dues", amount: 50,
          amountCents: BigInt(5000), date: "2026-05-01", description: "ok",
        },
      }),
    );
    expect(created.organizationId).toBe(a.id);
  });
});

describe("RLS: backstop is independent of the app-layer filter", () => {
  it("a raw cross-org read (no app WHERE filter) is still blocked by RLS", async () => {
    // This is the key proof: org-isolation.test.ts can't catch this because as
    // the owner it bypasses RLS. Here, even a query with NO organizationId in the
    // WHERE (what a buggy/forgotten wrapper would emit) returns only the active
    // org's rows — the DB enforces it.
    const a = await createOrg("Alpha", "alpha");
    const b = await createOrg("Beta", "beta");
    await createTransaction({ orgId: a.id, description: "A tx" });
    await createTransaction({ orgId: b.id, description: "B tx" });

    const fromA = await asOrg(a.id, tx => tx.transaction.findMany()); // no where clause at all
    expect(fromA.map(r => r.description)).toEqual(["A tx"]);
  });
});

describe("Phase 2: db() wrapper with SET LOCAL (RLS_SET_ORG_ID=1 path)", () => {
  // These tests use _dbWithClient to bind the scoped delegates to appPrisma
  // (NOBYPASSRLS), proving that the Phase 2 makeRun() mechanism sets
  // app.org_id correctly so enforcing RLS policies filter results.

  it("db() scoped read returns only that org's rows under enforcing RLS", async () => {
    const a = await createOrg("Alpha", "alpha");
    const b = await createOrg("Beta", "beta");
    await createBrother({ orgId: a.id, name: "A1" });
    await createBrother({ orgId: a.id, name: "A2" });
    await createBrother({ orgId: b.id, name: "B1" });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const dbA = _dbWithClient(a.id, appPrisma as any);
    const fromA = await dbA.member.listRoster();
    expect(fromA.map((r: { name: string }) => r.name).sort()).toEqual(["A1", "A2"]);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const dbB = _dbWithClient(b.id, appPrisma as any);
    const fromB = await dbB.member.listRoster();
    expect(fromB.map((r: { name: string }) => r.name)).toEqual(["B1"]);
  });

  it("db() count is org-scoped under enforcing RLS", async () => {
    const a = await createOrg("Alpha", "alpha");
    const b = await createOrg("Beta", "beta");
    await createBrother({ orgId: a.id });
    await createBrother({ orgId: a.id });
    await createBrother({ orgId: b.id });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(await _dbWithClient(a.id, appPrisma as any).member.count()).toBe(2);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(await _dbWithClient(b.id, appPrisma as any).member.count()).toBe(1);
  });

  it("db() cross-org read returns zero rows when app.org_id is not set", async () => {
    // Sanity: without SET LOCAL, appPrisma reads nothing under enforcing RLS
    // (the baseline failure mode that Phase 2 fixes).
    const a = await createOrg("Alpha", "alpha");
    await createBrother({ orgId: a.id, name: "A1" });

    // Reading via appPrisma without any SET LOCAL — app.org_id stays '' → zero rows.
    const rows = await appPrisma.brother.findMany();
    expect(rows).toEqual([]);
  });

  it("db() transaction wrapper sets app.org_id for relation-scoped tables", async () => {
    const a = await createOrg("Alpha", "alpha");
    const b = await createOrg("Beta", "beta");
    await createTransaction({ orgId: a.id, description: "A tx" });
    await createTransaction({ orgId: b.id, description: "B tx" });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fromA = await _dbWithClient(a.id, appPrisma as any).transaction.findMany();
    expect(fromA.map((r: { description: string }) => r.description)).toEqual(["A tx"]);
  });
});

describe("RLS: ChatAttachment (Ask Chapt files)", () => {
  async function seedFiles() {
    const a = await createOrg("Alpha", "alpha");
    const b = await createOrg("Beta", "beta");
    const ownerA = await createBrother({ orgId: a.id });
    const ownerB = await createBrother({ orgId: b.id });
    const row = (orgId: number, ownerId: number, filename: string) => ({
      publicId: crypto.randomUUID(), organizationId: orgId, ownerId, threadId: "t", filename, kind: "txt",
      sizeBytes: 1, sha256: filename, unitCount: 1, charCount: 1, content: { type: "text", units: [] },
      expiresAt: new Date(Date.now() + 86_400_000),
    });
    await testPrisma.chatAttachment.create({ data: row(a.id, ownerA.id, "a.txt") });
    await testPrisma.chatAttachment.create({ data: row(b.id, ownerB.id, "b.txt") });
    return { a, b, ownerA, ownerB, row };
  }

  it("a raw read with no WHERE sees only the active org's files", async () => {
    const { a } = await seedFiles();
    const fromA = await asOrg(a.id, tx => tx.chatAttachment.findMany({ select: { filename: true } }));
    expect(fromA.map(r => r.filename)).toEqual(["a.txt"]);
    expect(await asOrg(null, tx => tx.chatAttachment.count())).toBe(0);
  });

  it("WITH CHECK blocks inserting a file into another org", async () => {
    const { a, b, ownerB, row } = await seedFiles();
    await expect(asOrg(a.id, tx => tx.chatAttachment.create({ data: row(b.id, ownerB.id, "sneak.txt") }))).rejects.toThrow();
  });

  it("the scoped delegate reads and writes under enforcing RLS", async () => {
    const { a, b, ownerA, ownerB } = await seedFiles();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const dbA = _dbWithClient(a.id, appPrisma as any);
    expect((await dbA.chatAttachment.forOwner(ownerA.id).listMeta("t")).map(r => r.filename)).toEqual(["a.txt"]);
    // B's owner id in A's org: nothing, by both the owner filter and RLS.
    expect(await dbA.chatAttachment.forOwner(ownerB.id).listMeta("t")).toEqual([]);
    const created = await dbA.chatAttachment.forOwner(ownerA.id).create({
      publicId: crypto.randomUUID(), threadId: "t", filename: "new.txt", kind: "txt", sizeBytes: 1, sha256: "n",
      unitCount: 1, charCount: 1, content: { type: "text", units: [] }, expiresAt: new Date(Date.now() + 86_400_000),
    });
    expect(created.filename).toBe("new.txt");
    expect(await dbA.chatAttachment.orgActiveChars()).toBe(2);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(await _dbWithClient(b.id, appPrisma as any).chatAttachment.orgActiveChars()).toBe(1);
  });
});

describe("RLS: AiUsage (Ask Chapt daily allowance)", () => {
  const day = new Date("2026-12-04T00:00:00Z");

  it("counts turns per member per org per day, and each org sees only its own", async () => {
    const a = await createOrg("Alpha", "alpha");
    const b = await createOrg("Beta", "beta");
    const m = await createBrother({ orgId: a.id });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const dbA = _dbWithClient(a.id, appPrisma as any);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const dbB = _dbWithClient(b.id, appPrisma as any);
    expect(await dbA.aiUsage.forMember(m.id).takeTurn(day)).toBe(1);
    expect(await dbA.aiUsage.forMember(m.id).takeTurn(day)).toBe(2);
    // The same person in another org starts their own count.
    expect(await dbB.aiUsage.forMember(m.id).takeTurn(day)).toBe(1);
    // A new day starts over.
    expect(await dbA.aiUsage.forMember(m.id).takeTurn(new Date("2026-12-05T00:00:00Z"))).toBe(1);
    await dbA.aiUsage.forMember(m.id).addTokens(day, { prompt: 1000, cached: 800, completion: 50 });

    const rowsA = await asOrg(a.id, tx => tx.aiUsage.findMany({ where: { day }, select: { turns: true, promptTokens: true, cachedTokens: true, completionTokens: true } }));
    expect(rowsA).toEqual([{ turns: 2, promptTokens: 1000, cachedTokens: 800, completionTokens: 50 }]);
    expect(await asOrg(b.id, tx => tx.aiUsage.count())).toBe(1);
    expect(await asOrg(null, tx => tx.aiUsage.count())).toBe(0);
  });

  it("concurrent turns all count", async () => {
    const a = await createOrg("Alpha", "alpha");
    const m = await createBrother({ orgId: a.id });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const dbA = _dbWithClient(a.id, appPrisma as any);
    const totals = await Promise.all(Array.from({ length: 5 }, () => dbA.aiUsage.forMember(m.id).takeTurn(day)));
    expect([...totals].sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it("WITH CHECK blocks writing usage into another org", async () => {
    const a = await createOrg("Alpha", "alpha");
    const b = await createOrg("Beta", "beta");
    const m = await createBrother({ orgId: b.id });
    await expect(asOrg(a.id, tx => tx.aiUsage.create({ data: { organizationId: b.id, brotherId: m.id, day, turns: 1 } }))).rejects.toThrow();
  });
});
