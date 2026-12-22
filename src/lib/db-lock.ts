import type { Prisma } from "@prisma/client";

/**
 * Transaction-scoped advisory lock. Serialises work for one key (for example "user:quiz") so two
 * simultaneous requests cannot both pass an attempt-limit check. Released automatically at commit or rollback.
 */
export async function advisoryLock(tx: Prisma.TransactionClient, key: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
}
