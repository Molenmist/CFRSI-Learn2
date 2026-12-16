
import { PrismaClient, type Prisma } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

/**
 * Automatically enables PgBouncer compatibility for Supabase
 * transaction pooler connections.
 */
function getDatasourceUrl(): string | undefined {
  const configuredUrl = process.env.DATABASE_URL;
  if (!configuredUrl) return undefined;

  try {
    const url = new URL(configuredUrl);

    const isSupabaseTransactionPooler =
      url.port === "6543" ||
      url.hostname.endsWith(".pooler.supabase.com");

    if (
      isSupabaseTransactionPooler &&
      !url.searchParams.has("pgbouncer")
    ) {
      url.searchParams.set("pgbouncer", "true");
    }

    return url.toString();
  } catch {
    return configuredUrl;
  }
}

const datasourceUrl = getDatasourceUrl();

const prismaOptions: Prisma.PrismaClientOptions = datasourceUrl
  ? {
      datasources: {
        db: {
          url: datasourceUrl,
        },
      },
    }
  : {};

export const prisma =
  globalForPrisma.prisma ?? new PrismaClient(prismaOptions);

globalForPrisma.prisma = prisma;
