const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { test } = require("node:test");
const { NestFactory } = require("@nestjs/core");
const { AppModule } = require("../dist/app.module.js");
const { OidcAccessGuard } = require("../dist/auth/oidc-access.guard.js");
const { DatabaseService } = require("../dist/database.module.js");
const { VehicleManagementAccessService } = require("../dist/vehicle-management/vehicle-management-access.service.js");
const { VehicleManagementService } = require("../dist/vehicle-management/vehicle-management.service.js");

test("el acceso Cognito exige un token del cliente y el scope de Gestoría", async (t) => {
  const { exportJWK, generateKeyPair, SignJWT } = require("jose");
  const issuer = "https://auth.example.test";
  const audience = "https://api.example.test";
  const jwks = issuer + "/jwks";
  const scope = audience + "/gestoria";
  const config = {
    OIDC_ISSUER: issuer, OIDC_JWKS_URL: jwks, OIDC_API_AUDIENCE: audience,
    OIDC_COGNITO_CLIENT_ID: "r360-validation", OIDC_COGNITO_SCOPE: scope,
  };
  const previous = Object.fromEntries(Object.keys(config).map((key) => [key, process.env[key]]));
  Object.assign(process.env, config);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const jwk = { ...await exportJWK(publicKey), kid: "cognito-test", alg: "RS256", use: "sig" };
  t.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(String(url), jwks);
    return Response.json({ keys: [jwk] });
  });

  const guard = new OidcAccessGuard();
  const authenticate = async (claims) => {
    const token = await new SignJWT(claims)
      .setProtectedHeader({ alg: "RS256", kid: "cognito-test", typ: "JWT" })
      .setIssuer(issuer).setSubject("gestora-prueba").setExpirationTime("2m").sign(privateKey);
    const request = { headers: { authorization: `Bearer ${token}` } };
    const context = { switchToHttp: () => ({ getRequest: () => request }) };
    assert.equal(await guard.canActivate(context), true);
    return request.identity;
  };

  const access = { token_use: "access", client_id: "r360-validation", scope: `openid ${scope}` };
  assert.deepEqual(await authenticate(access), { issuer, subject: "gestora-prueba" });
  for (const extra of [
    { token_use: "id" }, { client_id: "other-client" }, { scope: "openid" },
    { scope: `${scope}.otro` }, { aud: "https://otra-api.example.test" },
  ]) {
    await assert.rejects(() => authenticate({ ...access, ...extra }), (error) => error.getStatus() === 401);
  }
});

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
  assert.equal(stored.clientType, null);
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
  assert.deepEqual(await access.dashboard(creator, ownerId), {
    canCreate: true, canRead: false, counts: { own: null, available: null, review: null }, recent: [],
  });
  assert.equal(await database.case.count({ where: { tenantId: ownerId } }), 3);
  await assert.rejects(() => access.findCapture(creator, ownerId, authorizedCapture.id), denied);
  assert.equal(await access.findCapture(reviewer, ownerId, authorizedCapture.id), null);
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
  const assigned = await access.claimCapture(gestorIdentity, ownerId, authorizedCapture.id, 0);
  assert.equal(assigned.revision, 1);
  const corrections = await Promise.allSettled([
    access.correctCapture(gestorIdentity, ownerId, authorizedCapture.id, assigned.revision, correction),
    access.correctCapture(gestorIdentity, ownerId, authorizedCapture.id, assigned.revision, { ...correction, clientName: "Otra corrección" }),
  ]);
  const [saved] = corrections.filter((outcome) => outcome.status === "fulfilled");
  const [rejected] = corrections.filter((outcome) => outcome.status === "rejected");
  assert.equal(corrections.filter((outcome) => outcome.status === "fulfilled").length, 1);
  assert.equal(rejected.reason.getStatus(), 409);
  assert.equal(saved.value.revision, 2);
  assert.equal(Object.hasOwn(saved.value, "creationFingerprint"), false);
  assert.deepEqual(await access.findCapture(gestorIdentity, ownerId, authorizedCapture.id), saved.value);
  assert.deepEqual(await access.createCapture(creator, ownerId, authorizedCapture.id, capture), authorizedCapture);
  assert.equal(await database.case.count({ where: { tenantId: ownerId } }), 3);

  const business = { ...capture, clientType: "moral", clientName: "Empresa ficticia", clientRfc: "rzz010101ab1" };
  const businessRequest = randomUUID();
  const company = await access.createCapture(creator, ownerId, businessRequest, business);
  assert.equal(company.vehicleManagementCapture.clientRfc, "RZZ010101AB1");
  assert.deepEqual(await access.createCapture(creator, ownerId, businessRequest, {
    ...business, clientRfc: " RZZ010101AB1 ",
  }), company);
  await assert.rejects(
    () => access.createCapture(creator, ownerId, businessRequest, { ...business, clientRfc: "RZZ010101AB2" }),
    (error) => error.getStatus() === 409,
  );
  await assert.rejects(() => access.findCapture(gestorIdentity, otherId, company.id), denied);

  const available = await access.listCaptures(gestorIdentity, ownerId, undefined, { tray: "comun" });
  const companySummary = available.items.find(({ caseId }) => caseId === company.id);
  assert.equal(companySummary?.clientName, null);
  assert.equal(Object.hasOwn(companySummary, "clientRfc"), false);

  const claimedCompany = await access.claimCapture(gestorIdentity, ownerId, company.id, 0);
  const preserved = await access.correctCapture(gestorIdentity, ownerId, company.id, claimedCompany.revision, {
    ...capture, clientName: business.clientName,
  });
  assert.equal(preserved.clientRfc, "RZZ010101AB1");
  const individual = await access.correctCapture(gestorIdentity, ownerId, company.id, preserved.revision, {
    ...capture, clientType: "fisica", clientCurp: "xexx010101hdfxxx09",
  });
  assert.equal(individual.clientType, "fisica");
  assert.equal(individual.clientRfc, null);
  assert.equal(individual.clientCurp, "XEXX010101HDFXXX09");
  await database.tenantMembership.updateMany({ where: { tenantId: ownerId, ...reviewer }, data: { active: false } });
  await assert.rejects(() => access.findCapture(reviewer, ownerId, created.id), denied);
  assert.equal(await database.case.count({ where: { tenantId: ownerId } }), 4);
});

