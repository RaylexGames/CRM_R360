import { Module } from "@nestjs/common";
import { OidcAccessGuard } from "../auth/oidc-access.guard.js";
import { DatabaseModule } from "../database.module.js";
import { AutomotiveAssistanceController } from "./automotive-assistance.controller.js";
import { AutomotiveAssistanceService } from "./automotive-assistance.service.js";

@Module({
  imports: [DatabaseModule],
  controllers: [AutomotiveAssistanceController],
  providers: [AutomotiveAssistanceService, OidcAccessGuard],
})
export class AutomotiveAssistanceModule {}
