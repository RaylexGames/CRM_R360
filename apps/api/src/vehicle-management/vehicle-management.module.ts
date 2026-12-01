import { Module } from "@nestjs/common";
import { CaseModule } from "../cases/case.module.js";
import { DatabaseModule } from "../database.module.js";
import { VehicleManagementAccessService } from "./vehicle-management-access.service.js";
import { VehicleManagementService } from "./vehicle-management.service.js";

@Module({
  imports: [CaseModule, DatabaseModule],
  providers: [VehicleManagementService, VehicleManagementAccessService],
  exports: [VehicleManagementAccessService],
})
export class VehicleManagementModule {}
