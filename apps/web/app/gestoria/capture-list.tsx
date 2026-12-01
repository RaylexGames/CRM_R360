"use client";

import { useEffect, useState } from "react";
import { vehicleManagementCapturePageSchema, type VehicleManagementCapturePage } from "@r360/shared";

const dateFormat = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium" });

type ListResult = {
  cursor: string | null;
  version: number;
} & ({ page: VehicleManagementCapturePage } | { error: string });

export function CaptureList({ resource, version, disabled, onOpen }: {
  resource: string;
  version: number;
  disabled: boolean;
  onOpen: (id: string, claimRevision?: number) => Promise<void>;
}) {
  const [cursor, setCursor] = useState<string | null>(null);
  const [result, setResult] = useState<ListResult>();
  const current = result?.cursor === cursor && result.version === version ? result : undefined;

  useEffect(() => {
    const abort = new AbortController();
    const path = cursor ? `${resource}?after=${encodeURIComponent(cursor)}` : resource;
    async function load() {
      try {
        const response = await fetch(path, { cache: "no-store", signal: abort.signal });
        if (response.status === 401) throw new Error("Tu sesión venció. Vuelve a iniciar sesión.");
        if (response.status === 403) throw new Error("Tu cuenta no tiene permiso para consultar expedientes.");
        if (!response.ok) throw new Error("No se pudieron cargar los expedientes.");
        const page = vehicleManagementCapturePageSchema.parse(await response.json());
        if (!abort.signal.aborted) setResult({ cursor, version, page });
      } catch (error) {
        if (!abort.signal.aborted) setResult({
          cursor,
          version,
          error: error instanceof Error && !(error instanceof TypeError) && error.name !== "ZodError"
            ? error.message : "No se pudieron cargar los expedientes.",
        });
      }
    }
    void load();
    return () => abort.abort();
  }, [cursor, resource, version]);

  const page = current && "page" in current ? current.page : undefined;
  return (
    <section className="mt-6 rounded-xl border border-slate-200 bg-white p-4" aria-labelledby="capture-list-title">
      <h2 id="capture-list-title" className="text-xl font-semibold">Expedientes de Gestoría</h2>
      {!current && <p role="status" className="mt-2">Cargando expedientes…</p>}
      {current && "error" in current && <p role="alert" className="mt-2 text-red-800">{current.error}</p>}
      {page?.items.length === 0 && <p className="mt-2">No hay expedientes en esta página.</p>}
      {page && page.items.length > 0 && (
        <ul className="mt-2 divide-y divide-slate-200">
          {page.items.map((item) => (
            <li key={item.caseId} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="break-words font-semibold">{item.clientName ?? "Disponible en la bandeja común"}</p>
                <p className="text-sm text-slate-700">
                  {item.entity} · <time dateTime={item.createdAt}>{dateFormat.format(new Date(item.createdAt))}</time>
                </p>
                <p className="text-sm text-slate-700">{item.procedures.join(", ")}</p>
              </div>
              <button type="button" disabled={disabled} onClick={() => void onOpen(item.caseId, item.clientName === null ? item.revision : undefined)}
                aria-label={item.clientName === null ? `Tomar expediente ${item.caseId}` : `Abrir expediente de ${item.clientName}, ${item.caseId}`}
                className="rounded-lg border border-teal-800 px-3 py-2 font-semibold text-teal-900 disabled:opacity-60">
                {item.clientName === null ? "Tomar expediente" : "Abrir expediente"}
              </button>
            </li>
          ))}
        </ul>
      )}
      {(cursor || page?.nextCursor) && (
        <nav aria-label="Páginas de expedientes" className="mt-3 flex gap-4 text-sm font-semibold text-teal-900">
          {cursor && <button type="button" className="underline" onClick={() => setCursor(null)}>Primera página</button>}
          {page?.nextCursor && <button type="button" className="underline" onClick={() => setCursor(page.nextCursor)}>Siguiente página</button>}
        </nav>
      )}
    </section>
  );
}
