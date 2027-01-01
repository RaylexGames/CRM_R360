import { createHash } from "node:crypto";
import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { CaseService as CaseServiceKind, Prisma } from "@r360/database";
import {
  vehicleManagementCaptureSchema,
  vehicleProcedureTypes,
  type VehicleManagementSearchSection,
  type vehicleManagementTraySchema,
  type VehicleDocumentReceipt,
  type VehicleManagementCapturePage,
  type VehicleManagementDashboard,
  type VehicleManagementAssignmentHistory,
} from "@r360/shared";
import { z } from "zod";
import { DatabaseService } from "../database.module.js";
import { CaseService } from "../cases/case.service.js";

const captureOmit = { creationFingerprint: true, ownerIssuer: true, ownerSubject: true, awaitingReview: true } as const;
const unassigned = { ownerIssuer: null, ownerSubject: null };

type Actor = { issuer: string; subject: string };
export type CaptureListFilter = {
  tray?: z.infer<typeof vehicleManagementTraySchema>;
  reference?: string;
  search?: string;
  searchSection?: VehicleManagementSearchSection;
  openingDate?: string;
  reviewAccess?: boolean;
};

function owner(actor: Actor) {
  return { ownerIssuer: actor.issuer, ownerSubject: actor.subject };
}

function captureSearch(search: string, section: VehicleManagementSearchSection, actor: Actor): Prisma.VehicleManagementCaptureWhereInput {
  const match = { contains: search.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" } as const;
  const filters: Prisma.VehicleManagementCaptureWhereInput[] = [];
  const include = (group: VehicleManagementSearchSection) => section === "todos" || section === group;

  if (include("tramite")) {
    const procedures = vehicleProcedureTypes.filter((procedure) => procedure.toLowerCase().includes(search.toLowerCase()));
    filters.push({ folio: match }, { entity: match }, { municipality: match }, { procedures: { hasSome: [...procedures] } });
    if (z.uuid().safeParse(search).success) filters.push({ caseId: search.toLowerCase() });
  }
  if (include("cliente")) filters.push({
    ...owner(actor), OR: [{ clientName: match }, { reporterName: match }, { reporterPhone: match }, { reporterEmail: match }],
  });
  if (include("vehiculo")) filters.push({
    ...owner(actor), OR: [{ vin: match }, { plate: match }, { vehicleBrand: match }, { vehicleModel: match }, { ownerName: match }],
  });
  return { OR: filters };
}

function parseCapture(input: unknown) {
  const {
    vehicle, reporterName, reporterEmail, paymentSource, notes, municipality,
    clientType, clientCurp, clientRfc, ...capture
  } = vehicleManagementCaptureSchema.parse(input);
  return {
    ...capture,
    clientType: clientType ?? null,
    clientCurp: clientCurp ?? null,
    clientRfc: clientRfc ?? null,
    vin: vehicle.vin,
    plate: vehicle.plate || null,
    reporterName: reporterName ?? null,
    reporterEmail: reporterEmail ?? null,
    paymentSource: paymentSource ?? null,
    notes: notes ?? null,
    municipality: municipality ?? null,
    vehicleBrand: vehicle.brand ?? null,
    vehicleModel: vehicle.model ?? null,
    vehicleYear: vehicle.year ?? null,
    ownerName: vehicle.ownerName ?? null,
  };
}

type CaptureFields = Pick<Prisma.VehicleManagementCaptureGetPayload<object>, keyof ReturnType<typeof parseCapture>>;

function fingerprint(capture: CaptureFields) {
  const { clientName, reporterPhone, entity, procedures, vin, plate } = capture;
  const initial = [clientName, reporterPhone, entity, procedures, vin, plate];
  const additional = [
    capture.reporterName, capture.reporterEmail, capture.paymentSource, capture.notes,
    capture.vehicleBrand, capture.vehicleModel, capture.vehicleYear, capture.ownerName,
  ];
  // Conserva la huella anterior para reintentar altas hechas antes de estos campos.
  const fields = additional.some((value) => value !== null) ? [...initial, additional] : initial;
  if (capture.municipality) fields.push(capture.municipality);
  if (capture.clientType) fields.push([capture.clientType, capture.clientCurp, capture.clientRfc]);
  return createHash("sha256").update(JSON.stringify(fields)).digest("hex");
}

@Injectable()
export class VehicleManagementService {
  constructor(
    private readonly cases: CaseService,
    private readonly database: DatabaseService,
  ) {}

  createCase(tenantId: string) {
    return this.cases.create(tenantId, CaseServiceKind.VEHICLE_MANAGEMENT);
  }

  async createCapture(tenantId: string, requestId: string, input: unknown) {
    const accountId = z.uuid().parse(tenantId).toLowerCase();
    const caseId = z.uuid().parse(requestId).toLowerCase();
    const detail = parseCapture(input);
    const creationFingerprint = fingerprint(detail);
    const service = CaseServiceKind.VEHICLE_MANAGEMENT;
    const client = this.database.client;

    try {
      return await client.case.create({
        data: {
          id: caseId,
          tenantId: accountId,
          service,
          vehicleManagementCapture: { create: { ...detail, creationFingerprint } },
        },
        include: { vehicleManagementCapture: { omit: captureOmit } },
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;

      // La clave primaria por cuenta arbitra reintentos concurrentes.
      const existing = await client.case.findUnique({
        where: { tenantId_id: { tenantId: accountId, id: caseId }, service },
        include: { vehicleManagementCapture: { omit: { ownerIssuer: true, ownerSubject: true, awaitingReview: true } } },
      });
      if (existing?.vehicleManagementCapture) {
        const { creationFingerprint: original, ...capture } = existing.vehicleManagementCapture;
        if ((original ?? fingerprint(capture)) === creationFingerprint) {
          // El permiso de crear por sí solo no permite consultar correcciones ajenas.
          return {
            ...existing,
            vehicleManagementCapture: {
              ...capture, ...detail, documents: [], documentsUpdatedAt: null, revision: 0,
              procedureStages: [], closedAt: null,
            },
          };
        }
      }
      throw new ConflictException("El identificador de guardado ya se usó para otro expediente o datos distintos.");
    }
  }

  async saveDocuments(tenantId: string, caseId: string, revision: number, documents: VehicleDocumentReceipt[], actor: Actor) {
    const client = this.database.client.vehicleManagementCapture;
    const where = { tenantId_caseId: { tenantId, caseId }, ...owner(actor) };
    const current = await client.findUnique({ where, select: { caseId: true } });
    if (!current) throw new NotFoundException("No se encontró la captura en esta cuenta.");

    try {
      return await client.update({
        where: { ...where, revision, closedAt: null },
        data: { documents, documentsUpdatedAt: new Date(), revision: { increment: 1 } },
        omit: captureOmit,
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2025") throw error;
      throw new ConflictException("El expediente cambió. Consulta la versión más reciente antes de registrar documentos.");
    }
  }

  async correctCapture(tenantId: string, caseId: string, expectedRevision: number, input: unknown, actor: Actor) {
    const accountId = z.uuid().parse(tenantId);
    const id = z.uuid().parse(caseId);
    const revision = z.number().int().nonnegative().parse(expectedRevision);
    const detail = parseCapture(input);
    const client = this.database.client.vehicleManagementCapture;
    const key = { tenantId_caseId: { tenantId: accountId, caseId: id } };
    const current = await client.findUnique({ where: { ...key, ...owner(actor) } });
    if (!current) throw new NotFoundException("No se encontró la captura en esta cuenta.");
    if (current.closedAt) throw new ConflictException("El expediente está concluido.");
    if (Array.isArray(current.procedureStages) && current.procedureStages.length > 0 &&
        (current.procedures.length !== detail.procedures.length ||
          current.procedures.some((procedure, index) => procedure !== detail.procedures[index]))) {
      throw new ConflictException("Los trámites con seguimiento conservan su catálogo original.");
    }

    // Una corrección desde un cliente de API anterior conserva la clasificación ya registrada.
    const clientIdentity = detail.clientType === null
      ? { clientType: current.clientType, clientCurp: current.clientCurp, clientRfc: current.clientRfc }
      : { clientType: detail.clientType, clientCurp: detail.clientCurp, clientRfc: detail.clientRfc };
    try {
      return await client.update({
        where: { ...key, ...owner(actor), revision },
        data: {
          ...detail,
          ...clientIdentity,
          revision: { increment: 1 },
          creationFingerprint: current.creationFingerprint ?? fingerprint(current),
        },
        omit: captureOmit,
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2025") throw error;
      throw new ConflictException("La captura cambió. Consulta la versión más reciente antes de corregirla.");
    }
  }

  async claimCapture(tenantId: string, caseId: string, revision: number, actor: Actor) {
    return this.database.client.$transaction(async (client) => {
      const target = { tenantId, caseId };
      const changed = await client.vehicleManagementCapture.updateMany({
        where: { ...target, ...unassigned, revision, closedAt: null },
        data: { ...owner(actor), revision: { increment: 1 } },
      });
      if (changed.count) {
        await client.vehicleCaptureAssignmentEvent.create({
          data: { ...target, actorIssuer: actor.issuer, actorSubject: actor.subject, action: "CLAIMED" },
        });
      }
      const capture = await client.vehicleManagementCapture.findFirst({
        where: { ...target, ...owner(actor) },
        omit: captureOmit,
      });
      if (!capture) throw new ConflictException("El expediente ya no está disponible en la bandeja común.");
      return capture;
    });
  }

  async releaseCapture(tenantId: string, caseId: string, revision: number, reason: string, actor: Actor) {
    await this.database.client.$transaction(async (client) => {
      const target = { tenantId, caseId };
      const changed = await client.vehicleManagementCapture.updateMany({
        where: { ...target, ...owner(actor), revision, closedAt: null },
        data: { ...unassigned, revision: { increment: 1 } },
      });
      if (!changed.count) throw new ConflictException("El expediente cambió o ya no está a tu cargo.");
      await client.vehicleCaptureAssignmentEvent.create({
        data: { ...target, actorIssuer: actor.issuer, actorSubject: actor.subject, action: "RELEASED", reason },
      });
    });
  }

  async assignmentHistory(tenantId: string, caseId: string, actor: Actor): Promise<VehicleManagementAssignmentHistory | null> {
    const events = await this.database.client.vehicleCaptureAssignmentEvent.findMany({
      where: { tenantId, caseId, capture: owner(actor) },
      select: { action: true, createdAt: true, reason: true, actorIssuer: true, actorSubject: true },
      orderBy: { id: "desc" },
      take: 20,
    });
    // Toda toma válida guarda un evento en la misma transacción que asigna al responsable.
    if (events.length === 0) return null;

    return events.map((event) => ({
      action: event.action,
      date: event.createdAt.toISOString(),
      ownAction: event.actorIssuer === actor.issuer && event.actorSubject === actor.subject,
      reason: event.reason,
    }));
  }

  async dashboard(tenantId: string, actor: Actor, access: { canCreate: boolean; canRead: boolean; canEdit: boolean; canReview: boolean },
    client: Prisma.TransactionClient): Promise<VehicleManagementDashboard> {
    const { canCreate, canRead, canEdit, canReview } = access;
    if (!canRead) return { canCreate, canRead, counts: { own: null, available: null, review: null }, recent: [] };

    const captures = client.vehicleManagementCapture;
    const [own, available, review, recent] = await Promise.all([
      captures.count({ where: { tenantId, ...owner(actor) } }),
      canEdit ? captures.count({ where: { tenantId, ...unassigned, closedAt: null } }) : null,
      canReview ? captures.count({ where: { tenantId, awaitingReview: true } }) : null,
      this.listCaptures(tenantId, actor, canEdit, undefined, {}, client, 5),
    ]);
    return { canCreate, canRead, counts: { own, available, review }, recent: recent.items };
  }

  async listCaptures(tenantId: string, actor: Actor, includePool: boolean, after?: string, filter: CaptureListFilter = {},
    client: Prisma.TransactionClient = this.database.client, pageSize = 20): Promise<VehicleManagementCapturePage> {
    const reviewTray = filter.tray === "revision";
    if (reviewTray && !filter.reviewAccess) return { items: [], nextCursor: null };
    if (filter.tray === "comun" && !includePool) return { items: [], nextCursor: null };
    const visibility: Prisma.VehicleManagementCaptureWhereInput[] = filter.tray === "comun" ? [unassigned] : [owner(actor)];
    if (!filter.tray && includePool) visibility.push(unassigned);
    const reference = filter.reference;
    const byFolio = reference?.startsWith("GV-");
    const [openingDay] = filter.openingDate ? await client.$queryRaw<{ start: Date; end: Date }[]>`
      SELECT
        ${filter.openingDate}::date::timestamp AT TIME ZONE 'America/Mexico_City' AS start,
        (${filter.openingDate}::date + 1)::timestamp AT TIME ZONE 'America/Mexico_City' AS end
    ` : [];
    const rows = await client.case.findMany({
      where: {
        tenantId,
        service: CaseServiceKind.VEHICLE_MANAGEMENT,
        ...(openingDay && { createdAt: { gte: openingDay.start, lt: openingDay.end } }),
        ...(reference && !byFolio ? { id: reference.toLowerCase() } : {}),
        vehicleManagementCapture: { is: {
          ...(reviewTray ? { awaitingReview: true } : { OR: visibility }),
          ...(byFolio ? { folio: reference } : {}),
          ...(filter.search ? { AND: captureSearch(filter.search, filter.searchSection ?? "todos", actor) } : {}),
        } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...(after ? { cursor: { tenantId_id: { tenantId, id: after } }, skip: 1 } : {}),
      take: pageSize + 1,
      select: {
        id: true,
        createdAt: true,
        vehicleManagementCapture: { select: { folio: true, clientName: true, entity: true, municipality: true, procedures: true, revision: true, ownerIssuer: true, closedAt: true, vin: true, plate: true } },
      },
    });
    const page = rows.slice(0, pageSize);
    const vins = filter.search && !reviewTray
      ? [...new Set(page.flatMap(({ vehicleManagementCapture: capture }) => capture?.ownerIssuer ? [capture.vin.toUpperCase()] : []))] : [];
    const counts = new Map<string, number>();
    if (vins.length) {
      const groups = await client.vehicleManagementCapture.groupBy({
        by: ["vin"],
        where: { tenantId, ...owner(actor), vin: { in: vins, mode: "insensitive" } },
        _count: true,
      });
      for (const { vin, _count } of groups) {
        const key = vin.toUpperCase();
        counts.set(key, (counts.get(key) ?? 0) + _count);
      }
    }
    return {
      items: page.flatMap(({ id, createdAt, vehicleManagementCapture: capture }) => capture ? [{
        caseId: id,
        folio: capture.folio,
        createdAt: createdAt.toISOString(),
        clientName: reviewTray || capture.ownerIssuer === null ? null : capture.clientName,
        ...(filter.search && !reviewTray && capture.ownerIssuer ? {
          vehicle: { vin: capture.vin, plate: capture.plate, vinCount: counts.get(capture.vin.toUpperCase()) ?? 1 },
        } : {}),
        ...(reviewTray ? { review: true as const } : {}),
        ...(capture.closedAt ? { closed: true as const } : {}),
        entity: capture.entity,
        ...(capture.municipality && { municipality: capture.municipality }),
        procedures: capture.procedures,
        revision: capture.revision,
      }] : []),
      nextCursor: rows.length > pageSize ? page[pageSize - 1].id : null,
      ...(filter.reviewAccess ? { canReview: true as const } : {}),
    };
  }

  findCapture(tenantId: string, caseId: string, actor?: Actor) {
    return this.database.client.vehicleManagementCapture.findUnique({
      where: { tenantId_caseId: { tenantId, caseId }, ...(actor ? owner(actor) : {}) },
      omit: captureOmit,
    });
  }

  findCase(tenantId: string, caseId: string) {
    return this.cases.find(tenantId, CaseServiceKind.VEHICLE_MANAGEMENT, caseId);
  }
}
