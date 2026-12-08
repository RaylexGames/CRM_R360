import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { vehicleManagementReferenceSchema, vehicleManagementSearchTextSchema, vehicleManagementTraySchema } from "@r360/shared";
import { readWorkspace } from "../../../lib/workspace";
import { CaptureForm } from "./capture-form";
import { CaptureWorkspace } from "./capture-workspace";

export const metadata: Metadata = { title: "Gestoría Vehicular | CRM Legal R360" };

export default async function VehicleManagementPage({ searchParams }: {
  searchParams: Promise<{ auth?: string; folio?: string; vista?: string; buscar?: string }>;
}) {
  const [access, { auth, folio, vista, buscar }] = await Promise.all([readWorkspace(), searchParams]);
  if (access.status === "unconfigured") notFound();

  const reference = folio
    ? vehicleManagementReferenceSchema.safeParse(folio)
    : vehicleManagementSearchTextSchema.safeParse(buscar);
  const tray = vehicleManagementTraySchema.safeParse(vista).data;
  const panel = access.status === "ready" ? access.panel : undefined;
  const requestedTray = tray === "comun" && panel?.counts.available === null ||
    tray === "revision" && panel?.counts.review === null ? undefined : tray;
  const newRequest = Boolean(panel?.canCreate && (vista === "nueva" || !panel.canRead));

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Captura de Gestoría Vehicular</h1>
      {access.status === "anonymous" || access.status === "expired" ? (
        <section className="mt-5 rounded-xl border border-slate-200 bg-white p-5">
          <p>Inicia sesión para gestionar expedientes de tu cuenta.</p>
          {access.status === "expired" && <p className="mt-2 text-sm text-slate-700">Tu sesión venció.</p>}
          {auth === "error" && <p role="alert" className="mt-2 text-red-800">No se pudo iniciar sesión. Intenta de nuevo.</p>}
          <a className="workspace-button mt-4" href="/auth/login?destino=gestoria">Iniciar sesión en Gestoría</a>
        </section>
      ) : access.status === "demo" ? (
        <>
          <p className="mt-2 text-slate-700">Valida la captura de una persona física con datos ficticios. Este formulario no envía ni guarda los datos.</p>
          <CaptureForm />
        </>
      ) : panel ? (
        <>
          {(folio || buscar) && !reference.success && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-900">
            Revisa la referencia de búsqueda.
          </p>}
          <CaptureWorkspace key={`${vista ?? ""}:${reference.data ?? ""}`} canRead={panel.canRead} canCreate={panel.canCreate}
            includePool={panel.counts.available !== null} initialView={newRequest ? "nueva" : "lista"}
            initialTray={requestedTray} initialReference={reference.data} />
        </>
      ) : (
        <p role="alert" className="mt-5 rounded-xl border border-slate-200 bg-white p-5">
          {access.status === "denied" ? "Tu cuenta no tiene acceso a Gestoría Vehicular." : "No se pudo comprobar el acceso al módulo. Intenta de nuevo."}
        </p>
      )}
    </div>
  );
}
