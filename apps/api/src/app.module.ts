import { Module } from "@nestjs/common";
import { AutomotiveAssistanceModule } from "./automotive-assistance/automotive-assistance.module.js";
import { HealthModule } from "./health/health.module.js";
import { MediationModule } from "./mediation/mediation.module.js";
import { VehicleManagementModule } from "./vehicle-management/vehicle-management.module.js";

@Module({ imports: [HealthModule, VehicleManagementModule, AutomotiveAssistanceModule, MediationModule] })
export class AppModule {}
