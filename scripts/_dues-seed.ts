// Throwaway seed for the isolated Dues round-trip test (never the real DB).
import { randomUUID } from "node:crypto";
import { testPrisma } from "../tests/setup/prisma";
import { createBrother, createOrg, createSemester } from "../tests/setup/factories";

(async () => {
  if (!process.env.TEST_DATABASE_URL?.includes("54331")) throw new Error("refusing: not the throwaway DB");
  const org = await createOrg("Oozma Kappa", "ok-test");
  await testPrisma.organizationConfig.create({ data: { organizationId: org.id, openingBalance: 1200, openingBalanceCents: BigInt(120000), duesLedgerStartedAt: new Date() } as never });
  await createSemester({ orgId: org.id, label: "FA26", isActive: true, startDate: "2026-08-15", endDate: "2026-12-15" });
  const names = ["Thalha Thabish", "Dev Okafor", "Jordan Tao", "Maya Rivera", "Leo Park", "Wes Thornton", "Tariq Aziz", "Zane Fowler", "Cyrus Pak", "Remy Dubois", "Priya Shah", "Owen Patel"];
  const ids: Record<string, number> = {};
  for (const [i, n] of names.entries()) {
    const b = await createBrother({ orgId: org.id, name: n, isOrgAdmin: i < 2 });
    await testPrisma.brother.update({ where: { id: b.id }, data: { authUserId: randomUUID() } });
    ids[n] = b.id;
  }
  const role = (name: string, rank: number) => testPrisma.role.create({ data: { organizationId: org.id, name, rank } });
  const pres = await role("President", 30), tre = await role("Treasurer", 20), soc = await role("Social chair", 10);
  await testPrisma.brotherRole.createMany({ data: [
    { brotherId: ids["Thalha Thabish"], roleId: pres.id, organizationId: org.id },
    { brotherId: ids["Dev Okafor"], roleId: tre.id, organizationId: org.id },
    { brotherId: ids["Dev Okafor"], roleId: soc.id, organizationId: org.id },
    { brotherId: ids["Jordan Tao"], roleId: soc.id, organizationId: org.id },
  ] });
  console.log(JSON.stringify({ orgId: org.id, ids }));
  await testPrisma.$disconnect();
})();
