const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { test } = require("node:test");
const { NestFactory } = require("@nestjs/core");
const { exportJWK, generateKeyPair, SignJWT } = require("jose");
const { AppModule } = require("../dist/app.module.js");
const { DatabaseService } = require("../dist/database.module.js");

test("Cabina guarda siniestros, aísla cuentas y registra asignación, contacto y turnado con auditoría", async (t) => {
  const issuer = "https://asistencia-test.example.test";
  const audience = "https://r360-api.example.test";
  const config = { OIDC_ISSUER: issuer, OIDC_JWKS_URL: issuer + "/jwks", OIDC_API_AUDIENCE: audience };
  const previous = Object.fromEntries(Object.keys(config).map((key) => [key, process.env[key]]));
  Object.assign(process.env, config);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const kid = "cabina-test";
  const jwk = { ...await exportJWK(publicKey), kid, alg: "RS256", use: "sig" };
  const transport = globalThis.fetch;
  t.mock.method(globalThis, "fetch", (url, options) => String(url) === config.OIDC_JWKS_URL
    ? Promise.resolve(Response.json({ keys: [jwk] })) : transport(url, options));
  const app = await NestFactory.create(AppModule, { logger: false });
  app.setGlobalPrefix("api/v1");
  const database = app.get(DatabaseService).client;
  const tenantId = randomUUID();
  const otherTenantId = randomUUID();
  const scope = { tenantId: { in: [tenantId, otherTenantId] } };
  t.after(async () => {
    try {
      await database.automotiveAssistance.deleteMany({ where: scope });
      await database.case.deleteMany({ where: scope });
      await database.tenantMembership.deleteMany({ where: scope });
      await database.tenant.deleteMany({ where: { id: scope.tenantId } });
    } finally {
      await app.close();
    }
  });

  const read = "AUTOMOTIVE_ASSISTANCE_READ";
  const create = "AUTOMOTIVE_ASSISTANCE_CREATE";
  const operate = "AUTOMOTIVE_ASSISTANCE_OPERATE";
  const coordinate = "AUTOMOTIVE_ASSISTANCE_COORDINATE";
  const approve = "AUTOMOTIVE_ASSISTANCE_APPROVE";
  await database.tenant.createMany({ data: [tenantId, otherTenantId].map((id) => ({ id, slug: `test-${id}` })) });
  await database.tenantMembership.createMany({ data: [
    { tenantId, issuer, subject: "cabina", permissions: [read, create, operate] },
    { tenantId, issuer, subject: "lector", permissions: [read] },
    { tenantId, issuer, subject: "coordinacion", permissions: [read, coordinate] },
    { tenantId, issuer, subject: "supervision", permissions: [read, approve] },
    { tenantId, issuer, subject: "capturista", permissions: [create] },
    { tenantId, issuer, subject: "gestor", permissions: ["VEHICLE_CAPTURE_READ"] },
    { tenantId, issuer, subject: "inactivo", permissions: [read, create, operate], active: false },
    { tenantId: otherTenantId, issuer, subject: "otra-cuenta", permissions: [read, create, operate] },
  ] });
  await app.listen(0, "127.0.0.1");
  const base = await app.getUrl();
  async function token(subject) {
    return new SignJWT({ token_use: "access" }).setProtectedHeader({ alg: "RS256", kid })
      .setIssuer(issuer).setAudience(audience).setSubject(subject).setExpirationTime("5m").sign(privateKey);
  }
  async function request({ account = tenantId, subject = "cabina", path = "", body, id }) {
    return fetch(`${base}/api/v1/cuentas/${account}/asistencia/expedientes${path}`, {
      method: body ? "POST" : "GET",
      headers: {
        ...(subject && { Authorization: `Bearer ${await token(subject)}` }),
        ...(body && !(body instanceof FormData) && { "Content-Type": "application/json" }),
        ...(id && { "Idempotency-Key": id }),
      },
      body: body instanceof FormData ? body : body && JSON.stringify(body),
    });
  }

  assert.equal((await request({ subject: null })).status, 401);
  assert.equal((await request({ subject: "gestor" })).status, 403);
  assert.equal((await request({ subject: "inactivo" })).status, 403);
  assert.equal((await request({ account: otherTenantId })).status, 403);

  const intake = {
    account: "Programa sintético", incidentNumber: " sin-0001 ", policyNumber: "pol-0001",
    insuredName: "Persona ficticia", insuredPhone: "5500000001", mode: "presencial",
    description: "Siniestro sintético", entity: "CDMX", detention: "detenida",
  };
  assert.equal((await request({ body: { ...intake, mode: "otro" }, id: randomUUID() })).status, 400);
  const id = randomUUID();
  const replies = await Promise.all([request({ body: intake, id }), request({ body: intake, id })]);
  for (const response of replies) {
    assert.equal(response.status, 201);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { caseId: id, folio: 200001 });
  }
  assert.equal((await request({ body: { ...intake, description: "Otros datos" }, id })).status, 409);
  const second = await request({
    subject: "capturista", body: { ...intake, incidentNumber: "SIN-0002", mode: "cita", detention: "sin_detencion" }, id: randomUUID(),
  });
  assert.equal(second.status, 201);
  const appointment = await second.json();
  assert.equal(appointment.folio, 200002);
  const search = async (reference) => (await request({ path: `?referencia=${reference}` })).json();
  assert.equal((await search("sin-0001")).items[0].caseId, id);
  assert.equal((await search("pol-0001")).items.length, 2);
  const summary = (await search("200001")).items[0];
  assert.equal(summary.caseId, id);
  assert.equal(Object.hasOwn(summary, "intake"), false);
  assert.equal((await (await request({ subject: "capturista" })).json()).items.length, 0);
  assert.equal((await request({ path: `/${id}`, subject: "capturista" })).status, 403);
  assert.equal((await request({ path: `/${id}`, subject: "otra-cuenta", account: otherTenantId })).status, 404);

  const move = (revision, action, data = {}, overrides = {}) => request({
    path: `/${id}/movimientos`, body: { revision, movement: { action, ...data } }, ...overrides,
  });
  assert.equal((await move(0, "asignar", { lawyer: "Abogada ficticia" }, { subject: "lector" })).status, 403);
  assert.equal((await move(0, "asignar", { lawyer: "Abogada ficticia" }, { subject: "otra-cuenta", account: otherTenantId })).status, 404);
  assert.equal((await move(0, "arribar")).status, 409);
  const assignment = await Promise.all([move(0, "asignar", { lawyer: "Abogada ficticia" }), move(0, "asignar", { lawyer: "Otra abogada ficticia" })]);
  assert.deepEqual(assignment.map((response) => response.status).sort(), [204, 409]);
  assert.equal((await move(1, "aceptar")).status, 204);
  assert.equal((await move(2, "salir")).status, 204);
  assert.equal((await move(3, "arribar")).status, 204);
  assert.equal((await move(4, "contactar", { note: "Confirmación con el usuario" })).status, 204);
  assert.equal((await move(5, "turnar", { coordinator: "Coordinadora ficticia", note: "Recibió el expediente" })).status, 409);
  assert.equal((await move(5, "monitorear_detencion", { note: "Sigue en la ubicación reportada" })).status, 204);
  assert.equal((await move(6, "registrar_liberacion", { note: "Liberación confirmada" })).status, 204);
  assert.equal((await move(7, "turnar", { coordinator: "Coordinadora ficticia", note: "Recibió el expediente" })).status, 204);
  assert.equal((await move(8, "registrar_detencion", { note: "Nuevo reporte" })).status, 409);

  const detail = await (await request({ path: `/${id}`, subject: "lector" })).json();
  assert.equal(detail.stage, "tramite");
  assert.equal(detail.detention, "liberada");
  assert.equal(detail.events.length, 9);
  assert.equal(detail.events[0].movement.action, "turnar");
  assert.equal(detail.events[0].ownAction, false);
  assert.equal(detail.events.at(-1).movement.action, "recibir");

  const legalNote = { performedOn: "2026-12-03", note: "Actuación sintética registrada" };
  const coordinator = { subject: "coordinacion" };
  const supervisor = { subject: "supervision" };
  assert.equal((await move(8, "registrar_actuacion", legalNote)).status, 403);
  assert.equal((await move(8, "registrar_actuacion", legalNote, coordinator)).status, 204);
  const form = new FormData();
  form.set("revision", "9");
  form.set("file", new Blob(["%PDF-1.7\nArchivo sintético de prueba"]), "actuacion.pdf");
  assert.equal((await request({ path: `/${id}/archivos`, body: form })).status, 403);
  const upload = await request({ ...coordinator, path: `/${id}/archivos`, body: form });
  assert.equal(upload.status, 201);
  const file = await upload.json();
  const proposal = { outcome: "resuelto", concludedOn: "2026-12-03", reason: "Atendido", note: "Constancia incorporada", supportId: file.id };
  assert.equal((await move(10, "solicitar_cierre", { ...proposal, supportId: randomUUID() }, coordinator)).status, 400);
  assert.equal((await move(10, "solicitar_cierre", proposal, coordinator)).status, 204);
  assert.equal((await move(11, "aprobar_cierre", { note: "Revisado" }, coordinator)).status, 403);
  assert.equal((await move(11, "devolver_cierre", { note: "Completar relato" }, supervisor)).status, 204);
  assert.equal((await move(12, "solicitar_cierre", proposal, coordinator)).status, 204);
  assert.equal((await move(12, "aprobar_cierre", { note: "Validado" }, supervisor)).status, 409);
  assert.equal((await move(13, "aprobar_cierre", { note: "Validado" }, supervisor)).status, 204);
  assert.equal((await move(14, "registrar_actuacion", legalNote, coordinator)).status, 409);
  const closed = await (await request({ path: `/${id}`, ...supervisor })).json();
  assert.equal(closed.stage, "concluido");
  assert.equal(closed.canApprove, true);
  assert.equal(closed.canCoordinate, false);
  assert.equal(closed.files[0].id, file.id);
  assert.equal(closed.events[0].movement.action, "aprobar_cierre");
  const download = await request({ path: `/${id}/archivos/${file.id}`, subject: "lector" });
  assert.equal(download.status, 200);
  assert.match(download.headers.get("content-disposition"), /^attachment/);
  assert.match(await download.text(), /^%PDF-/);
  assert.equal((await request({ path: `/${appointment.caseId}/archivos/${file.id}` })).status, 404);
  assert.equal((await request({ path: `/${id}/archivos/${file.id}`, account: otherTenantId, subject: "otra-cuenta" })).status, 404);

  for (const [revision, movement, status] of [
    [0, { action: "asignar", lawyer: "Abogado ficticio" }, 204],
    [1, { action: "aceptar" }, 204],
    [2, { action: "salir" }, 409],
    [2, { action: "contactar", note: "Se hizo el enlace para cita" }, 204],
    [3, { action: "turnar", coordinator: "Coordinador ficticio", note: "Turnado confirmado" }, 204],
  ]) {
    assert.equal((await request({ path: `/${appointment.caseId}/movimientos`, body: { revision, movement } })).status, status);
  }
});
