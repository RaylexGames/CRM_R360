import { createHash } from "node:crypto";
import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { CaseService as CaseServiceKind, Prisma } from "@r360/database";
import { vehicleManagementCaptureSchema, type VehicleManagementCapturePage } from "@r360/shared";
import { z } from "zod";
import { DatabaseService } from "../database.module.js";
import { CaseService } from "../cases/case.service.js";

const captureOmit = { creationFingerprint: true } as const;

function parseCapture(input: unknown) {
  const { vehicle, reporterName, reporterEmail, paymentSource, notes, ...capture } = vehicleManagementCaptureSchema.parse(input);
  return {
    ...capture,
    vin: vehicle.vin,
    plate: vehicle.plate || null,
    reporterName: reporterName ?? null,
    reporterEmail: reporterEmail ?? null,
    paymentSource: paymentSource ?? null,
    notes: notes ?? null,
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
        include: { vehicleManagementCapture: true },
      });
      if (existing?.vehicleManagementCapture) {
        const { creationFingerprint: original, ...capture } = existing.vehicleManagementCapture;
        if ((original ?? fingerprint(capture)) === creationFingerprint) {
          // El permiso de crear por sí solo no permite consultar correcciones ajenas.
          return { ...existing, vehicleManagementCapture: { ...capture, ...detail, revision: 0 } };
        }
      }
      throw new ConflictException("El identificador de guardado ya se usó para otro expediente o datos distintos.");
    }
  }

  async correctCapture(tenantId: string, caseId: string, expectedRevision: number, input: unknown) {
    const accountId = z.uuid().parse(tenantId);
    const id = z.uuid().parse(caseId);
    const revision = z.number().int().nonnegative().parse(expectedRevision);
    const detail = parseCapture(input);
    const client = this.database.client.vehicleManagementCapture;
    const key = { tenantId_caseId: { tenantId: accountId, caseId: id } };
    const current = await client.findUnique({ where: key });
    if (!current) throw new NotFoundException("No se encontró la captura en esta cuenta.");

    try {
      return await client.update({
        where: { ...key, revision },
        data: {
          ...detail,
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

  async listCaptures(tenantId: string, after?: string): Promise<VehicleManagementCapturePage> {
    const pageSize = 20;
    const rows = await this.database.client.case.findMany({
      where: { tenantId, service: CaseServiceKind.VEHICLE_MANAGEMENT, vehicleManagementCapture: { isNot: null } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...(after ? { cursor: { tenantId_id: { tenantId, id: after } }, skip: 1 } : {}),
      take: pageSize + 1,
      select: {
        id: true,
        createdAt: true,
        vehicleManagementCapture: { select: { clientName: true, entity: true, procedures: true } },
      },
    });
    const page = rows.slice(0, pageSize);
    return {
      items: page.flatMap(({ id, createdAt, vehicleManagementCapture }) =>
        vehicleManagementCapture ? [{ caseId: id, createdAt: createdAt.toISOString(), ...vehicleManagementCapture }] : [],
      ),
      nextCursor: rows.length > pageSize ? page[pageSize - 1].id : null,
    };
  }

  findCapture(tenantId: string, caseId: string) {
    return this.database.client.vehicleManagementCapture.findUnique({
      where: { tenantId_caseId: { tenantId, caseId } },
      omit: captureOmit,
    });
  }

  findCase(tenantId: string, caseId: string) {
    return this.cases.find(tenantId, CaseServiceKind.VEHICLE_MANAGEMENT, caseId);
  }
}
