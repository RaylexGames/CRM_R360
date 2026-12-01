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
  await expect(page.getByRole("heading", { name: "CRM Legal R360" })).toBeVisible();
  await expect(page.getByText("API conectada", { exact: true })).toBeVisible();
});

test("valida una captura sintética de Gestoría sin guardar datos", async ({ page }) => {
  await page.goto("/gestoria");
  await page.getByLabel("Nombre del cliente").fill("Persona ficticia");
  await page.getByLabel("Teléfono de quien reporta").fill("0000000001");
  await page.getByLabel("Serie o VIN").fill("VIN-FICTICIO");
  await page.getByLabel("Entidad", { exact: true }).selectOption("CDMX");
  await page.getByRole("button", { name: "Validar captura" }).click();
  await expect(page.getByRole("status")).toHaveText("Selecciona entre uno y seis trámites.");
  await page.getByLabel("Cambio de propietario").check();
  await page.getByRole("button", { name: "Validar captura" }).click();
  await expect(page.getByRole("status")).toHaveText("Captura válida. Los datos no se guardaron.");
});
