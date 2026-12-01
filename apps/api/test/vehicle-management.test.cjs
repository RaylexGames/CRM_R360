const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { test } = require("node:test");
const { NestFactory } = require("@nestjs/core");
const { AppModule } = require("../dist/app.module.js");
const { DatabaseService } = require("../dist/database.module.js");
const { VehicleManagementAccessService } = require("../dist/vehicle-management/vehicle-management-access.service.js");
const { VehicleManagementService } = require("../dist/vehicle-management/vehicle-management.service.js");

test("Gestoría crea y consulta expedientes dentro de su cuenta", async (t) => {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: false });
  const database = app.get(DatabaseService).client;
  const gestor = app.get(VehicleManagementService);
  const tenantIds = [randomUUID(), randomUUID()];

  t.after(async () => {
    try {
      await database.tenantMembership.deleteMany({ where: { tenantId: { in: tenantIds } } });
      await database.vehicleManagementCapture.deleteMany({ where: { tenantId: { in: tenantIds } } });
      await database.case.deleteMany({ where: { tenantId: { in: tenantIds } } });
      await database.tenant.deleteMany({ where: { id: { in: tenantIds } } });
    } finally {
      await app.close();
    }
  });

  await database.tenant.createMany({ data: tenantIds.map((id) => ({ id, slug: `test-${id}` })) });

  const [ownerId, otherId] = tenantIds;
  const record = await gestor.createCase(ownerId);
  assert.equal(record.service, "VEHICLE_MANAGEMENT");
  assert.equal(record.tenantId, ownerId);
  assert.deepEqual(await gestor.findCase(ownerId, record.id), record);
  assert.equal(await gestor.findCase(otherId, record.id), null);
  await assert.rejects(() => gestor.createCase(randomUUID()), { code: "P2003" });

  const capture = {
    clientName: "Persona ficticia",
    reporterPhone: "0000000001",
    vehicle: { vin: "VIN-FICTICIO", plate: "" },
    entity: "CDMX",
    procedures: ["Cambio de propietario"],
  };
  const requestId = randomUUID();
  const [created, replayed] = await Promise.all([
    gestor.createCapture(ownerId, requestId, capture),
    gestor.createCapture(ownerId, requestId, capture),
  ]);
  assert.deepEqual(replayed, created);
  assert.equal(created.id, requestId);
  assert.deepEqual(
    await gestor.createCapture(ownerId, requestId.toUpperCase(), { ...capture, clientName: " Persona ficticia " }),
    created,
  );
  const stored = await gestor.findCapture(ownerId, created.id);
  assert.deepEqual(stored, created.vehicleManagementCapture);
  assert.equal(stored.vin, capture.vehicle.vin);
  assert.equal(stored.plate, null);
  assert.equal(await gestor.findCapture(otherId, created.id), null);
  await assert.rejects(
    () => gestor.createCapture(ownerId, randomUUID(), { ...capture, procedures: [] }),
    { name: "ZodError" },
  );
  await assert.rejects(
    () => gestor.createCapture(ownerId, requestId, { ...capture, clientName: "Otra persona ficticia" }),
    (error) => error.getStatus() === 409,
  );
  await assert.rejects(
    () => gestor.createCapture(ownerId, record.id, capture),
    (error) => error.getStatus() === 409,
  );
  const otherCapture = await gestor.createCapture(otherId, requestId, capture);
  assert.equal(otherCapture.tenantId, otherId);
  assert.equal(otherCapture.id, requestId);
  assert.equal(await database.case.count({ where: { tenantId: ownerId } }), 2);

  const access = app.get(VehicleManagementAccessService);
  const creator = { issuer: "https://id.example.test", subject: "creator" };
  const reviewer = { issuer: "https://id.example.test", subject: "reviewer" };
  const gestorIdentity = { issuer: creator.issuer, subject: "gestor" };
  const denied = (error) => error.getStatus() === 403;
  await database.tenantMembership.createMany({ data: [
    { tenantId: ownerId, ...creator, permissions: ["VEHICLE_CAPTURE_CREATE"] },
    { tenantId: ownerId, ...reviewer, permissions: ["VEHICLE_CAPTURE_READ"] },
    { tenantId: ownerId, ...gestorIdentity, permissions: ["VEHICLE_CAPTURE_CREATE", "VEHICLE_CAPTURE_READ", "VEHICLE_CAPTURE_EDIT"] },
  ] });

  const authorizedCapture = await access.createCapture(creator, ownerId, randomUUID(), capture);
  assert.equal(await database.case.count({ where: { tenantId: ownerId } }), 3);
  await assert.rejects(() => access.findCapture(creator, ownerId, authorizedCapture.id), denied);
  assert.deepEqual(await access.findCapture(reviewer, ownerId, authorizedCapture.id), authorizedCapture.vehicleManagementCapture);
  await assert.rejects(() => access.createCapture(reviewer, ownerId, randomUUID(), capture), denied);
  await assert.rejects(() => access.findCapture(reviewer, otherId, requestId), denied);
  await assert.rejects(
    () => access.findCapture({ ...reviewer, issuer: "https://other.example.test" }, ownerId, created.id),
    denied,
  );

  const correction = { ...capture, clientName: "Nombre corregido" };
  await assert.rejects(() => access.correctCapture(reviewer, ownerId, authorizedCapture.id, 0, correction), denied);
  await assert.rejects(() => access.correctCapture(gestorIdentity, otherId, requestId, 0, correction), denied);
  await assert.rejects(
    () => access.correctCapture(gestorIdentity, ownerId, randomUUID(), 0, correction),
    (error) => error.getStatus() === 404,
  );

  // Una captura anterior a la migración carece de huella hasta la primera corrección.
  await database.vehicleManagementCapture.update({
    where: { tenantId_caseId: { tenantId: ownerId, caseId: authorizedCapture.id } },
    data: { creationFingerprint: null },
  });
  const corrections = await Promise.allSettled([
    access.correctCapture(gestorIdentity, ownerId, authorizedCapture.id, 0, correction),
    access.correctCapture(gestorIdentity, ownerId, authorizedCapture.id, 0, { ...correction, clientName: "Otra corrección" }),
  ]);
  const [saved] = corrections.filter((outcome) => outcome.status === "fulfilled");
  const [rejected] = corrections.filter((outcome) => outcome.status === "rejected");
  assert.equal(corrections.filter((outcome) => outcome.status === "fulfilled").length, 1);
  assert.equal(rejected.reason.getStatus(), 409);
  assert.equal(saved.value.revision, 1);
  assert.equal(Object.hasOwn(saved.value, "creationFingerprint"), false);
  assert.deepEqual(await access.findCapture(gestorIdentity, ownerId, authorizedCapture.id), saved.value);
  assert.deepEqual(await access.createCapture(creator, ownerId, authorizedCapture.id, capture), authorizedCapture);
  assert.equal(await database.case.count({ where: { tenantId: ownerId } }), 3);

  await database.tenantMembership.updateMany({ where: { tenantId: ownerId, ...reviewer }, data: { active: false } });
  await assert.rejects(() => access.findCapture(reviewer, ownerId, created.id), denied);
  assert.equal(await database.case.count({ where: { tenantId: ownerId } }), 3);
});
