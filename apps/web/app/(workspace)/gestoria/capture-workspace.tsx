"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { VehicleDocumentReceipt, VehicleManagementCapture } from "@r360/shared";
import { AssignmentHistory } from "./assignment-history";
import { CaptureForm, type StoredCapture } from "./capture-form";
import { CaptureList } from "./capture-list";
import { DocumentChecklist } from "./document-checklist";
import { OperationPanel } from "./operation-panel";

const resource = "/api/gestoria/capturas";
const statusMessages: Record<number, string> = {
  400: "Revisa los datos de la captura.",
  401: "Tu sesión venció. Vuelve a iniciar sesión.",
  403: "Tu cuenta no tiene permiso para esta operación.",
  404: "No se encontró la captura.",
  409: "La captura cambió o la clave ya se usó con otros datos. Vuelve a abrir el expediente antes de seguir.",
};
const secondaryButton = "rounded-lg border border-teal-800 px-4 py-2 font-semibold text-teal-900 disabled:opacity-60";
const detailTabs = [
  { key: "datos", label: "Datos del expediente" },
  { key: "documentos", label: "Documentos" },
  { key: "seguimiento", label: "Seguimiento" },
  { key: "historial", label: "Asignación e historial" },
] as const;

async function captureRequest(path: string, init?: RequestInit): Promise<StoredCapture> {
  const response = await fetch(path, { ...init, cache: "no-store" });
  if (!response.ok) throw new Error(statusMessages[response.status] ?? "El servicio no está disponible. Intenta de nuevo.");
  return response.json();
}

