import { Injectable } from "@nestjs/common";
import { CaseService as CaseServiceKind } from "@r360/database";
import { CaseService } from "../cases/case.service.js";

@Injectable()
export class VehicleManagementService {
  constructor(private readonly cases: CaseService) {}

  createCase(tenantId: string) {
    return this.cases.create(tenantId, CaseServiceKind.VEHICLE_MANAGEMENT);
  }

  findCase(tenantId: string, caseId: string) {
    return this.cases.find(tenantId, CaseServiceKind.VEHICLE_MANAGEMENT, caseId);
  }
}
