import { Injectable } from "@nestjs/common";
import type { CaseService as CaseServiceKind } from "@r360/database";
import { DatabaseService } from "../database.module.js";

@Injectable()
export class CaseService {
  constructor(private readonly database: DatabaseService) {}

  create(tenantId: string, service: CaseServiceKind) {
    return this.database.client.case.create({ data: { tenantId, service } });
  }

  find(tenantId: string, service: CaseServiceKind, caseId: string) {
    return this.database.client.case.findUnique({
      where: { tenantId_id: { tenantId, id: caseId }, service },
    });
  }
}
