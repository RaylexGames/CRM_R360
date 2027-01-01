import { ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { CaseService, Prisma, TenantPermission } from "@r360/database";
import { mediationCaseSchema, mediationIntakeSchema, mediationNextStage, mediationStages, type MediationIntake, type MediationMovement } from "@r360/shared";
import type { AuthenticatedIdentity } from "../auth/oidc-access.guard.js";
import { activeTenantPermissions } from "../auth/tenant-permissions.js";
import { z } from "zod";
import { evidenceList, requireEvidence, storeEvidence, streamEvidence } from "../case-evidence/case-evidence.js";
import type { UploadedEvidence } from "../case-evidence/file-format.js";
import { DatabaseService } from "../database.module.js";

const receiptSelect = { caseId: true, folio: true } as const;
const rowSelect = { ...receiptSelect, insuredName: true, incidentNumber: true, entity: true, createdAt: true, stage: true } as const;
const pageSize = 25;
const stageSchema = z.enum(mediationStages);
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
    return this.database.client.$transaction(async (tx) => {
      const permissions = await this.require(tenantId, actor, TenantPermission.MEDIATION_READ, tx);
      const row = await tx.mediation.findUnique({
        where: { tenantId_caseId: { tenantId, caseId } },
        select: {
          ...rowSelect, intake: true, revision: true, events: { orderBy: { revision: "desc" } },
          case: { select: { evidence: evidenceList } },
        },
      });
      if (!row) throw new NotFoundException("No se encontró el expediente.");
      const { events, case: related, ...record } = row;
      return mediationCaseSchema.parse({
        ...serialize(record), intake: record.intake, revision: record.revision, files: related.evidence,
        canOperate: permissions.includes(TenantPermission.MEDIATION_OPERATE),
        events: events.map((event) => ({
          revision: event.revision, date: event.createdAt.toISOString(), movement: event.movement,
          ownAction: event.actorIssuer === actor.issuer && event.actorSubject === actor.subject,
        })),
      });
    }, { isolationLevel: "RepeatableRead" });
  }

  apply(tenantId: string, actor: AuthenticatedIdentity, caseId: string, revision: number, movement: MediationMovement) {
    return this.database.client.$transaction(async (tx) => {
      const target = { tenantId, caseId };
      const stage = await this.writableStage(tx, target, actor, revision);
      const next = mediationNextStage(stage, movement.action);
      if (!next) throw new ConflictException("El movimiento no corresponde a la etapa del expediente.");
      if ("supportId" in movement) await requireEvidence(tx, target, movement.supportId);
      await this.advanceRevision(tx, target, revision, next);
      await tx.mediationEvent.create({
        data: { ...target, revision: revision + 1, movement, actorIssuer: actor.issuer, actorSubject: actor.subject },
      });
    });
  }

  upload(tenantId: string, actor: AuthenticatedIdentity, caseId: string, revision: number, file: UploadedEvidence) {
    return this.database.client.$transaction(async (tx) => {
      const target = { tenantId, caseId };
      const stage = await this.writableStage(tx, target, actor, revision);
      if (stage === "concluido" || stage === "sin_convenio") throw new ConflictException("El expediente ya concluyó.");
      await this.advanceRevision(tx, target, revision, stage);
      return storeEvidence(tx, target, actor, file);
    });
  }

  download(tenantId: string, actor: AuthenticatedIdentity, caseId: string, id: string) {
    return this.database.client.$transaction(async (tx) => {
      await this.require(tenantId, actor, TenantPermission.MEDIATION_READ, tx);
      const target = { tenantId, caseId };
      if (!await tx.mediation.findUnique({ where: { tenantId_caseId: target }, select: { caseId: true } })) {
        throw new NotFoundException("No se encontró el expediente.");
      }
      return streamEvidence(tx, target, id);
    });
  }

  private async writableStage(tx: Prisma.TransactionClient, target: { tenantId: string; caseId: string }, actor: AuthenticatedIdentity, revision: number) {
    const permissions = await this.require(target.tenantId, actor, TenantPermission.MEDIATION_READ, tx);
    if (!permissions.includes(TenantPermission.MEDIATION_OPERATE)) throw new ForbiddenException("Tu perfil no permite dar seguimiento.");
    const record = await tx.mediation.findUnique({ where: { tenantId_caseId: target }, select: { stage: true, revision: true } });
    if (!record) throw new NotFoundException("No se encontró el expediente.");
    if (record.revision !== revision) throw new ConflictException("El expediente cambió. Actualízalo antes de guardar.");
    return stageSchema.parse(record.stage);
  }

  private async advanceRevision(tx: Prisma.TransactionClient, target: { tenantId: string; caseId: string }, revision: number, stage: string) {
    const result = await tx.mediation.updateMany({ where: { ...target, revision }, data: { stage, revision: { increment: 1 } } });
    if (result.count !== 1) throw new ConflictException("El expediente cambió. Actualízalo antes de guardar.");
  }

  private async require(tenantId: string, actor: AuthenticatedIdentity, permission: TenantPermission, client: Prisma.TransactionClient = this.database.client) {
    const permissions = await activeTenantPermissions(client, tenantId, actor);
    if (!permissions.includes(permission)) throw new ForbiddenException("Tu perfil no permite esta operación en Mediación.");
    return permissions;
  }
}
