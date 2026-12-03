import { cache } from "react";
import { assistanceCollectionSchema, type AssistanceCollection } from "@r360/shared";
import { sessionAccessToken, webAuthSettings } from "./gestoria-auth";

export type AssistanceAccess =
  | { status: "ready"; collection: AssistanceCollection }
  | { status: "unconfigured" | "anonymous" | "expired" | "denied" | "unavailable" };

export function assistanceApiUrl(tenantId: string, suffix = "") {
  return new URL(`/api/v1/cuentas/${tenantId}/asistencia/expedientes${suffix}`,
    process.env.API_BASE_URL ?? "http://127.0.0.1:3001");
}

export const readAssistance = cache(async (): Promise<AssistanceAccess> => {
  const settings = webAuthSettings();
  if (!settings) return { status: "unconfigured" };
  const token = await sessionAccessToken(settings);
  if (!token) return { status: "anonymous" };

  try {
    const response = await fetch(assistanceApiUrl(settings.tenantId), {
      cache: "no-store", redirect: "error", headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(4_000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 401) return { status: "expired" };
      if (response.status === 403) return { status: "denied" };
      return { status: "unavailable" };
    }
    return { status: "ready", collection: assistanceCollectionSchema.parse(await response.json()) };
  } catch {
    return { status: "unavailable" };
  }
});
