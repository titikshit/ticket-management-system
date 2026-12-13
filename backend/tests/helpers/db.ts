import { prisma } from "../../src/lib/prisma.js";

/**
 * Truncate all tables between tests so each test starts with a clean database.
 * Must be called in a beforeEach or beforeAll block.
 */
export async function truncateTables(): Promise<void> {
  const tablenames = await prisma.$queryRaw<
    { tablename: string }[]
  >`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`;

  if (tablenames.length === 0) return;

  const tables = tablenames.map((t) => `"public"."${t.tablename}"`).join(", ");

  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`);
}