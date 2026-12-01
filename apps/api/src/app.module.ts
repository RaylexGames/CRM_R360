import { Module } from "@nestjs/common";
import { HealthModule } from "./health/health.module.js";
import { VehicleManagementModule } from "./vehicle-management/vehicle-management.module.js";

@Module({ imports: [HealthModule, VehicleManagementModule] })
export class AppModule {}
