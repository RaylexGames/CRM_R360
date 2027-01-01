import { expect, test } from "@playwright/test";

test("la API comprueba PostgreSQL y la web refleja la conexión", async ({ page, request }) => {
  const apiUrl = `http://127.0.0.1:${process.env.API_PORT ?? "3001"}`;
  const health = await request.get(`${apiUrl}/api/v1/health`);
  expect(health.status()).toBe(200);
  expect(health.headers()["cache-control"]).toBe("no-store");
  expect(await health.json()).toEqual({ status: "ok" });

  const swagger = await request.get(`${apiUrl}/docs-json`);
  expect(swagger.status()).toBe(200);
  const spec = await swagger.json();
  expect(spec.paths["/api/v1/health"].get.responses).toHaveProperty("503");

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Panel de control" })).toBeVisible();
  await expect(page.getByText("API conectada", { exact: true })).toBeVisible();
});

test("la portada enlaza a Gestoría y distingue el acceso pendiente a Cabina", async ({ page }) => {
  await page.goto("/");
  const sistema = page.getByRole("article").filter({ hasText: "Asistencia Legal Automovilística" });
  await expect(sistema.getByText("Acceso por configurar", { exact: true })).toBeVisible();
  await expect(sistema.getByRole("link")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Expedientes recientes" })).toHaveCount(0);
  await page.getByRole("link", { name: "Abrir demostración" }).click();
  await expect(page).toHaveURL(/\/gestoria$/);
  await expect(page.getByRole("heading", { name: "Captura de Gestoría Vehicular" })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Navegación principal" });
  await expect(nav.getByRole("link", { name: "Gestoría Vehicular" })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: "Panel de control" }).click();
  await expect(page.getByRole("heading", { name: "Sistemas" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("valida una captura sintética de Gestoría sin guardar datos", async ({ page }) => {
  await page.goto("/gestoria");
  await page.getByLabel("Tipo de cliente").selectOption("fisica");
  await page.getByLabel("Nombre del cliente").fill("Persona ficticia");
  await page.getByLabel("CURP", { exact: true }).fill("XEXX010101HDFXXX09");
  await expect(page.getByLabel("RFC", { exact: true })).toHaveCount(0);
  await page.getByLabel("Teléfono de quien reporta").fill("0000000001");
  await page.getByLabel("Correo electrónico").fill("reportante@example.test");
  await page.getByLabel("Tipo de pago de derechos").selectOption("financiado");
  await expect(page.getByLabel("Serie o VIN")).toBeHidden();
  await page.getByRole("button", { name: "Validar captura" }).click();
  await expect(page.getByLabel("Serie o VIN")).toBeVisible();
  await page.getByLabel("Serie o VIN").fill("VIN-FICTICIO");
  await page.getByLabel("Año del vehículo").fill("2020");
  await page.getByLabel("Entidad", { exact: true }).selectOption("CDMX");
  await page.getByRole("button", { name: "Validar captura" }).click();
  await expect(page.getByRole("status")).toHaveText("Selecciona entre uno y seis trámites.");
  await expect(page.getByRole("group", { name: "Trámites solicitados" }).getByRole("checkbox").first()).toBeFocused();
  await page.getByLabel("Cambio de propietario").check();
  await page.getByLabel("Certificación de tenencias").check();
  await expect(page.getByText("2 de 6 seleccionados.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Validar captura" }).click();
  await expect(page.getByRole("status")).toHaveText("Captura válida. Los datos no se guardaron.");

  await page.getByLabel("Tipo de cliente").selectOption("moral");
  await expect(page.getByLabel("CURP", { exact: true })).toHaveCount(0);
  await page.getByLabel("Razón social").fill("Empresa ficticia");
  await page.getByLabel("RFC", { exact: true }).fill("rzz010101ab1");
  await page.getByRole("button", { name: "Validar captura" }).click();
  await expect(page.getByRole("status")).toHaveText("Captura válida. Los datos no se guardaron.");
});

test("publica el manifiesto de instalación y sus iconos", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", "/icons/apple-touch-icon.png");

  const response = await request.get("/manifest.webmanifest");
  expect(response.ok()).toBe(true);
  const manifest = await response.json();
  expect(manifest).toMatchObject({ name: "CRM Legal R360", start_url: "/", scope: "/", display: "standalone" });
  expect(manifest.icons).toEqual(expect.arrayContaining([
    expect.objectContaining({ sizes: "192x192" }),
    expect.objectContaining({ sizes: "512x512", purpose: "maskable" }),
  ]));
  for (const icon of [...manifest.icons, { src: "/icons/apple-touch-icon.png" }]) {
    const asset = await request.get(icon.src);
    expect(asset.ok()).toBe(true);
    expect(asset.headers()["content-type"]).toContain("image/png");
  }
});
