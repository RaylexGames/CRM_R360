"use client";

import { useEffect, useState } from "react";
import {
  vehicleManagementAssignmentHistorySchema,
  type VehicleManagementAssignmentHistory,
} from "@r360/shared";

const dateFormat = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" });

export function AssignmentHistory({ resource, caseId }: { resource: string; caseId: string }) {
  const [requested, setRequested] = useState(false);
  const [events, setEvents] = useState<VehicleManagementAssignmentHistory>();
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!requested) return;
    const abort = new AbortController();
    async function load() {
      try {
        const response = await fetch(`${resource}/${caseId}/historial`, { cache: "no-store", signal: abort.signal });
        if (!response.ok) throw new Error("No se pudo consultar el historial.");
        const data = vehicleManagementAssignmentHistorySchema.parse(await response.json());
        if (!abort.signal.aborted) setEvents(data);
      } catch {
        if (!abort.signal.aborted) setError(true);
      }
    }
    void load();
    return () => abort.abort();
  }, [requested, resource, caseId]);

  return (
    <details className="mt-6 rounded-xl border border-slate-200 bg-white p-4"
      onToggle={(event) => { if (event.currentTarget.open) setRequested(true); }}>
      <summary className="cursor-pointer text-lg font-semibold">Historial de asignación</summary>
      {requested && !events && !error && <p role="status" className="mt-2">Cargando historial…</p>}
      {error && <p role="alert" className="mt-2 text-red-800">No se pudo consultar el historial de asignación.</p>}
      {events && (
        <>
          {events.length === 20 && <p className="mt-2 text-sm text-slate-700">20 movimientos más recientes.</p>}
          <ol className="mt-2 divide-y divide-slate-200">
            {events.map((event, index) => (
              <li key={index} className="py-3">
                <p className="font-semibold">{event.action === "CLAIMED" ? "Expediente tomado" : "Expediente liberado"}</p>
                <p className="text-sm text-slate-700">
                  <time dateTime={event.date}>{dateFormat.format(new Date(event.date))}</time>
                  {" · "}{event.ownAction ? "Tú" : "Otro gestor"}
                </p>
                {event.reason && <p className="mt-1 break-words text-sm text-slate-700">{event.reason}</p>}
              </li>
            ))}
          </ol>
        </>
      )}
    </details>
  );
}
