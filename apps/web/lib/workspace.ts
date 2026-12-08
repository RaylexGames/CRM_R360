import { cache } from "react";
import { vehicleManagementDashboardSchema, type VehicleManagementDashboard } from "@r360/shared";
import { sessionAccessToken, webAuthSettings } from "./gestoria-auth";

export const gestoriaModule = {
  id: "gestoria",
  name: "Gestoría Vehicular",
  description: "Alta, asignación y seguimiento de trámites vehiculares, del expediente a la entrega.",
  href: "/gestoria",
} as const;

export const assistanceModule = {
  id: "asistencia",
  name: "Asistencia Legal Automovilística",
  description: "Recepción de siniestros, asignación de abogados y seguimiento desde Cabina.",
  href: "/asistencia",
} as const;

export const mediationModule = {
  id: "mediacion",
  name: "Mediación",
  description: "Apertura de expedientes y datos de las partes involucradas.",
  href: "/mediacion",
} as const;

export const modules = [gestoriaModule, assistanceModule, mediationModule] as const;

export type WorkspaceAccess =
  | { status: "ready"; panel: VehicleManagementDashboard }
  | { status: "demo" | "unconfigured" | "anonymous" | "expired" | "denied" | "unavailable" };

export const readWorkspace = cache(async (): Promise<WorkspaceAccess> => {
  const settings = webAuthSettings();
  if (!settings) return { status: process.env.R360_CAPTURE_REVIEW === "true" ? "demo" : "unconfigured" };
  const token = await sessionAccessToken(settings);
  if (!token) return { status: "anonymous" };

  try {
    const url = new URL(`/api/v1/cuentas/${settings.tenantId}/gestoria/capturas/panel`,
      process.env.API_BASE_URL ?? "http://127.0.0.1:3001");
    const response = await fetch(url, {
      cache: "no-store",
      redirect: "error",
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(4_000),
    });
    if (response.status === 401) return { status: "expired" };
    if (response.status === 403) return { status: "denied" };
    if (!response.ok) return { status: "unavailable" };
    return { status: "ready", panel: vehicleManagementDashboardSchema.parse(await response.json()) };
  } catch {
    return { status: "unavailable" };
  }
});

export function canNavigateToGestoria({ status }: WorkspaceAccess) {
  return status === "ready" || status === "demo" || status === "anonymous" || status === "expired";
}