test("la API verifica tokens de acceso y aplica permisos de Gestoría", async (t) => {
  const { exportJWK, generateKeyPair, SignJWT } = require("jose");
  const issuer = "https://auth.example.test";
  const audience = "https://api.example.test";
  const jwks = issuer + "/jwks";
  const config = { OIDC_ISSUER: issuer, OIDC_JWKS_URL: jwks, OIDC_API_AUDIENCE: audience };
  const previous = Object.fromEntries(Object.keys(config).map((key) => [key, process.env[key]]));
  Object.assign(process.env, config);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const publicJwk = { ...await exportJWK(publicKey), kid: "test-1", alg: "RS256", use: "sig" };
  const httpFetch = globalThis.fetch;
  const jwksFetch = t.mock.method(globalThis, "fetch", async (url, options) => {
    if (String(url) === jwks) return Response.json({ keys: [publicJwk] });
    return httpFetch(url, options);
  });

  const app = await NestFactory.create(AppModule, { logger: false });
  app.setGlobalPrefix("api/v1");
  const database = app.get(DatabaseService).client;
  const tenantId = randomUUID();
  const otherId = randomUUID();
  const caseId = randomUUID();
  const gestora = "gestora-prueba";
  const revisora = "revisora-prueba";
  const segundoGestor = "segundo-gestor-prueba";
  const supervisora = "supervisora-prueba";
  t.after(async () => {
    try {
      await database.tenantMembership.deleteMany({ where: { tenantId } });
      await database.vehicleManagementCapture.deleteMany({ where: { tenantId: { in: [tenantId, otherId] } } });
      await database.case.deleteMany({ where: { tenantId: { in: [tenantId, otherId] } } });
      await database.tenant.deleteMany({ where: { id: { in: [tenantId, otherId] } } });
    } finally {
      await app.close();
    }
  });

  await database.tenant.createMany({ data: [tenantId, otherId].map((id) => ({ id, slug: `test-${id}` })) });
  await database.tenantMembership.createMany({ data: [
    { tenantId, issuer, subject: gestora, permissions: ["VEHICLE_CAPTURE_CREATE", "VEHICLE_CAPTURE_READ", "VEHICLE_CAPTURE_EDIT"] },
    { tenantId, issuer, subject: revisora, permissions: ["VEHICLE_CAPTURE_READ"] },
    { tenantId, issuer, subject: segundoGestor, permissions: ["VEHICLE_CAPTURE_READ", "VEHICLE_CAPTURE_EDIT", "VEHICLE_CAPTURE_CLOSE"] },
    { tenantId, issuer, subject: supervisora, permissions: ["VEHICLE_CAPTURE_READ", "VEHICLE_CAPTURE_REVIEW"] },
  ] });
  await app.listen(0, "127.0.0.1");
  const baseUrl = await app.getUrl();
  const route = `/api/v1/cuentas/${tenantId}/gestoria/capturas`;
  const capture = {
    clientName: "Persona ficticia",
    reporterPhone: "0000000001",
    reporterName: "Reportante ficticio",
    reporterEmail: "reportante@example.test",
    paymentSource: "fondo",
    notes: "Solicitud de prueba",
    vehicle: { vin: "VIN-FICTICIO", brand: "Marca de prueba", model: "Modelo A", year: "2020", ownerName: "Propietario ficticio" },
    entity: "CDMX",
    procedures: ["Cambio de propietario"],
  };

  const sign = (subject, options = {}) => new SignJWT({})
    .setProtectedHeader({ alg: "RS256", kid: publicJwk.kid, typ: options.typ ?? "at+jwt" })
    .setIssuer(options.issuer ?? issuer)
    .setAudience(options.audience ?? audience)
    .setSubject(subject)
    .setIssuedAt()
    .setExpirationTime(options.expiration ?? "5m")
    .sign(options.signer ?? privateKey);

  const token = await sign(gestora);
  const reviewToken = await sign(revisora);
  const secondToken = await sign(segundoGestor);
  const supervisorToken = await sign(supervisora);
  const request = (path, { method = "GET", bearer, body, key } = {}) => httpFetch(baseUrl + path, {
    method,
    headers: {
      ...(bearer ? { Authorization: "Bearer " + bearer } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const getStatus = async (path, options) => {
    const response = await request(path, options);
    await response.body?.cancel();
    return response.status;
  };

  const unauthorizedTokens = [
    undefined,
    await sign(gestora, { issuer: "https://other.example.test" }),
    await sign(gestora, { audience: "https://wrong.example.test" }),
    await sign(gestora, { expiration: Math.floor(Date.now() / 1000) - 60 }),
    await sign(gestora, { typ: "JWT" }),
    await sign(gestora, { signer: (await generateKeyPair("RS256")).privateKey }),
  ];
  for (const bearer of unauthorizedTokens) {
    assert.equal(await getStatus(route + "/" + caseId, { bearer }), 401);
  }
  assert.ok(jwksFetch.mock.calls.length > 0);
  assert.equal(await getStatus(route, { method: "POST", bearer: token, body: capture }), 400);
  assert.equal(await getStatus(route, { method: "POST", bearer: reviewToken, body: capture, key: caseId }), 403);

  for (const reporterPhone of ["0000", "0000000000", "1111111111"]) {
    assert.equal(await getStatus(route, { method: "POST", bearer: token, body: { ...capture, reporterPhone }, key: randomUUID() }), 400);
  }
  const created = await request(route, { method: "POST", bearer: token, body: capture, key: caseId });
  assert.equal(created.status, 201);
  assert.equal(created.headers.get("cache-control"), "no-store");
  const initial = await created.json();
  assert.match(initial.folio, /^GV-\d{4}-0000001$/);
  assert.equal(initial.caseId, caseId);
  assert.equal(initial.revision, 0);
  assert.equal(initial.reporterEmail, capture.reporterEmail);
  assert.equal(initial.paymentSource, capture.paymentSource);
  assert.equal(initial.vehicleYear, capture.vehicle.year);
  assert.equal(initial.ownerName, capture.vehicle.ownerName);
  assert.equal(Object.hasOwn(initial, "creationFingerprint"), false);
  assert.equal(await getStatus(route.replace(tenantId, otherId) + "/" + caseId, { bearer: token }), 403);
  assert.equal(await getStatus(route + "/" + randomUUID(), { bearer: reviewToken }), 404);
  assert.equal(await getStatus(route + "/" + caseId, { bearer: reviewToken }), 404);

  const secondId = randomUUID();
  const multipleProcedures = [...capture.procedures, "Certificación de tenencias"];
  const second = await request(route, {
    method: "POST", bearer: token, body: { ...capture, procedures: multipleProcedures }, key: secondId,
  });
  assert.equal(second.status, 201);
  assert.deepEqual((await second.json()).procedures, multipleProcedures);

  const remaining = Array.from({ length: 19 }, () => randomUUID());
  const service = app.get(VehicleManagementService);
  await Promise.all(remaining.map((id) => service.createCapture(tenantId, id, capture)));
  await service.createCapture(otherId, randomUUID(), { ...capture, clientName: "Otra cuenta" });
  await service.createCase(tenantId);
  await database.case.updateMany({ where: { tenantId }, data: { createdAt: new Date("2026-01-01T12:00:00.000Z") } });

  assert.equal(await getStatus(route), 401);
  assert.equal(await getStatus(route.replace(tenantId, otherId), { bearer: reviewToken }), 403);
  assert.equal(await getStatus(route + "?after=invalido", { bearer: reviewToken }), 400);
  const reviewerList = await request(route, { bearer: reviewToken });
  assert.deepEqual(await reviewerList.json(), { items: [], nextCursor: null });
  const panelRoute = route + "/panel";
  assert.equal(await getStatus(panelRoute), 401);
  assert.equal(await getStatus(panelRoute.replace(tenantId, otherId), { bearer: token }), 403);
  const limitedPanel = await request(panelRoute, { bearer: reviewToken });
  assert.deepEqual(await limitedPanel.json(), {
    canCreate: false, canRead: true, counts: { own: 0, available: null, review: null }, recent: [],
  });
  const availablePanel = await request(panelRoute, { bearer: token });
  assert.equal(availablePanel.headers.get("cache-control"), "no-store");
  const summary = await availablePanel.json();
  assert.deepEqual(summary.counts, { own: 0, available: 21, review: null });
  assert.equal(summary.recent.length, 5);
  assert.ok(summary.recent.every((item) => item.clientName === null));
  const list = await request(route, { bearer: token });
  assert.equal(list.status, 200);
  assert.equal(list.headers.get("cache-control"), "no-store");
  const firstPage = await list.json();
  assert.equal(firstPage.items.length, 20);
  assert.equal(firstPage.nextCursor, firstPage.items.at(-1).caseId);
  assert.deepEqual(Object.keys(firstPage.items[0]).sort(), ["caseId", "clientName", "createdAt", "entity", "folio", "procedures", "revision"]);
  const next = await request(route + "?after=" + firstPage.nextCursor, { bearer: token });
  assert.equal(next.status, 200);
  const lastPage = await next.json();
  assert.equal(lastPage.nextCursor, null);
  const listedIds = [...firstPage.items, ...lastPage.items].map((item) => item.caseId);
  assert.deepEqual(listedIds, [caseId, secondId, ...remaining].sort().reverse());

  const items = [...firstPage.items, ...lastPage.items];
  assert.ok(items.every((item) => item.clientName === null));
  assert.deepEqual(items.map(({ folio }) => Number(folio.split("-").at(-1))).sort((a, b) => a - b),
    Array.from({ length: items.length }, (_, index) => index + 1));
  const byFolio = route + "?referencia=" + initial.folio.toLowerCase();
  const filtered = await request(byFolio + "&bandeja=comun", { bearer: token });
  assert.deepEqual((await filtered.json()).items.map((item) => item.caseId), [caseId]);
  assert.deepEqual(await (await request(byFolio + "&bandeja=comun", { bearer: reviewToken })).json(), { items: [], nextCursor: null });

  // El cambio de día en CDMX ocurre a las 06:00 UTC en enero.
  await database.case.update({ where: { tenantId_id: { tenantId, id: caseId } },
    data: { createdAt: new Date("2026-01-02T05:59:59.999Z") } });
  await database.case.update({ where: { tenantId_id: { tenantId, id: secondId } },
    data: { createdAt: new Date("2026-01-02T06:00:00.000Z") } });
  const onJanuarySecond = await request(route + "?fecha=2026-01-02&bandeja=comun", { bearer: token });
  assert.equal(onJanuarySecond.status, 200);
  assert.deepEqual((await onJanuarySecond.json()).items.map((item) => item.caseId), [secondId]);
  const beforeMidnight = await request(byFolio + "&fecha=2026-01-01", { bearer: token });
  assert.deepEqual((await beforeMidnight.json()).items.map((item) => item.caseId), [caseId]);
  assert.equal(await getStatus(route + "?fecha=2026-02-30", { bearer: token }), 400);
  assert.equal(await getStatus(route.replace(tenantId, otherId) + "?fecha=2026-01-02", { bearer: token }), 403);

  const claim = (id, bearer, revision = 0) => request(route + "/" + id + "/tomar", { method: "POST", bearer, body: { revision } });
  assert.equal(await getStatus(route + "/" + caseId + "/tomar", { method: "POST", bearer: reviewToken, body: { revision: 0 } }), 403);
  assert.equal(await getStatus(route.replace(tenantId, otherId) + "/" + caseId + "/tomar", { method: "POST", bearer: token, body: { revision: 0 } }), 403);
  const results = await Promise.all([claim(secondId, token), claim(secondId, secondToken)]);
  assert.deepEqual(results.map((result) => result.status).sort(), [200, 409]);
  for (const result of results) await result.body?.cancel();

  const claimed = await claim(caseId, token);
  assert.equal(claimed.status, 200);
  assert.equal((await claimed.json()).revision, 1);
  const reClaim = await claim(caseId, token);
  assert.equal((await reClaim.json()).revision, 1);
  assert.equal(await getStatus(route + "/" + caseId, { bearer: secondToken }), 404);
  const correction = { revision: 1, capture: { ...capture, clientName: "Nombre ficticio corregido", municipality: "Municipio Sintético", procedures: multipleProcedures } };
  assert.equal(await getStatus(route + "/" + caseId, { method: "PATCH", bearer: secondToken, body: correction }), 404);
  assert.equal(await getStatus(route + "/" + caseId, { method: "PATCH", bearer: reviewToken, body: correction }), 403);
  const updated = await request(route + "/" + caseId, { method: "PATCH", bearer: token, body: correction });
  assert.equal(updated.status, 200);
  const revised = await updated.json();
  assert.equal(revised.revision, 2);
  assert.deepEqual(revised.procedures, multipleProcedures);
  assert.equal(revised.notes, capture.notes);
  assert.equal(revised.vehicleBrand, capture.vehicle.brand);
  assert.equal(await getStatus(route + "/" + caseId, { method: "PATCH", bearer: token, body: correction }), 409);
  const own = await request(byFolio + "&bandeja=mis", { bearer: token });
  assert.equal((await own.json()).items[0].clientName, correction.capture.clientName);
  const ownerPanel = await (await request(panelRoute, { bearer: token })).json();
  assert.ok(ownerPanel.counts.own >= 1);
  assert.deepEqual(await (await request(byFolio, { bearer: secondToken })).json(), { items: [], nextCursor: null });
  const byUuid = await request(route + "?referencia=" + caseId.toUpperCase(), { bearer: token });
  assert.equal((await byUuid.json()).items[0].folio, initial.folio);

  const findMatches = async (search, group, bearer = token) => {
    const params = new URLSearchParams({ buscar: search, grupo: group });
    const response = await request(route + "?" + params, { bearer });
    assert.equal(response.status, 200);
    return (await response.json()).items;
  };
  assert.deepEqual((await findMatches("ficticio CORREGIDO", "cliente")).map((item) => item.caseId), [caseId]);
  assert.equal((await findMatches("ficticio CORREGIDO", "cliente", secondToken)).length, 0);
  assert.equal((await findMatches("ficticio CORREGIDO", "vehiculo")).length, 0);
  assert.equal((await findMatches("cipio Sint", "tramite"))[0].municipality, correction.capture.municipality);
  assert.equal((await findMatches("%%", "todos")).length, 0);

  const byVin = await findMatches(capture.vehicle.vin.toLowerCase(), "vehiculo");
  const ownedCount = results[0].status === 200 ? 2 : 1;
  assert.equal(byVin.length, ownedCount);
  assert.ok(byVin.every((item) => item.vehicle.vinCount === ownedCount));
  const related = { tenantId_caseId: { tenantId, caseId: remaining[0] } };
  await database.vehicleManagementCapture.update({
    where: related, data: { ownerIssuer: issuer, ownerSubject: gestora, vin: capture.vehicle.vin.toLowerCase() },
  });
  const repetitions = await findMatches(capture.vehicle.vin.toUpperCase(), "vehiculo");
  assert.equal(repetitions.length, ownedCount + 1);
  assert.ok(repetitions.every((item) => item.vehicle.vinCount === ownedCount + 1));
  await database.vehicleManagementCapture.update({
    where: related, data: { ownerIssuer: null, ownerSubject: null, vin: capture.vehicle.vin },
  });


  const documents = [
    { kind: "factura", status: "original", notes: "" },
    { kind: "identificacion", status: "copia", notes: "Identificación de prueba" },
    { kind: "tenencia", status: "sin_entregar", notes: "" },
  ];
  const documentsRoute = route + "/" + caseId + "/documentos";
  const docOptions = { method: "PATCH", bearer: token, body: { revision: revised.revision, documents } };
  const invoiceNote = { kind: "factura", status: "observacion", notes: "Verificar con el cliente" };
  assert.equal(await getStatus(documentsRoute, { ...docOptions, body: { ...docOptions.body, documents: [{ ...invoiceNote, notes: "" }] } }), 400);
  assert.equal(await getStatus(documentsRoute, { ...docOptions, body: { ...docOptions.body, documents: [{ ...invoiceNote, kind: "carta_factura" }] } }), 400);

  assert.equal(await getStatus(documentsRoute, { ...docOptions, body: { ...docOptions.body, documents: [documents[0], documents[0]] } }), 400);
  assert.equal(await getStatus(documentsRoute, { ...docOptions, body: { ...docOptions.body, documents: [{ ...documents[1], notes: "" }] } }), 400);
  assert.equal(await getStatus(documentsRoute, { ...docOptions, bearer: reviewToken }), 403);
  assert.equal(await getStatus(documentsRoute, { ...docOptions, bearer: secondToken }), 404);
  assert.equal(await getStatus(documentsRoute.replace(tenantId, otherId), docOptions), 403);
  const savedDocuments = await request(documentsRoute, docOptions);
  assert.equal(savedDocuments.status, 200);
  const documented = await savedDocuments.json();
  assert.equal(documented.revision, revised.revision + 1);
  assert.deepEqual(documented.documents, documents);
  assert.ok(Date.parse(documented.documentsUpdatedAt));
  assert.equal(await getStatus(documentsRoute, docOptions), 409);
  assert.deepEqual((await (await request(route + "/" + caseId, { bearer: token })).json()).documents, documents);
  const replayed = await request(route, { method: "POST", bearer: token, body: capture, key: caseId });
  assert.equal(replayed.status, 201);
  assert.deepEqual(await replayed.json(), initial);

  const historyRoute = route + "/" + caseId + "/historial";
  assert.equal(await getStatus(historyRoute), 401);
  assert.equal(await getStatus(historyRoute.replace(tenantId, otherId), { bearer: token }), 403);
  assert.equal(await getStatus(historyRoute, { bearer: secondToken }), 404);
  const release = (bearer, revision, reason) => getStatus(route + "/" + caseId + "/devolver", {
    method: "POST", bearer, body: { revision, reason },
  });
  assert.equal(await release(secondToken, documented.revision, "Motivo ficticio"), 409);
  assert.equal(await release(token, 1, "Revisión obsoleta"), 409);
  assert.equal(await release(token, documented.revision, " "), 400);
  assert.equal(await release(token, documented.revision, "Cambio de turno"), 204);
  assert.equal(await getStatus(route + "/" + caseId, { bearer: token }), 404);
  assert.equal(await getStatus(historyRoute, { bearer: token }), 404);
  const staleClaim = await claim(caseId, token);
  assert.equal(staleClaim.status, 409);
  await staleClaim.body?.cancel();
  const transferred = await claim(caseId, secondToken, documented.revision + 1);
  assert.equal(transferred.status, 200);
  const transferredCapture = await transferred.json();
  assert.equal(transferredCapture.revision, documented.revision + 2);
  assert.deepEqual(transferredCapture.documents, documents);
  assert.equal(await getStatus(route + "/" + caseId, { bearer: token }), 404);
  assert.equal(await getStatus(route + "/" + caseId, { bearer: secondToken }), 200);
  assert.equal(await getStatus(historyRoute, { bearer: token }), 404);
  const history = await request(historyRoute, { bearer: secondToken });
  assert.equal(history.status, 200);
  assert.equal(history.headers.get("cache-control"), "no-store");
  const entries = await history.json();
  const { z } = require("zod");
  const eventDate = z.iso.datetime();
  assert.ok(entries.every((entry) => eventDate.safeParse(entry.date).success));
  assert.deepEqual(entries, [
    { action: "CLAIMED", ownAction: true, reason: null },
    { action: "RELEASED", ownAction: false, reason: "Cambio de turno" },
    { action: "CLAIMED", ownAction: false, reason: null },
  ].map((entry, index) => ({ ...entry, date: entries[index]?.date })));
  const log = await database.vehicleCaptureAssignmentEvent.findMany({
    where: { tenantId, caseId }, orderBy: { id: "asc" },
    select: { action: true, actorSubject: true, reason: true },
  });
  assert.deepEqual(log, [
    { action: "CLAIMED", actorSubject: gestora, reason: null },
    { action: "RELEASED", actorSubject: gestora, reason: "Cambio de turno" },
    { action: "CLAIMED", actorSubject: segundoGestor, reason: null },
  ]);

  const operation = route + "/" + caseId + "/operacion";
  const files = route + "/" + caseId + "/archivos";
  const readOperation = async (bearer = secondToken) => {
    const result = await request(operation, { bearer });
    assert.equal(result.status, 200);
    return result.json();
  };
  const transition = (index, stage, attachmentId) => ({ action: "estado", index, stage, note: "Operación ficticia", attachmentId });
  let current = (await readOperation()).revision;
  const writeOperation = async (change, status = 200, bearer = secondToken) => {
    const result = await request(operation, { method: "POST", bearer, body: { revision: current, change } });
    assert.equal(result.status, status, JSON.stringify(await result.clone().json()));
    if (result.ok) current = (await result.json()).revision;
    else await result.body?.cancel();
  };
  const fixturePdf = Buffer.from("%PDF-1.4\n% Archivo ficticio de integración\n%%EOF");
  const upload = async (kind, contents = fixturePdf, status = 201) => {
    const form = new FormData();
    form.set("revision", String(current));
    form.set("kind", kind);
    form.set("file", new Blob([contents], { type: "application/pdf" }), "prueba.pdf");
    const result = await httpFetch(baseUrl + files, {
      method: "POST", headers: { Authorization: "Bearer " + secondToken }, body: form,
    });
    assert.equal(result.status, status);
    if (!result.ok) { await result.body?.cancel(); return; }
    const saved = await result.json();
    current = saved.revision;
    return saved.id;
  };
  assert.equal(await getStatus(operation, { bearer: supervisorToken }), 404);
  assert.equal(await getStatus(operation, { bearer: token }), 404);
  assert.equal(await getStatus(operation.replace(tenantId, otherId), { bearer: supervisorToken }), 403);
  assert.equal((await readOperation()).procedures[0].stage, "Recibido");
  await writeOperation({ action: "concluir", note: "Aún falta trámite" }, 409);
  await writeOperation(transition(0, "En proceso"), 409);
  await writeOperation(transition(0, "Documentación completa"));
  assert.equal(await getStatus(route + "/" + caseId, {
    method: "PATCH", bearer: secondToken, body: { revision: current, capture },
  }), 409);
  await writeOperation(transition(0, "En proceso"));
  await writeOperation(transition(0, "En revisión"), 400);
  await upload("resultado", Buffer.from("archivo que no es PDF"), 400);
  const resultFile = await upload("resultado");
  const deposit = await upload("deposito");
  await writeOperation({
    action: "movimiento", kind: "pago", amountCents: 125050, date: "2026-12-02", method: "Transferencia", attachmentId: deposit,
  });
  await writeOperation({ action: "movimiento", kind: "saldo", amountCents: 0, date: "2026-12-02" });
  assert.equal((await readOperation()).reportedBalanceCents, 0);
  await writeOperation({
    action: "comprobar_derechos", date: "2026-12-02", method: "transferencia",
    deliveredCents: 150000, justifiedCents: 90000, returnedCents: 30000, attachmentId: deposit,
  });
  const rights = (await readOperation()).events[0];
  assert.equal(rights.data.deliveredCents - rights.data.justifiedCents - rights.data.returnedCents, 30000);
  await writeOperation({
    action: "actualizar_comprobacion", entryId: rights.id, date: "2026-12-03", justifiedCents: 120000, returnedCents: 30000,
  });
  const invoice = { date: "2026-12-02", invoice: "QA-01", baseCents: 100000, taxCents: 16000 };
  await writeOperation({ action: "factura_cliente", ...invoice, attachmentId: deposit }, 400);
  await writeOperation({ action: "factura_cliente", ...invoice });
  const invoiceId = (await readOperation()).events[0].id;
  await writeOperation({ action: "registrar_pago_factura", entryId: invoiceId, date: "2026-12-01" }, 400);
  await writeOperation({ action: "registrar_pago_factura", entryId: invoiceId, date: "2026-12-03", attachmentId: deposit });
  await writeOperation({ action: "registrar_pago_factura", entryId: invoiceId, date: "2026-12-04" }, 409);
  await writeOperation({ action: "honorarios_proveedor", ...invoice, invoice: "QA-02", provider: "Proveedor ficticio" });
  await writeOperation(transition(0, "En revisión", deposit), 400);
  await writeOperation(transition(0, "En revisión", resultFile));
  assert.equal((await readOperation()).procedures[1].stage, "Recibido");
  assert.equal((await (await request(route + "?bandeja=revision", { bearer: supervisorToken })).json()).items[0].caseId, caseId);
  assert.deepEqual((await (await request(route + "?bandeja=revision", { bearer: secondToken })).json()).items, []);
  const review = await readOperation(supervisorToken);
  assert.equal(review.canWork, false);
  const reviewPanel = await (await request(panelRoute, { bearer: supervisorToken })).json();
  assert.deepEqual(reviewPanel.counts, { own: 0, available: null, review: 1 });
  assert.deepEqual(reviewPanel.recent, []);
  assert.equal(review.reportedBalanceCents, null);
  assert.deepEqual(review.files.map(({ id }) => id), [resultFile]);
  assert.ok(review.events.every(({ data }) => data.action === "estado"));
  assert.equal(await getStatus(files + "/" + deposit, { bearer: supervisorToken }), 404);
  assert.equal(await getStatus(files + "/" + resultFile, { bearer: token }), 404);
  const downloaded = await request(files + "/" + resultFile, { bearer: supervisorToken });
  assert.equal(downloaded.status, 200);
  assert.match(downloaded.headers.get("content-disposition"), /^attachment; /);
  assert.deepEqual(Buffer.from(await downloaded.arrayBuffer()), fixturePdf);
  await writeOperation(transition(0, "Listo"), 403);
  await writeOperation(transition(0, "Listo"), 200, supervisorToken);
  assert.equal(await getStatus(operation, { bearer: supervisorToken }), 404);
  const delivery = await upload("entrega");
  await writeOperation(transition(0, "Entregado", delivery));
  await writeOperation(transition(1, "Documentación completa"));
  await writeOperation(transition(1, "En proceso"));
  await writeOperation(transition(1, "En revisión", resultFile));
  await writeOperation(transition(1, "Cancelado"), 200, supervisorToken);
  await writeOperation({ action: "concluir", note: "Cierre de prueba" });
  const finished = await readOperation();
  assert.ok(finished.closedAt);
  assert.deepEqual(finished.procedures.map(({ stage }) => stage), ["Entregado", "Cancelado"]);
  assert.equal(await getStatus(documentsRoute, { ...docOptions, bearer: secondToken, body: { documents, revision: current } }), 409);
  assert.equal(await release(secondToken, current, "No se debe devolver"), 409);
  await writeOperation({ action: "reabrir", index: 0, note: "Reapertura de prueba" });
  const reopened = await readOperation();
  assert.equal(reopened.closedAt, null);
  assert.equal(reopened.procedures[0].stage, "En proceso");
  assert.equal(reopened.procedures[1].stage, "Cancelado");
  assert.ok(reopened.events.find(({ data }) => data.action === "concluir"));

  await database.tenantMembership.updateMany({ where: { tenantId, issuer, subject: revisora }, data: { active: false } });
  assert.equal(await getStatus(route + "/" + caseId, { bearer: reviewToken }), 403);
  assert.equal(await getStatus(route, { bearer: reviewToken }), 403);
  assert.equal(await getStatus(panelRoute, { bearer: reviewToken }), 403);
});
