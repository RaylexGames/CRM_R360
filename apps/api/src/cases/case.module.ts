import { Module } from "@nestjs/common";
import { DatabaseModule } from "../database.module.js";
import { CaseService } from "./case.service.js";

@Module({ imports: [DatabaseModule], providers: [CaseService], exports: [CaseService] })
export class CaseModule {}
