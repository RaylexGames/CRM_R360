import { isDeepStrictEqual } from "node:util";
import { ConflictException, Injectable } from "@nestjs/common";
import { CaseService as CaseServiceKind, Prisma } from "@r360/database";
import { vehicleManagementCaptureSchema } from "@r360/shared";
import { z } from "zod";
import { DatabaseService } from "../database.module.js";
import { CaseService } from "../cases/case.service.js";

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
    const { vehicle, ...capture } = vehicleManagementCaptureSchema.parse(input);
    const detail = { ...capture, vin: vehicle.vin, plate: vehicle.plate || null };
    const service = CaseServiceKind.VEHICLE_MANAGEMENT;
    const client = this.database.client;

    try {
      return await client.case.create({
        data: {
          id: caseId,
          tenantId: accountId,
          service,
          vehicleManagementCapture: { create: detail },
        },
        include: { vehicleManagementCapture: true },
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;

      // La clave primaria por cuenta arbitra reintentos concurrentes.
      const existing = await client.case.findUnique({
        where: { tenantId_id: { tenantId: accountId, id: caseId }, service },
        include: { vehicleManagementCapture: true },
      });
      if (existing && isDeepStrictEqual(existing.vehicleManagementCapture, { ...detail, tenantId: accountId, caseId })) {
        return existing;
      }
      throw new ConflictException("El identificador de guardado ya se usó para otro expediente o datos distintos.");
    }
  }

  findCapture(tenantId: string, caseId: string) {
    return this.database.client.vehicleManagementCapture.findUnique({
      where: { tenantId_caseId: { tenantId, caseId } },
    });
  }

  findCase(tenantId: string, caseId: string) {
    return this.cases.find(tenantId, CaseServiceKind.VEHICLE_MANAGEMENT, caseId);
  }
}
