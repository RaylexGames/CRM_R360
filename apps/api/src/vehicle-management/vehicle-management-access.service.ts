import { ForbiddenException, Injectable } from "@nestjs/common";
import { TenantPermission } from "@r360/database";
import { z } from "zod";
import { DatabaseService } from "../database.module.js";
import { VehicleManagementService } from "./vehicle-management.service.js";

// Este contexto se construye en el servidor después de autenticar al usuario.
export interface AuthenticatedIdentity {
  readonly issuer: string;
  readonly subject: string;
}

@Injectable()
export class VehicleManagementAccessService {
  constructor(
    private readonly database: DatabaseService,
    private readonly vehicleManagement: VehicleManagementService,
  ) {}

  async createCapture(identity: AuthenticatedIdentity, tenantId: string, requestId: string, input: unknown) {
    await this.assertPermission(identity, tenantId, TenantPermission.VEHICLE_CAPTURE_CREATE);
    return this.vehicleManagement.createCapture(tenantId, requestId, input);
  }

  async findCapture(identity: AuthenticatedIdentity, tenantId: string, caseId: string) {
    await this.assertPermission(identity, tenantId, TenantPermission.VEHICLE_CAPTURE_READ);
    return this.vehicleManagement.findCapture(tenantId, z.uuid().parse(caseId));
  }

  async correctCapture(identity: AuthenticatedIdentity, tenantId: string, caseId: string, revision: number, input: unknown) {
    await this.assertPermission(identity, tenantId, TenantPermission.VEHICLE_CAPTURE_EDIT);
    return this.vehicleManagement.correctCapture(tenantId, caseId, revision, input);
  }

  private async assertPermission(identity: AuthenticatedIdentity, tenantId: string, permission: TenantPermission) {
    const { issuer, subject } = identity;
    const membership = await this.database.client.tenantMembership.findUnique({
      where: { tenantId_issuer_subject: { tenantId: z.uuid().parse(tenantId), issuer, subject } },
      select: { active: true, permissions: true },
    });
    if (!membership?.active || !membership.permissions.includes(permission)) {
      throw new ForbiddenException("La identidad no tiene permiso para esta operación en la cuenta.");
    }
  }
}
