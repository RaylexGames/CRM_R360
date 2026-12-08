import { ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { CaseService, Prisma, TenantPermission } from "@r360/database";
import { mediationCaseSchema, mediationIntakeSchema, type MediationIntake } from "@r360/shared";
import type { AuthenticatedIdentity } from "../auth/oidc-access.guard.js";
import { activeTenantPermissions } from "../auth/tenant-permissions.js";
import { DatabaseService } from "../database.module.js";

const receiptSelect = { caseId: true, folio: true } as const;
const rowSelect = { ...receiptSelect, insuredName: true, incidentNumber: true, entity: true, createdAt: true } as const;
const pageSize = 25;
type MediationRow = Prisma.MediationGetPayload<{ select: typeof rowSelect }>;

function serialize(row: MediationRow) {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

@Injectable()
export class MediationService {
  constructor(private readonly database: DatabaseService) {}

  async list(tenantId: string, actor: AuthenticatedIdentity, search?: string, before?: number) {
    const client = this.database.client;
    const permissions = await activeTenantPermissions(client, tenantId, actor);
    const canRead = permissions.includes(TenantPermission.MEDIATION_READ);
    const canCreate = permissions.includes(TenantPermission.MEDIATION_CREATE);
    if (!canRead && !canCreate) throw new ForbiddenException("Tu cuenta no tiene acceso a Mediación.");

    const folio = search?.match(/^(?:MED-)?(\d{1,10})$/i)?.[1];
    const folioNumber = folio ? Number(folio) : undefined;
    const match = search ? { contains: search.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" } as const : undefined;
    const rows = canRead ? await client.mediation.findMany({
      where: {
        tenantId,
        ...(before ? { folio: { lt: before } } : {}),
        ...(match ? { OR: [
          { incidentNumber: match }, { insuredName: match },
          ...(folioNumber && folioNumber <= 2_147_483_647 ? [{ folio: folioNumber }] : []),
        ] } : {}),
      },
      orderBy: { folio: "desc" },
      select: rowSelect,
      take: pageSize + 1,
    }) : [];
    const page = rows.slice(0, pageSize);
    return { canRead, canCreate, items: page.map(serialize), nextBefore: rows.length > pageSize ? page[pageSize - 1].folio : null };
  }

  async create(tenantId: string, actor: AuthenticatedIdentity, caseId: string, input: MediationIntake) {
    await this.require(tenantId, actor, TenantPermission.MEDIATION_CREATE);
    const intake = mediationIntakeSchema.parse(input);
    const client = this.database.client;

    try {
      return await client.$transaction(async (tx) => {
        await tx.case.create({ data: { tenantId, id: caseId, service: CaseService.MEDIATION } });
        const { lastNumber } = await tx.mediationCounter.upsert({
          where: { tenantId }, create: { tenantId, lastNumber: 1 }, update: { lastNumber: { increment: 1 } },
        });
        return tx.mediation.create({
          data: {
            tenantId, caseId, folio: lastNumber, intake,
            insuredName: intake.insuredName, incidentNumber: intake.incidentNumber, entity: intake.entity,
            actorIssuer: actor.issuer, actorSubject: actor.subject,
          },
          select: receiptSelect,
        });
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
      const existing = await client.mediation.findUnique({
        where: { tenantId_caseId: { tenantId, caseId }, actorIssuer: actor.issuer, actorSubject: actor.subject },
        select: { ...receiptSelect, intake: true },
      });
      if (!existing) throw new ConflictException("La clave de guardado ya se usó.");
      const parsed = mediationIntakeSchema.parse(existing.intake);
      if (JSON.stringify(parsed) !== JSON.stringify(intake)) throw new ConflictException("La clave de guardado ya se usó con otros datos.");
      return { caseId: existing.caseId, folio: existing.folio };
    }
  }

  async detail(tenantId: string, actor: AuthenticatedIdentity, caseId: string) {
    await this.require(tenantId, actor, TenantPermission.MEDIATION_READ);
    const row = await this.database.client.mediation.findUnique({
      where: { tenantId_caseId: { tenantId, caseId } },
      select: { ...rowSelect, intake: true },
    });
    if (!row) throw new NotFoundException("No se encontró el expediente.");
    return mediationCaseSchema.parse({ ...serialize(row), intake: row.intake });
  }

  private async require(tenantId: string, actor: AuthenticatedIdentity, permission: TenantPermission) {
    const permissions = await activeTenantPermissions(this.database.client, tenantId, actor);
    if (!permissions.includes(permission)) throw new ForbiddenException("Tu perfil no permite esta operación en Mediación.");
  }
}
