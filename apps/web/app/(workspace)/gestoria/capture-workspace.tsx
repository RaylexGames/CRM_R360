"use client";

import { useEffect, useRef, useState } from "react";
import type { ProcedureStage, VehicleDocumentReceipt, VehicleManagementCapture, VehicleOperation } from "@r360/shared";
import { AssignmentHistory } from "./assignment-history";
import { CaptureForm, type StoredCapture } from "./capture-form";
import { CaptureList } from "./capture-list";
import { DocumentChecklist } from "./document-checklist";
import { OperationPanel } from "./operation-panel";
import { ReleaseCapture } from "./release-capture";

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
] as const;
type DetailTab = (typeof detailTabs)[number]["key"];
const nextStep = {
  Recibido: { label: "Verificar documentos", tab: "documentos" },
  "Documentación Incompleta": { label: "Completar documentos", tab: "documentos" },
  "Documentación completa": { label: "Iniciar trámite", tab: "seguimiento" },
  "En proceso": { label: "Preparar resultado", tab: "seguimiento" },
  "En revisión": { label: "En espera de revisión", tab: null },
  Listo: { label: "Registrar entrega", tab: "seguimiento" },
  Entregado: { label: null, tab: null },
  Cancelado: { label: null, tab: null },
} as const satisfies Record<ProcedureStage, { label: string | null; tab: DetailTab | null }>;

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
  const [detail, setDetail] = useState<DetailTab>("datos");
  const [record, setRecord] = useState<StoredCapture>();
  const [savedCapture, setSavedCapture] = useState<Pick<StoredCapture, "caseId" | "revision">>();
  const [reviewId, setReviewId] = useState<string>();
  const [message, setMessage] = useState<string>();
  const [failure, setFailure] = useState<string>();
  const [isLoading, setLoading] = useState(false);
  const [isSaving, setSaving] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [listVersion, setListVersion] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const busy = isLoading || isSaving;
  const missingDocuments = record?.documents?.filter(({ status }) => status === "sin_entregar").length ?? 0;

  useEffect(() => {
    heading.current?.focus();
  }, [view]);

  function changeView(target: "lista" | "nueva") {
    setMessage(undefined);
    setFailure(undefined);
    setView(target);
    setRecord(undefined);
    setReviewId(undefined);
    setSavedCapture(undefined);
  }

  function openSection(tab: DetailTab) {
    setMessage(undefined);
    setFailure(undefined);
    setDetail(tab);
  }

  async function openCapture(id: string, claimRevision?: number) {
    const claim = claimRevision !== undefined;
    if (busy) return;
    setLoading(true);
    setMessage(undefined);
    setFailure(undefined);
    setSavedCapture(undefined);
    try {
      const path = `${resource}/${id}`;
      setRecord(await captureRequest(path + (claim ? "/tomar" : ""), claim ? {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ revision: claimRevision }),
      } : undefined));
      setDetail("datos");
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
      setSavedCapture(result);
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

  function updateOperation(caseId: string, previousRevision: number, operation: VehicleOperation) {
    setRecord((current) => {
      if (current?.caseId !== caseId || current.revision > operation.revision) return current;
      const stages = operation.procedures.map(({ stage }) => stage);
      return {
        ...current,
        revision: current.revision === previousRevision ? operation.revision : current.revision,
        closedAt: operation.closedAt,
        procedureStages: stages.some((stage) => stage !== "Recibido") ? stages : current.procedureStages,
      };
    });
    setListVersion((version) => version + 1);
  }

  async function release(reason: string) {
    if (!record || busy) return;
    setSaving(true);
    try {
      const response = await fetch(`${resource}/${record.caseId}/devolver`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision: record.revision, reason }),
        cache: "no-store",
      });
      if (!response.ok) throw new Error(response.status === 409 ? "El expediente cambió. Vuelve a abrirlo antes de liberarlo."
        : statusMessages[response.status] ?? "No se pudo liberar el expediente. Intenta de nuevo.");
      changeView("lista");
      setMessage("Expediente liberado. Está disponible en la bandeja común.");
      setListVersion((version) => version + 1);
    } finally {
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
      {message && savedCapture && includePool && canRead && (
        <button type="button" disabled={busy} className={`${secondaryButton} mt-2`}
          onClick={() => void openCapture(savedCapture.caseId, savedCapture.revision)}>Tomar la solicitud guardada</button>
      )}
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
        <OperationPanel key={reviewId} path={`${resource}/${reviewId}`} section="revision" onBusy={setSaving} onReviewed={() => {
          changeView("lista");
          setListVersion((version) => version + 1);
          setMessage("Revisión guardada.");
        }} />
      )}
      {record && view === "detalle" && (
        <section className="mt-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 ref={heading} tabIndex={-1} className="break-all text-xl font-semibold">{record.folio ?? record.caseId}</h2>
              <p className="mt-1 text-sm text-slate-700">{record.clientName} · {record.entity}</p>
              <p className="mt-2 text-sm font-semibold text-teal-900">{record.closedAt ? "Expediente concluido" : "Expediente a tu cargo"}</p>
              {missingDocuments > 0 && <p className="text-sm text-slate-700">Documentos marcados sin entregar: {missingDocuments}</p>}
            </div>
            {includePool && !record.closedAt && <ReleaseCapture disabled={busy} onRelease={release} />}
          </div>
          <section aria-label="Avance por trámite" className="mt-4 rounded-xl border border-slate-200 bg-white px-4">
            <h3 className="pt-3 text-base font-semibold">Avance por trámite</h3>
            <ul className="divide-y divide-slate-200">
              {record.procedures.map((procedure, index) => {
                const stage = record.procedureStages?.[index] ?? "Recibido";
                const step = nextStep[stage];
                return (
                  <li key={index} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <p className="font-medium">{procedure}</p>
                      <p className="text-sm text-slate-700">{stage}</p>
                    </div>
                    {!record.closedAt && step.label && (step.tab && includePool ? (
                      <button type="button" disabled={busy} className={`${secondaryButton} text-sm`}
                        onClick={() => openSection(step.tab)}>{step.label}</button>
                    ) : !step.tab && <span className="text-sm font-medium text-slate-700">{step.label}</span>)}
                  </li>
                );
              })}
            </ul>
          </section>
          <div role="group" aria-label="Secciones del expediente" className="mt-4 flex flex-wrap gap-2">
            {detailTabs.map(({ key, label }) => (
              <button key={key} type="button" disabled={busy} aria-pressed={detail === key}
                className={`${secondaryButton} ${detail === key ? "bg-teal-50" : ""}`}
                onClick={() => openSection(key)}>{label}</button>
            ))}
          </div>
          <div hidden={detail !== "datos"}>
            <CaptureForm key={record.caseId} initial={record} disabled={busy || !includePool || Boolean(record.closedAt)}
              lockedProcedures={Boolean(record.procedureStages?.length)}
              onSave={(capture, id) => save(capture, id, record)} />
          </div>
          <div hidden={detail !== "documentos"} className="mt-5 space-y-4">
            <DocumentChecklist key={record.caseId} initial={record.documents ?? []} updatedAt={record.documentsUpdatedAt}
              disabled={busy || !includePool || Boolean(record.closedAt)} onSave={(documents) => saveDocuments(record, documents)} />
            {detail === "documentos" && (
              <OperationPanel path={`${resource}/${record.caseId}`} section="archivos" captureRevision={record.revision} disabled={busy}
                onBusy={setSaving} onChanged={(previousRevision, operation) => updateOperation(record.caseId, previousRevision, operation)} />
            )}
            {!record.closedAt && includePool && (
              <button type="button" disabled={busy} className={secondaryButton} onClick={() => openSection("seguimiento")}>
                Actualizar estado del trámite
              </button>
            )}
          </div>
          {detail === "seguimiento" && (
            <>
              <OperationPanel key={`seguimiento:${record.caseId}`} path={`${resource}/${record.caseId}`}
                section="seguimiento" captureRevision={record.revision} disabled={busy}
                onBusy={setSaving} onChanged={(previousRevision, operation) => updateOperation(record.caseId, previousRevision, operation)} />
              <AssignmentHistory key={record.caseId} resource={resource} caseId={record.caseId} />
            </>
          )}
        </section>
      )}
    </>
  );
}
