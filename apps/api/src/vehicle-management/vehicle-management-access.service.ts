import { ForbiddenException, Injectable } from "@nestjs/common";
import { TenantPermission, type Prisma } from "@r360/database";
import type { VehicleDocumentReceipt } from "@r360/shared";
import { z } from "zod";
import type { AuthenticatedIdentity } from "../auth/oidc-access.guard.js";
import { DatabaseService } from "../database.module.js";
import { VehicleManagementService, type CaptureListFilter } from "./vehicle-management.service.js";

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

  async listCaptures(identity: AuthenticatedIdentity, tenantId: string, after?: string, filter?: CaptureListFilter) {
    const permissions = await this.assertPermission(identity, tenantId, TenantPermission.VEHICLE_CAPTURE_READ);
    return this.vehicleManagement.listCaptures(tenantId, identity, permissions.includes(TenantPermission.VEHICLE_CAPTURE_EDIT), after, {
      ...filter, reviewAccess: permissions.includes(TenantPermission.VEHICLE_CAPTURE_REVIEW),
    });
  }

  dashboard(identity: AuthenticatedIdentity, tenantId: string) {
    return this.database.client.$transaction(async (client) => {
      const permissions = await this.readPermissions(identity, tenantId, client);
      const canCreate = permissions.includes(TenantPermission.VEHICLE_CAPTURE_CREATE);
      const canRead = permissions.includes(TenantPermission.VEHICLE_CAPTURE_READ);
      if (!canCreate && !canRead) throw new ForbiddenException("Tu cuenta no tiene acceso a Gestoría Vehicular.");
      return this.vehicleManagement.dashboard(tenantId, identity, {
        canCreate, canRead,
        canEdit: permissions.includes(TenantPermission.VEHICLE_CAPTURE_EDIT),
        canReview: permissions.includes(TenantPermission.VEHICLE_CAPTURE_REVIEW),
      }, client);
    }, { isolationLevel: "RepeatableRead" });
  }

  async saveDocuments(identity: AuthenticatedIdentity, tenantId: string, caseId: string, revision: number, documents: VehicleDocumentReceipt[]) {
    await this.assertGestor(identity, tenantId);
    return this.vehicleManagement.saveDocuments(tenantId, caseId, revision, documents, identity);
  }

  async assignmentHistory(identity: AuthenticatedIdentity, tenantId: string, caseId: string) {
    await this.assertPermission(identity, tenantId, TenantPermission.VEHICLE_CAPTURE_READ);
    return this.vehicleManagement.assignmentHistory(tenantId, caseId, identity);
  }

  async findCapture(identity: AuthenticatedIdentity, tenantId: string, caseId: string) {
    await this.assertPermission(identity, tenantId, TenantPermission.VEHICLE_CAPTURE_READ);
    return this.vehicleManagement.findCapture(tenantId, z.uuid().parse(caseId), identity);
  }

  async correctCapture(identity: AuthenticatedIdentity, tenantId: string, caseId: string, revision: number, input: unknown) {
    await this.assertGestor(identity, tenantId);
    return this.vehicleManagement.correctCapture(tenantId, caseId, revision, input, identity);
  }

  async claimCapture(identity: AuthenticatedIdentity, tenantId: string, caseId: string, revision: number) {
    await this.assertGestor(identity, tenantId);
    return this.vehicleManagement.claimCapture(tenantId, caseId, revision, identity);
  }

  async releaseCapture(identity: AuthenticatedIdentity, tenantId: string, caseId: string, revision: number, reason: string) {
    await this.assertGestor(identity, tenantId);
    return this.vehicleManagement.releaseCapture(tenantId, caseId, revision, reason, identity);
  }

  private async assertGestor(identity: AuthenticatedIdentity, tenantId: string) {
    const permissions = await this.assertPermission(identity, tenantId, TenantPermission.VEHICLE_CAPTURE_EDIT);
    if (!permissions.includes(TenantPermission.VEHICLE_CAPTURE_READ)) {
      throw new ForbiddenException("La identidad no tiene permiso para consultar expedientes de la cuenta.");
    }
  }

  async assertPermission(identity: AuthenticatedIdentity, tenantId: string, permission: TenantPermission, client: Prisma.TransactionClient = this.database.client) {
    const permissions = await this.readPermissions(identity, tenantId, client);
    if (!permissions.includes(permission)) {
      throw new ForbiddenException("La identidad no tiene permiso para esta operación en la cuenta.");
    }
    return permissions;
  }

  private async readPermissions(identity: AuthenticatedIdentity, tenantId: string, client: Prisma.TransactionClient) {
    const { issuer, subject } = identity;
    const membership = await client.tenantMembership.findUnique({
      where: { tenantId_issuer_subject: { tenantId: z.uuid().parse(tenantId), issuer, subject } },
      select: { active: true, permissions: true },
    });
    return membership?.active ? membership.permissions : [];
  }
}
