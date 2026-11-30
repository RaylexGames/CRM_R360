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
