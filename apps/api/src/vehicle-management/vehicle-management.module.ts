import { Module } from "@nestjs/common";
import { OidcAccessGuard } from "../auth/oidc-access.guard.js";
import { VehicleManagementController } from "./vehicle-management.controller.js";
import { CaseModule } from "../cases/case.module.js";
import { DatabaseModule } from "../database.module.js";
import { VehicleManagementAccessService } from "./vehicle-management-access.service.js";
import { VehicleManagementService } from "./vehicle-management.service.js";
import { VehicleOperationService } from "./vehicle-operation.service.js";

@Module({
  imports: [CaseModule, DatabaseModule],
  controllers: [VehicleManagementController],
  providers: [VehicleManagementService, VehicleManagementAccessService, VehicleOperationService, OidcAccessGuard],
  exports: [VehicleManagementAccessService],
})
export class VehicleManagementModule {}
