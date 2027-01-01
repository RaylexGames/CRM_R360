const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { test } = require("node:test");
const { NestFactory } = require("@nestjs/core");
const { AppModule } = require("../dist/app.module.js");
const { DatabaseService } = require("../dist/database.module.js");
const { MediationService } = require("../dist/mediation/mediation.service.js");

test("Mediación registra apertura, firma, registro, entrega y cierre alterno con permisos por cuenta", async (t) => {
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
    { tenantId, ...actor, permissions: ["MEDIATION_CREATE", "MEDIATION_READ", "MEDIATION_OPERATE"] },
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

  const legalDate = "2026-12-03";
  const caseWithoutAgreement = randomUUID();
  await mediation.create(tenantId, actor, caseWithoutAgreement, { ...intake, incidentNumber: "SIN-MED-02" });
  const assignment = { action: "asignar", lawyer: "Abogada ficticia" };
  const meeting = { action: "conciliar", date: legalDate, identitiesChecked: "si", note: "Conciliación documentada", damagesCents: 18500 };
  const consent = { action: "registrar_vobo", sentOn: legalDate, date: legalDate, agreementCents: 18500, method: "transferencia" };
  const delivery = { action: "entregar", date: legalDate, closure: "Entrega confirmada" };
  const move = (revision, movement) => mediation.apply(tenantId, actor, caseId, revision, movement);
  const status = (code) => (error) => error.getStatus() === code;
  assert.equal(detail.stage, "abierto");
  assert.equal(detail.canOperate, false);
  await assert.rejects(mediation.apply(tenantId, reader, caseId, 0, assignment), status(403));
  await assert.rejects(move(0, delivery), status(409));
  const assignments = await Promise.allSettled([move(0, assignment), move(0, assignment)]);
  assert.equal(assignments.filter(({ status }) => status === "fulfilled").length, 1);
  assert.equal(assignments.find(({ status }) => status === "rejected").reason.getStatus(), 409);
  await move(1, meeting);
  await move(2, consent);
  const sample = { originalname: "convenio.pdf", buffer: Buffer.from("%PDF-1.7\nConvenio ficticio") };
  const foreign = await mediation.upload(tenantId, actor, caseWithoutAgreement, 0, sample);
  await assert.rejects(move(3, { action: "registrar_firma", date: legalDate, supportId: foreign.id }), status(400));
  const signed = await mediation.upload(tenantId, actor, caseId, 3, sample);
  await move(4, { action: "registrar_firma", date: legalDate, supportId: signed.id });
  await assert.rejects(move(5, delivery), status(409));
  const receipt = await mediation.upload(tenantId, actor, caseId, 5, { ...sample, originalname: "registro.pdf" });
  await move(6, { action: "registrar_tsj", date: legalDate, reference: "TSJ-QA", supportId: receipt.id });
  await move(7, delivery);
  const closed = await mediation.detail(tenantId, reader, caseId);
  assert.equal(closed.stage, "concluido");
  assert.deepEqual(closed.events.map(({ movement }) => movement.action), [
    "entregar", "registrar_tsj", "registrar_firma", "registrar_vobo", "conciliar", "asignar",
  ]);
  await assert.rejects(move(8, delivery), status(409));
  await assert.rejects(mediation.upload(tenantId, actor, caseId, 8, sample), status(409));
  await assert.rejects(mediation.download(otherTenantId, reader, caseId, signed.id), status(404));
  await assert.rejects(mediation.download(tenantId, reader, caseWithoutAgreement, signed.id), status(404));
  assert.ok(await mediation.download(tenantId, reader, caseId, signed.id));

  await mediation.apply(tenantId, actor, caseWithoutAgreement, 1, assignment);
  await mediation.apply(tenantId, actor, caseWithoutAgreement, 2, meeting);
  await mediation.apply(tenantId, actor, caseWithoutAgreement, 3, {
    action: "cerrar_sin_convenio", date: legalDate, closure: "Las partes no llegaron a un acuerdo.",
  });
  assert.equal((await mediation.detail(tenantId, reader, caseWithoutAgreement)).stage, "sin_convenio");
});
