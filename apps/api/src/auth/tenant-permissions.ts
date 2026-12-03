import type { Prisma } from "@r360/database";
import type { AuthenticatedIdentity } from "./oidc-access.guard.js";

export async function activeTenantPermissions(client: Prisma.TransactionClient, tenantId: string, { issuer, subject }: AuthenticatedIdentity) {
  const membership = await client.tenantMembership.findUnique({
    where: { tenantId_issuer_subject: { tenantId, issuer, subject } },
    select: { active: true, permissions: true },
  });
  return membership?.active ? membership.permissions : [];
}
