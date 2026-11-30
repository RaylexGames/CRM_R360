import { Module } from "@nestjs/common";
import { CaseModule } from "../cases/case.module.js";
import { VehicleManagementService } from "./vehicle-management.service.js";

@Module({ imports: [CaseModule], providers: [VehicleManagementService], exports: [VehicleManagementService] })
export class VehicleManagementModule {}
