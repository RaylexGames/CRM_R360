"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { maxVehicleFileBytes } from "@r360/shared";

type EvidenceFile = { id: string; name: string; size: number };

export function CaseEvidence({ service, caseId, revision, files, canUpload, disabled, onUpload, card, field }: {
  service: "asistencia" | "mediacion"; caseId: string; revision: number; files: EvidenceFile[];
  canUpload: boolean; disabled?: boolean; onUpload?: () => Promise<void>; card: string; field: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const path = `/api/expedientes/${service}/${caseId}/archivos`;

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("file");
    if (!(file instanceof File) || file.size === 0 || file.size > maxVehicleFileBytes) {
      setError("Selecciona un PDF, JPG o PNG de hasta 5 MB.");
      return;
    }
    setBusy(true);
    setError("");
    setSaved(false);
    data.set("revision", String(revision));
    try {
      const response = await fetch(path, { method: "POST", body: data });
      if (!response.ok) {
        const issue = await response.json().catch(() => null);
        setError(typeof issue?.message === "string" ? issue.message : response.status === 401 ?
          "Tu sesión venció. Vuelve a iniciar sesión." : "No se pudo adjuntar el archivo.");
        return;
      }
      await response.body?.cancel();
      form.reset();
      setSaved(true);
      if (onUpload) await onUpload();
      else router.refresh();
    } catch {
      setError("Actualiza el expediente para confirmar si se guardó el archivo.");
    } finally {
      setBusy(false);
    }
  }

  return <section className={card} aria-label="Constancias">
    <h3 className="text-lg font-semibold">Constancias</h3>
    {files.length ? <ul className="mt-2 space-y-2 text-sm">
      {files.map((file) => <li key={file.id} className="break-all">
        <a className="workspace-text-link" href={`${path}/${file.id}`}>{file.name}</a>
        <span className="ml-2 text-slate-700">{Math.ceil(file.size / 1024)} KB</span>
      </li>)}
    </ul> : <p className="mt-2 text-sm text-slate-700">Todavía no hay archivos adjuntos.</p>}
    {canUpload && <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(event) => void upload(event)}>
      <label className="flex-1 text-sm font-medium">Adjuntar constancia (PDF, JPG o PNG, hasta 5 MB)
        <input name="file" type="file" accept=".pdf,.jpg,.jpeg,.png" required disabled={busy || disabled} className={field} />
      </label>
      <button type="submit" className="workspace-button workspace-button-secondary" disabled={busy || disabled}>{busy ? "Subiendo…" : "Adjuntar"}</button>
    </form>}
    {saved && <p role="status" className="mt-2 text-sm text-teal-900">Constancia guardada.</p>}
    {error && <p role="alert" className="mt-2 text-sm text-red-800">{error}</p>}
  </section>;
}
