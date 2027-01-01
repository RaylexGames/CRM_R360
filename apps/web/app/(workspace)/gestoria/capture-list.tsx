"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  vehicleManagementCapturePageSchema, vehicleManagementOpeningDateSchema, vehicleManagementSearchTextSchema,
  type VehicleManagementCapturePage, type VehicleManagementSearchSection,
} from "@r360/shared";

const dateFormat = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: "America/Mexico_City" });
const trays = [
  { value: "", label: "Todos" },
  { value: "mis", label: "Mis expedientes" },
  { value: "comun", label: "Disponibles" },
  { value: "revision", label: "Por revisar" },
];

const searchGroups = [
  { value: "todos", label: "Todos los campos", fields: "Folio, cliente, VIN, placa, entidad o trámite" },
  { value: "cliente", label: "Datos del cliente", fields: "Nombre, reportante, teléfono o correo" },
  { value: "vehiculo", label: "Datos del vehículo", fields: "VIN o serie, placa, marca, modelo o propietario" },
  { value: "tramite", label: "Datos del trámite", fields: "Folio, identificador, entidad, municipio o trámite" },
] as const;

type ListResult = {
  query: string;
  version: number;
} & ({ page: VehicleManagementCapturePage } | { error: string });

export function CaptureList({ resource, version, disabled, includePool, initialTray = "", initialReference = "", onOpen, onReview }: {
  resource: string;
  version: number;
  disabled: boolean;
  includePool: boolean;
  initialTray?: string;
  initialReference?: string;
  onOpen: (id: string, claimRevision?: number) => Promise<void>;
  onReview: (id: string) => void;
}) {
  const [cursor, setCursor] = useState<string | null>(null);
  const [tray, setTray] = useState(initialTray);
  const [reference, setReference] = useState(initialReference);
  const [draft, setDraft] = useState(initialReference);
  const [openingDate, setOpeningDate] = useState("");
  const [draftDate, setDraftDate] = useState("");
  const [section, setSection] = useState<VehicleManagementSearchSection>("todos");
  const [inputError, setInputError] = useState<string>();
  const [result, setResult] = useState<ListResult>();
  const params = new URLSearchParams();
  if (cursor) params.set("after", cursor);
  if (tray) params.set("bandeja", tray);
  if (openingDate) params.set("fecha", openingDate);
  if (reference) {
    params.set("buscar", reference);
    params.set("grupo", section);
  }
  const query = params.toString();
  const current = result?.query === query && result.version === version ? result : undefined;

  useEffect(() => {
    const abort = new AbortController();
    const path = query ? `${resource}?${query}` : resource;
    async function load() {
      try {
        const response = await fetch(path, { cache: "no-store", signal: abort.signal });
        if (response.status === 401) throw new Error("Tu sesión venció. Vuelve a iniciar sesión.");
        if (response.status === 403) throw new Error("Tu cuenta no tiene permiso para consultar expedientes.");
        if (!response.ok) throw new Error("No se pudieron cargar los expedientes.");
        const page = vehicleManagementCapturePageSchema.parse(await response.json());
        if (!abort.signal.aborted) setResult({ query, version, page });
      } catch (error) {
        if (!abort.signal.aborted) setResult({
          query,
          version,
          error: error instanceof Error && !(error instanceof TypeError) && error.name !== "ZodError"
            ? error.message : "No se pudieron cargar los expedientes.",
        });
      }
    }
    void load();
    return () => abort.abort();
  }, [query, resource, version]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = draft.trim();
    const parsed = vehicleManagementSearchTextSchema.safeParse(value);
    if (value && !parsed.success) {
      setInputError("Escribe entre 2 y 120 caracteres para buscar.");
      return;
    }
    if (draftDate && !vehicleManagementOpeningDateSchema.safeParse(draftDate).success) {
      setInputError("Indica una fecha de apertura válida.");
      return;
    }
    setInputError(undefined);
    setReference(parsed.success ? parsed.data : "");
    setOpeningDate(draftDate);
    setCursor(null);
  }

  const page = current && "page" in current ? current.page : undefined;
  return (
    <section className="mt-6 rounded-xl border border-slate-200 bg-white p-4" aria-labelledby="capture-list-title">
      <h2 id="capture-list-title" className="text-xl font-semibold">Expedientes de Gestoría</h2>
      <div role="group" aria-label="Campos de búsqueda" className="mt-4 flex flex-wrap gap-2">
        {searchGroups.map((group) => (
          <button key={group.value} type="button" disabled={disabled} aria-pressed={section === group.value}
            className={`rounded-lg border border-teal-800 px-3 py-2 text-sm font-semibold text-teal-900 ${section === group.value ? "bg-teal-50" : ""}`}
            onClick={() => {
              setSection(group.value);
              setCursor(null);
            }}>{group.label}</button>
        ))}
      </div>
      <form method="dialog" onSubmit={search} className="mt-4 flex flex-wrap items-end gap-2">
        <label className="min-w-52 flex-1">{searchGroups.find((group) => group.value === section)?.fields}
          <input type="search" value={draft} autoComplete="off" maxLength={120} onChange={(event) => {
            setDraft(event.target.value);
            setInputError(undefined);
          }} aria-invalid={Boolean(inputError)} className="mt-1 w-full rounded-lg border border-slate-400 px-3 py-2" />
        </label>
        <label>Fecha de apertura
          <input type="date" value={draftDate} onChange={(event) => {
            setDraftDate(event.target.value);
            setInputError(undefined);
          }} className="mt-1 block w-full rounded-lg border border-slate-400 px-3 py-2" />
        </label>
        <button disabled={disabled} className="rounded-lg border border-teal-800 px-4 py-2 font-semibold text-teal-900" type="submit">Buscar</button>
        {(reference || openingDate) && <button disabled={disabled} className="px-2 py-2 font-semibold text-teal-900 underline" type="button" onClick={() => {
          setDraft("");
          setReference("");
          setDraftDate("");
          setOpeningDate("");
          setInputError(undefined);
          setCursor(null);
        }}>Limpiar búsqueda</button>}
      </form>
      {inputError && <p role="alert" className="mt-2 text-sm text-red-800">{inputError}</p>}
      <div role="group" aria-label="Bandeja de expedientes" className="mt-4 flex flex-wrap gap-2">
        {trays.filter(({ value }) =>
          (value !== "comun" || includePool) && (value !== "revision" || (result && "page" in result && result.page.canReview))
        ).map(({ value, label }) => (
          <button key={value} type="button" aria-pressed={tray === value} disabled={disabled}
            className={`rounded-full border border-teal-800 px-3 py-1.5 text-sm font-semibold ${tray === value ? "bg-teal-800 text-white" : "text-teal-900"}`}
            onClick={() => {
              setTray(value);
              setCursor(null);
            }}>{label}</button>
        ))}
      </div>
      {!current && <p role="status" className="mt-3">Cargando expedientes…</p>}
      {current && "error" in current && <p role="alert" className="mt-2 text-red-800">{current.error}</p>}
      {page?.items.length === 0 && <p className="mt-3">{reference || openingDate ? "No hay coincidencias en la bandeja seleccionada." : "No hay expedientes en esta bandeja."}</p>}
      {page && page.items.length > 0 && (
        <ul className="mt-2 divide-y divide-slate-200">
          {page.items.map((item) => (
            <li key={item.caseId} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="break-all text-xs font-semibold tracking-wide text-teal-900">{item.folio ?? item.caseId}</p>
                <p className="break-words font-semibold">{item.review ? "Pendiente de revisión" : item.clientName ?? "Disponible en la bandeja común"}</p>
                <p className="text-sm text-slate-700">
                  {item.entity}{item.municipality && <> · {item.municipality}</>} · <time dateTime={item.createdAt}>{dateFormat.format(new Date(item.createdAt))}</time>
                </p>
                <p className="text-sm text-slate-700">{item.procedures.join(", ")}</p>
                {item.vehicle && <p className="break-words text-sm text-slate-700">
                  VIN o serie {item.vehicle.vin}{item.vehicle.plate && <> · Placa {item.vehicle.plate}</>} · {item.vehicle.vinCount} {item.vehicle.vinCount === 1 ? "expediente a tu cargo" : "expedientes a tu cargo"} con esta serie
                </p>}
              </div>
              <button type="button" disabled={disabled} onClick={() => {
                if (item.review) onReview(item.caseId);
                else void onOpen(item.caseId, item.clientName === null ? item.revision : undefined);
              }}
                aria-label={item.review ? `Revisar expediente ${item.folio ?? item.caseId}` : item.clientName === null
                  ? `Tomar expediente ${item.folio ?? item.caseId}` : `Abrir expediente de ${item.clientName}, ${item.folio ?? item.caseId}`}
                className="rounded-lg border border-teal-800 px-3 py-2 font-semibold text-teal-900 disabled:opacity-60">
                {item.review ? "Revisar expediente" : item.clientName === null ? "Tomar expediente" : "Abrir expediente"}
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
