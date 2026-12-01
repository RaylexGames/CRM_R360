import { Injectable } from "@nestjs/common";
import { CaseService as CaseServiceKind } from "@r360/database";
import { vehicleManagementCaptureSchema } from "@r360/shared";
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

  createCapture(tenantId: string, input: unknown) {
    const { vehicle, ...capture } = vehicleManagementCaptureSchema.parse(input);
    return this.database.client.case.create({
      data: {
        tenantId,
        service: CaseServiceKind.VEHICLE_MANAGEMENT,
        vehicleManagementCapture: { create: { ...capture, vin: vehicle.vin, plate: vehicle.plate || null } },
      },
      include: { vehicleManagementCapture: true },
    });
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