export function CaptureWorkspace({ canRead, canCreate, includePool, initialView, initialTray, initialReference }: {
  canRead: boolean;
  canCreate: boolean;
  includePool: boolean;
  initialView: "lista" | "nueva";
  initialTray?: string;
  initialReference?: string;
}) {
  const [view, setView] = useState<"lista" | "nueva" | "detalle" | "revision">(initialView);
  const [detail, setDetail] = useState<(typeof detailTabs)[number]["key"]>("datos");
  const [record, setRecord] = useState<StoredCapture>();
  const [reviewId, setReviewId] = useState<string>();
  const [openFiles, setOpenFiles] = useState(false);
  const [message, setMessage] = useState<string>();
  const [failure, setFailure] = useState<string>();
  const [isLoading, setLoading] = useState(false);
  const [isSaving, setSaving] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [listVersion, setListVersion] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const busy = isLoading || isSaving;

  useEffect(() => {
    heading.current?.focus();
  }, [view]);

  function changeView(target: "lista" | "nueva") {
    setMessage(undefined);
    setFailure(undefined);
    setView(target);
    setRecord(undefined);
    setReviewId(undefined);
  }

  async function openCapture(id: string, claimRevision?: number) {
    const claim = claimRevision !== undefined;
    if (busy) return;
    setLoading(true);
    setMessage(undefined);
    setFailure(undefined);
    try {
      const path = `${resource}/${id}`;
      setRecord(await captureRequest(path + (claim ? "/tomar" : ""), claim ? {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ revision: claimRevision }),
      } : undefined));
      setDetail("datos");
      setOpenFiles(false);
      setView("detalle");
      if (claim) setMessage("El expediente quedó a tu cargo.");
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "No se pudo consultar.");
    } finally {
      if (claim) setListVersion((version) => version + 1);
      setLoading(false);
    }
  }

  async function save(capture: VehicleManagementCapture, requestId: string, current?: StoredCapture) {
    setSaving(true);
    setMessage(undefined);
    try {
      const result = await captureRequest(current ? `${resource}/${current.caseId}` : resource, {
        method: current ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", ...(current ? {} : { "Idempotency-Key": requestId }) },
        body: JSON.stringify(current ? { revision: current.revision, capture } : capture),
      });
      setListVersion((version) => version + 1);
      if (current) {
        setRecord(result);
        return "Corrección guardada.";
      }
      setMessage(`Solicitud guardada en la bandeja común. Folio ${result.folio ?? result.caseId}.`);
      setFormKey((key) => key + 1);
      if (canRead) setView("lista");
      return "Solicitud guardada.";
    } finally {
      setSaving(false);
    }
  }

  async function saveDocuments(current: StoredCapture, documents: VehicleDocumentReceipt[]) {
    setSaving(true);
    setMessage(undefined);
    try {
      const result = await captureRequest(`${resource}/${current.caseId}/documentos`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision: current.revision, documents }),
      });
      setRecord(result);
      setMessage("Documentos guardados.");
      setListVersion((version) => version + 1);
    } finally {
      setSaving(false);
    }
  }

  async function release(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!record || busy) return;
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    setMessage(undefined);
    setFailure(undefined);
    if (!reason) {
      setFailure("Escribe el motivo de devolución.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(`${resource}/${record.caseId}/devolver`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision: record.revision, reason }),
        cache: "no-store",
      });
      if (!response.ok) throw new Error(statusMessages[response.status] ?? "No se pudo devolver el expediente.");
      changeView("lista");
      setMessage("Expediente devuelto a la bandeja común.");
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "No se pudo devolver el expediente.");
    } finally {
      setListVersion((version) => version + 1);
      setSaving(false);
    }
  }

  return (
    <>
      <nav aria-label="Gestoría vehicular" className="mt-5 flex flex-wrap gap-2">
        {canRead && <button type="button" disabled={busy} className={secondaryButton} aria-current={view === "lista" ? "page" : undefined}
          onClick={() => changeView("lista")}>Bandeja</button>}
        {canCreate && <button type="button" disabled={busy} aria-current={view === "nueva" ? "page" : undefined}
          className="rounded-lg bg-teal-800 px-4 py-2 font-semibold text-white disabled:opacity-60"
          onClick={() => changeView("nueva")}>Nueva solicitud</button>}
      </nav>
      {message && <p role="status" className="mt-3 rounded-lg bg-teal-50 px-4 py-3 text-sm text-teal-900">{message}</p>}
      {failure && <p role="alert" className="mt-3 text-sm text-red-800">{failure}</p>}
      {isLoading && <p role="status" className="mt-3 text-sm">Abriendo expediente…</p>}
      {canRead && <div hidden={view !== "lista"}>
        <CaptureList key={formKey} resource={resource} version={listVersion} disabled={busy} includePool={includePool}
          initialTray={formKey === 0 ? initialTray : undefined} initialReference={formKey === 0 ? initialReference : undefined}
          onOpen={openCapture} onReview={(id) => {
          setReviewId(id);
          setMessage(undefined);
          setFailure(undefined);
          setView("revision");
        }} />
      </div>}
      {canCreate && <section hidden={view !== "nueva"}>
        <h2 ref={view === "nueva" ? heading : undefined} tabIndex={-1} className="mt-5 text-xl font-semibold">Alta de solicitud</h2>
        <CaptureForm key={formKey} compact disabled={busy || view !== "nueva"} onSave={save} />
      </section>}
      {view === "revision" && reviewId && (
        <OperationPanel key={reviewId} path={`${resource}/${reviewId}`} reviewOnly onBusy={setSaving} onReviewed={() => {
          changeView("lista");
          setListVersion((version) => version + 1);
          setMessage("Revisión guardada.");
        }} />
      )}
      {record && view === "detalle" && (
        <section>
          <h2 ref={heading} tabIndex={-1} className="mt-5 break-all text-xl font-semibold">{record.folio ?? record.caseId}</h2>
          <p className="mt-1 text-sm text-slate-700">{record.clientName} · {record.entity}</p>
          {record.closedAt && <p className="mt-1 text-sm font-semibold text-teal-900">Expediente concluido</p>}
          <div role="group" aria-label="Secciones del expediente" className="mt-4 flex flex-wrap gap-2">
            {detailTabs.map(({ key, label }) => (
              <button key={key} type="button" disabled={busy} aria-pressed={detail === key}
                className={`${secondaryButton} ${detail === key ? "bg-teal-50" : ""}`}
                onClick={() => {
                  setMessage(undefined);
                  setFailure(undefined);
                  setOpenFiles(false);
                  setDetail(key);
                }}>{label}</button>
            ))}
          </div>
          <div hidden={detail !== "datos"}>
            <CaptureForm key={record.caseId} initial={record} disabled={busy || Boolean(record.closedAt)}
              lockedProcedures={Boolean(record.procedureStages?.length)}
              onSave={(capture, id) => save(capture, id, record)} />
          </div>
          <div hidden={detail !== "documentos"}>
            <DocumentChecklist key={record.caseId} initial={record.documents ?? []} updatedAt={record.documentsUpdatedAt} disabled={busy || Boolean(record.closedAt)}
              onSave={(documents) => saveDocuments(record, documents)} />
            <button type="button" className="mt-3 font-semibold text-teal-900 underline" disabled={busy} onClick={() => {
              setOpenFiles(true);
              setDetail("seguimiento");
            }}>Ver archivos del expediente</button>
          </div>
          {detail === "seguimiento" && (
            <OperationPanel key={record.caseId} path={`${resource}/${record.caseId}`} openFiles={openFiles} onBusy={setSaving} onChanged={(previousRevision, operation) => {
              setRecord((current) => {
                if (current?.caseId !== record.caseId || current.revision > operation.revision) return current;
                const stages = operation.procedures.map(({ stage }) => stage);
                return {
                  ...current,
                  revision: current.revision === previousRevision ? operation.revision : current.revision,
                  closedAt: operation.closedAt,
                  procedureStages: stages.some((stage) => stage !== "Recibido") ? stages : current.procedureStages,
                };
              });
              setListVersion((version) => version + 1);
            }} />
          )}
          {detail === "historial" && (
            <>
              <AssignmentHistory resource={resource} caseId={record.caseId} />
              {!record.closedAt && <form method="dialog" onSubmit={release} className="mt-4 flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 bg-white p-4">
                <label className="min-w-56 flex-1">Motivo de devolución
                  <input name="reason" required maxLength={500} className="mt-1 w-full rounded-lg border border-slate-400 px-3 py-2" />
                </label>
                <button type="submit" disabled={busy} className={secondaryButton}>Devolver a la bandeja común</button>
              </form>}
            </>
          )}
        </section>
      )}
    </>
  );
}
