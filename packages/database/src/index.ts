import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/client.js";

export function createDatabaseClient(connectionString: string) {
  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
      connectionTimeoutMillis: 2_000,
      statement_timeout: 2_000,
    }),
  });
}

export { CaseService, Prisma, TenantPermission } from "./generated/client.js";
