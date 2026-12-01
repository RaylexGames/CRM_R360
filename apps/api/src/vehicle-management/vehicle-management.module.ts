import { Module } from "@nestjs/common";
import { CaseModule } from "../cases/case.module.js";
import { DatabaseModule } from "../database.module.js";
import { VehicleManagementService } from "./vehicle-management.service.js";

@Module({ imports: [CaseModule, DatabaseModule], providers: [VehicleManagementService], exports: [VehicleManagementService] })
export class VehicleManagementModule {}
