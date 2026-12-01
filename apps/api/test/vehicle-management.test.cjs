const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { test } = require("node:test");
const { NestFactory } = require("@nestjs/core");
const { AppModule } = require("../dist/app.module.js");
const { DatabaseService } = require("../dist/database.module.js");
const { VehicleManagementService } = require("../dist/vehicle-management/vehicle-management.service.js");

test("Gestoría crea y consulta expedientes dentro de su cuenta", async (t) => {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: false });
  const database = app.get(DatabaseService).client;
  const gestor = app.get(VehicleManagementService);
  const tenantIds = [randomUUID(), randomUUID()];

  t.after(async () => {
    try {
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
  const created = await gestor.createCapture(ownerId, capture);
  const stored = await gestor.findCapture(ownerId, created.id);
  assert.deepEqual(stored, created.vehicleManagementCapture);
  assert.equal(stored.vin, capture.vehicle.vin);
  assert.equal(stored.plate, null);
  assert.equal(await gestor.findCapture(otherId, created.id), null);
  assert.throws(() => gestor.createCapture(ownerId, { ...capture, procedures: [] }), { name: "ZodError" });
  assert.equal(await database.case.count({ where: { tenantId: ownerId } }), 2);
});
