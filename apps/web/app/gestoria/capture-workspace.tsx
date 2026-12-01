"use client";

import { useState, type FormEvent } from "react";
import type { VehicleManagementCapture } from "@r360/shared";
import { z } from "zod";
import { CaptureForm, type StoredCapture } from "./capture-form";
import { AssignmentHistory } from "./assignment-history";
import { CaptureList } from "./capture-list";

const resource = "/api/gestoria/capturas";
const statusMessages: Record<number, string> = {
  400: "Revisa los datos de la captura.",
  401: "Tu sesión venció. Vuelve a iniciar sesión.",
  403: "Tu cuenta no tiene permiso para esta operación.",
  404: "No se encontró la captura.",
  409: "La captura cambió o la clave ya se usó con otros datos. Consulta el expediente antes de seguir.",
};

async function captureRequest(path: string, init?: RequestInit): Promise<StoredCapture> {
  const response = await fetch(path, { ...init, cache: "no-store" });
  if (!response.ok) throw new Error(statusMessages[response.status] ?? "El servicio no está disponible. Intenta de nuevo.");
  return response.json();
}

export function CaptureWorkspace() {
  const [record, setRecord] = useState<StoredCapture>();
  const [created, setCreated] = useState<string>();
  const [message, setMessage] = useState<string>();
  const [isLoading, setLoading] = useState(false);
  const [isSaving, setSaving] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [listVersion, setListVersion] = useState(0);

  async function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving || isLoading) return;
    const id = z.uuid().safeParse(new FormData(event.currentTarget).get("caseId"));
    if (id.success) await openCapture(id.data);
    else setMessage("Escribe un identificador de expediente válido.");
  }

  async function openCapture(id: string, claimRevision?: number) {
    const claim = claimRevision !== undefined;
    if (isSaving || isLoading) return;
    setLoading(true);
    setMessage(undefined);
    try {
      const path = `${resource}/${id}`;
      setRecord(await captureRequest(path + (claim ? "/tomar" : ""), claim ? {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ revision: claimRevision }),
      } : undefined));
      setCreated(undefined);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo consultar.");
    } finally {
      if (claim) setListVersion((version) => version + 1);
      setLoading(false);
    }
  }

  async function save(capture: VehicleManagementCapture, requestId: string) {
    setSaving(true);
    try {
      const result = await captureRequest(record ? `${resource}/${record.caseId}` : resource, {
        method: record ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", ...(record ? {} : { "Idempotency-Key": requestId }) },
        body: JSON.stringify(record ? { revision: record.revision, capture } : capture),
      });
      setListVersion((version) => version + 1);
      if (record) {
        setRecord(result);
        setMessage("Corrección guardada.");
        return "Corrección guardada.";
      }
      setCreated(result.caseId);
      return "Captura guardada.";
    } finally {
      setSaving(false);
    }
  }

  async function release(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!record || isSaving || isLoading) return;
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    if (!reason) {
      setMessage("Escribe el motivo de devolución.");
      return;
    }
    setSaving(true);
    setMessage(undefined);
    try {
      const response = await fetch(`${resource}/${record.caseId}/devolver`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision: record.revision, reason }),
        cache: "no-store",
      });
      if (!response.ok) throw new Error(statusMessages[response.status] ?? "No se pudo devolver el expediente.");
      setRecord(undefined);
      setFormKey((key) => key + 1);
      setMessage("Expediente devuelto a la bandeja común.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo devolver el expediente.");
    } finally {
      setListVersion((version) => version + 1);
      setSaving(false);
    }
  }

  return (
    <>
      <CaptureList resource={resource} version={listVersion} disabled={isLoading || isSaving} onOpen={openCapture} />
      <form method="dialog" onSubmit={lookup} className="mt-6 flex flex-wrap items-end gap-2">
        <label className="min-w-56 flex-1">Identificador de expediente
          <input name="caseId" className="mt-1 w-full rounded-lg border border-slate-400 bg-white px-3 py-2" required />
        </label>
        <button type="submit" disabled={isLoading || isSaving} className="rounded-lg border border-teal-800 px-4 py-2 font-semibold text-teal-900">Consultar</button>
      </form>
      <p role="status" className="mt-2 text-sm text-slate-700">{message}</p>
      {record && <p className="mt-4 break-all text-sm">Editando expediente {record.caseId} · Revisión {record.revision}</p>}
      {created ? (
        <p role="status" className="mt-5 rounded-xl bg-teal-50 p-4 text-teal-900">
          Captura guardada. Identificador del expediente: <strong className="break-all">{created}</strong>
        </p>
      ) : (
        <CaptureForm key={record ? `${record.caseId}:${record.revision}` : formKey} initial={record} disabled={isLoading || isSaving} onSave={save} />
      )}
      {record && (
        <form method="dialog" onSubmit={release} className="mt-6 flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 p-4">
          <label className="min-w-56 flex-1">Motivo de devolución
            <input name="reason" required maxLength={500}
              className="mt-1 w-full rounded-lg border border-slate-400 bg-white px-3 py-2" />
          </label>
          <button type="submit" disabled={isLoading || isSaving} className="rounded-lg border border-teal-800 px-4 py-2 font-semibold text-teal-900">
            Devolver a la bandeja común
          </button>
        </form>
      )}
      {record && <AssignmentHistory key={record.caseId} resource={resource} caseId={record.caseId} />}
      {(record || created) && (
        <button type="button" disabled={isLoading || isSaving} className="mt-4 font-semibold text-teal-900 underline" onClick={() => {
          setRecord(undefined);
          setCreated(undefined);
          setMessage(undefined);
          setFormKey((key) => key + 1);
        }}>Nueva captura</button>
      )}
    </>
  );
}
