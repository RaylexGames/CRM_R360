import { createHash } from "node:crypto";
import { ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { CaseService, Prisma, TenantPermission } from "@r360/database";
import {
  assistanceActionRole, assistanceAvailableActions, assistanceDetailSchema,
  type AssistanceIntake, type AssistanceMovement,
} from "@r360/shared";
import type { AuthenticatedIdentity } from "../auth/oidc-access.guard.js";
import { activeTenantPermissions } from "../auth/tenant-permissions.js";
import { evidenceList, requireEvidence, storeEvidence, streamEvidence } from "../case-evidence/case-evidence.js";
import type { UploadedEvidence } from "../case-evidence/file-format.js";
import { DatabaseService } from "../database.module.js";

const summarySelect = {
  caseId: true, folio: true, createdAt: true, account: true, incidentNumber: true,
  entity: true, mode: true, stage: true, detention: true,
} as const;
const receiptSelect = { caseId: true, folio: true } as const;
const pageSize = 25;
const situationSchema = assistanceDetailSchema.pick({ stage: true, mode: true, detention: true });

type Summary = Prisma.AutomotiveAssistanceGetPayload<{ select: typeof summarySelect }>;

function summary(row: Summary) {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

const nextStage = {
  asignar: "asignado", aceptar: "aceptado", salir: "en_traslado",
  arribar: "arribo", contactar: "contacto", turnar: "tramite",
  solicitar_cierre: "en_revision", devolver_cierre: "tramite", aprobar_cierre: "concluido",
} as const;

const rolePermissions = {
  operate: TenantPermission.AUTOMOTIVE_ASSISTANCE_OPERATE,
  coordinate: TenantPermission.AUTOMOTIVE_ASSISTANCE_COORDINATE,
  review: TenantPermission.AUTOMOTIVE_ASSISTANCE_APPROVE,
};

@Injectable()
export class AutomotiveAssistanceService {
  constructor(private readonly database: DatabaseService) {}

  async list(tenantId: string, actor: AuthenticatedIdentity, filters: { reference?: string; before?: number }) {
    const client = this.database.client;
    const permissions = await activeTenantPermissions(client, tenantId, actor);
    const canRead = permissions.includes(TenantPermission.AUTOMOTIVE_ASSISTANCE_READ);
    const canCreate = permissions.includes(TenantPermission.AUTOMOTIVE_ASSISTANCE_CREATE);
    if (!canRead && !canCreate) throw new ForbiddenException("Tu cuenta no tiene acceso a Asistencia Legal Automovilística.");
    const { reference, before } = filters;
    const folio = reference && /^\d{1,10}$/.test(reference) ? Number(reference) : undefined;
    const rows = canRead ? await client.automotiveAssistance.findMany({
      where: {
        tenantId,
        AND: [
          ...(before ? [{ folio: { lt: before } }] : []),
          ...(reference ? [{ OR: [
            { incidentNumber: reference }, { policyNumber: reference },
            ...(folio !== undefined && folio <= 2_147_483_647 ? [{ folio }] : []),
          ] }] : []),
        ],
      },
      select: summarySelect,
      orderBy: { folio: "desc" },
      take: pageSize + 1,
    }) : [];
    const page = rows.slice(0, pageSize);
    return {
      canRead, canCreate, canOperate: canRead && permissions.includes(TenantPermission.AUTOMOTIVE_ASSISTANCE_OPERATE),
      items: page.map(summary),
      nextBefore: rows.length > pageSize ? page.at(-1)?.folio ?? null : null,
    };
  }

  async create(tenantId: string, actor: AuthenticatedIdentity, caseId: string, intake: AssistanceIntake) {
    const client = this.database.client;
    await this.assertPermission(client, tenantId, actor, TenantPermission.AUTOMOTIVE_ASSISTANCE_CREATE);
    const creationFingerprint = createHash("sha256").update(JSON.stringify(intake)).digest("hex");
    try {
      return await client.$transaction(async (tx) => {
        await tx.case.create({ data: { tenantId, id: caseId, service: CaseService.AUTOMOTIVE_ASSISTANCE } });
        const { lastNumber } = await tx.automotiveAssistanceCounter.upsert({
          where: { tenantId },
          create: { tenantId, lastNumber: 200_001 },
          update: { lastNumber: { increment: 1 } },
        });
        return tx.automotiveAssistance.create({
          data: {
            tenantId, caseId, folio: lastNumber, creationFingerprint, intake,
            account: intake.account, incidentNumber: intake.incidentNumber, policyNumber: intake.policyNumber,
            entity: intake.entity, mode: intake.mode, detention: intake.detention,
            events: { create: { revision: 0, actorIssuer: actor.issuer, actorSubject: actor.subject, movement: { action: "recibir" } } },
          },
          select: receiptSelect,
        });
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
      const existing = await client.automotiveAssistance.findUnique({
        where: { tenantId_caseId: { tenantId, caseId } },
        select: { ...receiptSelect, creationFingerprint: true },
      });
      if (existing?.creationFingerprint !== creationFingerprint) {
        throw new ConflictException("El identificador de guardado ya se usó con otros datos.");
      }
      return { caseId: existing.caseId, folio: existing.folio };
    }
  }

  detail(tenantId: string, actor: AuthenticatedIdentity, caseId: string, before?: number) {
    return this.database.client.$transaction(async (tx) => {
      const permissions = await this.assertPermission(tx, tenantId, actor, TenantPermission.AUTOMOTIVE_ASSISTANCE_READ);
      const record = await tx.automotiveAssistance.findUnique({
        where: { tenantId_caseId: { tenantId, caseId } },
        select: {
          ...summarySelect, intake: true, revision: true, lawyer: true, case: { select: { evidence: evidenceList } },
          events: {
            where: before === undefined ? {} : { revision: { lt: before } },
            orderBy: { revision: "desc" }, take: pageSize + 1,
          },
        },
      });
      if (!record) throw new NotFoundException("No se encontró el expediente.");
      const { intake, events, revision, lawyer, case: related, ...row } = record;
      const page = events.slice(0, pageSize);
      return assistanceDetailSchema.parse({
        ...summary(row), intake, revision, lawyer, files: related.evidence,
        canCoordinate: permissions.includes(rolePermissions.coordinate),
        canApprove: permissions.includes(rolePermissions.review),
        events: page.map((event) => ({
          revision: event.revision, date: event.createdAt.toISOString(), movement: event.movement,
          ownAction: event.actorIssuer === actor.issuer && event.actorSubject === actor.subject,
        })),
        nextEventBefore: events.length > pageSize ? page.at(-1)?.revision ?? null : null,
      });
    }, { isolationLevel: "RepeatableRead" });
  }

  apply(tenantId: string, actor: AuthenticatedIdentity, caseId: string, revision: number, movement: AssistanceMovement) {
    return this.database.client.$transaction(async (tx) => {
      await this.assertPermission(tx, tenantId, actor, TenantPermission.AUTOMOTIVE_ASSISTANCE_READ, rolePermissions[assistanceActionRole(movement.action)]);
      const target = { tenantId, caseId };
      const record = await tx.automotiveAssistance.findUnique({
        where: { tenantId_caseId: target },
        select: { revision: true, mode: true, stage: true, detention: true },
      });
      if (!record) throw new NotFoundException("No se encontró el expediente.");
      if (record.revision !== revision) throw new ConflictException("El expediente cambió. Actualízalo antes de guardar.");
      if (!assistanceAvailableActions(situationSchema.parse(record)).includes(movement.action)) {
        throw new ConflictException("Este movimiento no corresponde al estado actual del expediente.");
      }
      if (movement.action === "solicitar_cierre") await requireEvidence(tx, target, movement.supportId);
      const { action } = movement;
      const result = await tx.automotiveAssistance.updateMany({
        where: { ...target, revision },
        data: {
          revision: { increment: 1 },
          ...(action in nextStage ? { stage: nextStage[action as keyof typeof nextStage] } : {}),
          ...(action === "asignar" ? { lawyer: movement.lawyer } : {}),
          ...(action === "registrar_detencion" ? { detention: "detenida" } : {}),
          ...(action === "registrar_liberacion" ? { detention: "liberada" } : {}),
        },
      });
      if (result.count !== 1) throw new ConflictException("El expediente cambió. Actualízalo antes de guardar.");
      await tx.automotiveAssistanceEvent.create({
        data: { ...target, revision: revision + 1, movement, actorIssuer: actor.issuer, actorSubject: actor.subject },
      });
    });
  }

  upload(tenantId: string, actor: AuthenticatedIdentity, caseId: string, revision: number, file: UploadedEvidence) {
    return this.database.client.$transaction(async (tx) => {
      await this.assertPermission(tx, tenantId, actor, TenantPermission.AUTOMOTIVE_ASSISTANCE_READ, rolePermissions.coordinate);
      const target = { tenantId, caseId };
      const result = await tx.automotiveAssistance.updateMany({
        where: { ...target, revision, stage: "tramite" }, data: { revision: { increment: 1 } },
      });
      if (result.count !== 1) {
        const record = await tx.automotiveAssistance.findUnique({ where: { tenantId_caseId: target }, select: { caseId: true } });
        if (!record) throw new NotFoundException("No se encontró el expediente.");
        throw new ConflictException("Actualiza el expediente y adjunta constancias durante Trámite.");
      }
      return storeEvidence(tx, target, actor, file);
    });
  }

  download(tenantId: string, actor: AuthenticatedIdentity, caseId: string, id: string) {
    return this.database.client.$transaction(async (tx) => {
      await this.assertPermission(tx, tenantId, actor, TenantPermission.AUTOMOTIVE_ASSISTANCE_READ);
      const target = { tenantId, caseId };
      if (!await tx.automotiveAssistance.findUnique({ where: { tenantId_caseId: target }, select: { caseId: true } })) {
        throw new NotFoundException("No se encontró el expediente.");
      }
      return streamEvidence(tx, target, id);
    });
  }

  private async assertPermission(client: Prisma.TransactionClient, tenantId: string, actor: AuthenticatedIdentity, ...required: TenantPermission[]) {
    const permissions = await activeTenantPermissions(client, tenantId, actor);
    if (!required.every((permission) => permissions.includes(permission))) {
      throw new ForbiddenException("Tu cuenta no tiene permiso para esta operación.");
    }
    return permissions;
  }
}
