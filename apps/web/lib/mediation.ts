import { cache } from "react";
import { mediationCaseSchema, mediationCollectionSchema, type MediationCollection } from "@r360/shared";
import { sessionAccessToken, webAuthSettings } from "./gestoria-auth";

type Access =
  | { status: "ready"; collection: MediationCollection }
  | { status: "unconfigured" | "anonymous" | "expired" | "denied" | "unavailable" };

export function mediationApiUrl(tenantId: string, suffix = "") {
  return new URL(`/api/v1/cuentas/${tenantId}/mediacion/expedientes${suffix}`,
    process.env.API_BASE_URL ?? "http://127.0.0.1:3001");
}

export const readMediation = cache(async (search?: string, before?: string): Promise<Access> => {
  const settings = webAuthSettings();
  if (!settings) return { status: "unconfigured" };
  const token = await sessionAccessToken(settings);
  if (!token) return { status: "anonymous" };
  try {
    const url = mediationApiUrl(settings.tenantId);
    if (search) url.searchParams.set("buscar", search);
    if (before) url.searchParams.set("antes", before);
    const response = await fetch(url, {
      cache: "no-store", redirect: "error", headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(4_000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 401) return { status: "expired" };
      if (response.status === 403) return { status: "denied" };
      return { status: "unavailable" };
    }
    return { status: "ready", collection: mediationCollectionSchema.parse(await response.json()) };
  } catch {
    return { status: "unavailable" };
  }
});

export async function readMediationCase(id: string) {
  const settings = webAuthSettings();
  const token = settings && await sessionAccessToken(settings);
  if (!settings || !token) return undefined;
  try {
    const response = await fetch(mediationApiUrl(settings.tenantId, `/${id}`), {
      cache: "no-store", redirect: "error", headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(4_000),
    });
    if (response.ok) return mediationCaseSchema.parse(await response.json());
    await response.body?.cancel();
  } catch {
    return undefined;
  }
}
