import { healthResponseSchema } from "@r360/shared";

export async function isApiReady(baseUrl = process.env.API_BASE_URL) {
  try {
    const endpoint = new URL("/api/v1/health", baseUrl ?? "http://127.0.0.1:3001");
    const response = await fetch(endpoint, {
      cache: "no-store",
      signal: AbortSignal.timeout(4_000),
    });
    if (!response.ok) return false;

    const result = healthResponseSchema.safeParse(await response.json());
    return result.success && result.data.status === "ok";
  } catch {
    return false;
  }
}
