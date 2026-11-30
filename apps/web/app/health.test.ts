import { afterEach, describe, expect, it, vi } from "vitest";
import { isApiReady } from "./health";

afterEach(() => vi.unstubAllGlobals());

describe("isApiReady", () => {
  it("consulta el endpoint versionado sin caché", async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ status: "ok" }));
    vi.stubGlobal("fetch", fetch);

    await expect(isApiReady("http://127.0.0.1:3001")).resolves.toBe(true);
    expect(fetch).toHaveBeenCalledWith(new URL("http://127.0.0.1:3001/api/v1/health"), expect.objectContaining({ cache: "no-store" }));
  });

  it.each([
    Response.json({ status: "unavailable" }, { status: 503 }),
    Response.json({ status: "unavailable" }),
    Response.json({ status: "desconocido" }),
    new Response("<html>Error</html>"),
  ])("rechaza una respuesta sin confirmación de salud", async (response) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));

    await expect(isApiReady()).resolves.toBe(false);
  });

  it("maneja un fallo de red", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));

    await expect(isApiReady()).resolves.toBe(false);
  });
});
