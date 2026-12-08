const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { test } = require("node:test");
const { NestFactory } = require("@nestjs/core");
const { AppModule } = require("../dist/app.module.js");
const { DatabaseService } = require("../dist/database.module.js");
const { MediationService } = require("../dist/mediation/mediation.service.js");

test("Mediación guarda y consulta aperturas por permisos y cuenta", async (t) => {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: false });
  const database = app.get(DatabaseService).client;
  const mediation = app.get(MediationService);
  const tenantId = randomUUID();
  const otherTenantId = randomUUID();
  const scope = { tenantId: { in: [tenantId, otherTenantId] } };
  const issuer = "https://mediation.test.example";
  const actor = { issuer, subject: "operador" };
  const reader = { issuer, subject: "consulta" };
  const intakeOnly = { issuer, subject: "captura" };

  t.after(async () => {
    try {
      await database.mediation.deleteMany({ where: scope });
      await database.case.deleteMany({ where: scope });
      await database.tenantMembership.deleteMany({ where: scope });
      await database.tenant.deleteMany({ where: { id: scope.tenantId } });
    } finally {
      await app.close();
    }
  });

  await database.tenant.createMany({ data: scope.tenantId.in.map((id) => ({ id, slug: `mediation-${id}` })) });
  await database.tenantMembership.createMany({ data: [
    { tenantId, ...actor, permissions: ["MEDIATION_CREATE", "MEDIATION_READ"] },
    { tenantId, ...reader, permissions: ["MEDIATION_READ"] },
    { tenantId, ...intakeOnly, permissions: ["MEDIATION_CREATE"] },
    { tenantId, issuer, subject: "gestoria", permissions: ["VEHICLE_CAPTURE_READ"] },
    { tenantId: otherTenantId, ...reader, permissions: ["MEDIATION_READ"] },
  ] });

  const intake = {
    insuredName: "Asegurada sintética", incidentNumber: "SIN-MED-01", entity: "CDMX",
    vehicle: { vin: "VIN-DE-PRUEBA" }, thirdParty: { name: "Tercero ficticio", vehicle: { plate: "QA-001" } },
  };
  const caseId = randomUUID();
  const attempts = await Promise.all([mediation.create(tenantId, actor, caseId, intake), mediation.create(tenantId, actor, caseId, intake)]);
  assert.deepEqual(attempts, [{ caseId, folio: 1 }, { caseId, folio: 1 }]);
  await assert.rejects(mediation.create(tenantId, actor, caseId, { ...intake, incidentNumber: "OTRO" }), (error) => error.getStatus() === 409);
  await assert.rejects(mediation.create(tenantId, reader, randomUUID(), intake), (error) => error.getStatus() === 403);
  await assert.rejects(mediation.create(tenantId, intakeOnly, caseId, intake), (error) => error.getStatus() === 409);
  await assert.rejects(mediation.detail(tenantId, intakeOnly, caseId), (error) => error.getStatus() === 403);
  await assert.rejects(mediation.detail(otherTenantId, reader, caseId), (error) => error.getStatus() === 404);
  await assert.rejects(mediation.list(tenantId, { issuer, subject: "gestoria" }), (error) => error.getStatus() === 403);

  const byName = await mediation.list(tenantId, reader, "sintética");
  assert.equal(byName.items[0].caseId, caseId);
  assert.equal(Object.hasOwn(byName.items[0], "intake"), false);
  assert.equal((await mediation.list(tenantId, reader, "MED-000001")).items.length, 1);
  assert.equal((await mediation.list(tenantId, reader, "%%")).items.length, 0);
  assert.equal((await mediation.list(otherTenantId, reader)).items.length, 0);
  assert.equal((await mediation.list(tenantId, intakeOnly)).items.length, 0);
  const detail = await mediation.detail(tenantId, reader, caseId);
  assert.equal(detail.intake.thirdParty.name, intake.thirdParty.name);
  assert.equal(detail.intake.thirdParty.vehicle.plate, intake.thirdParty.vehicle.plate);
  assert.equal((await database.case.findUnique({ where: { tenantId_id: { tenantId, id: caseId } } })).service, "MEDIATION");
});
