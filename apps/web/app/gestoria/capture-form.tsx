"use client";

import { useRef, useState, type FormEvent } from "react";
import {
  type VehicleManagementCapture,
  vehicleManagementCaptureSchema,
  vehicleManagementEntities,
  vehicleProcedureTypes,
} from "@r360/shared";

const inputStyle = "mt-1 w-full rounded-lg border border-slate-400 bg-white px-3 py-2 focus-visible:outline-2 focus-visible:outline-teal-700";

export interface StoredCapture {
  caseId: string;
  revision: number;
  clientName: string;
  reporterPhone: string;
  vin: string;
  plate: string | null;
  entity: string;
  procedures: string[];
}

interface Props {
  initial?: StoredCapture;
  disabled?: boolean;
  onSave?: (capture: VehicleManagementCapture, requestId: string) => Promise<string>;
}

export function CaptureForm({ initial, disabled, onSave }: Props) {
  const [message, setMessage] = useState<{ valid: boolean; text: string }>();

  const [pending, setPending] = useState(false);
  const saving = useRef(false);
  const requestId = useRef<string | undefined>(undefined);

  async function validate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || saving.current) return;
    const values = new FormData(event.currentTarget);
    const result = vehicleManagementCaptureSchema.safeParse({
      clientName: values.get("clientName"),
      reporterPhone: values.get("reporterPhone"),
      vehicle: { vin: values.get("vin"), plate: values.get("plate") },
      entity: values.get("entity"),
      procedures: values.getAll("procedures"),
    });
    const labels = {
      clientName: "Revisa el nombre del cliente.",
      reporterPhone: "Escribe un teléfono de 10 dígitos.",
      vehicle: "Escribe la serie o VIN.",
      entity: "Selecciona una entidad.",
      procedures: "Selecciona entre uno y seis trámites.",
    };
    if (!result.success) {
      const issues = new Set(result.error.issues.map(({ path }) => labels[path[0] as keyof typeof labels]));
      setMessage({ valid: false, text: [...issues].join(" ") });
      return;
    }
    if (!onSave) {
      setMessage({ valid: true, text: "Captura válida. Los datos no se guardaron." });
      return;
    }

    requestId.current ??= crypto.randomUUID();
    saving.current = true;
    setPending(true);
    setMessage(undefined);
    try {
      const text = await onSave(result.data, requestId.current);
      setMessage({ valid: true, text });
    } catch (error) {
      setMessage({ valid: false, text: error instanceof Error ? error.message : "No se pudo guardar la captura." });
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  return (
    <form method="dialog" className="mt-6 space-y-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8" onSubmit={validate} onChange={() => setMessage(undefined)}>
      <fieldset disabled={disabled || pending} className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-lg font-semibold">Cliente y vehículo</legend>
        <label>Nombre del cliente<input className={inputStyle} name="clientName" defaultValue={initial?.clientName} maxLength={250} required /></label>
        <label>Teléfono de quien reporta<input className={inputStyle} name="reporterPhone" defaultValue={initial?.reporterPhone} type="tel" inputMode="numeric" pattern="[0-9]{10}" required /></label>
        <label>Serie o VIN<input className={inputStyle} name="vin" defaultValue={initial?.vin} required /></label>
        <label>Placa (opcional)<input className={inputStyle} name="plate" defaultValue={initial?.plate ?? ""} /></label>
        <div>
          <label htmlFor="capture-entity">Entidad</label>
          <select className={inputStyle} id="capture-entity" name="entity" defaultValue={initial?.entity ?? ""} required>
            <option value="" disabled>Selecciona una entidad</option>
            {vehicleManagementEntities.map((entity) => <option key={entity}>{entity}</option>)}
          </select>
        </div>
      </fieldset>
      <fieldset disabled={disabled || pending} className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-lg font-semibold">Trámites solicitados</legend>
        <p className="text-sm text-slate-700 sm:col-span-2">Selecciona entre uno y seis.</p>
        {vehicleProcedureTypes.map((procedure) => (
          <label key={procedure} className="flex items-start gap-3">
            <input type="checkbox" name="procedures" value={procedure} defaultChecked={initial?.procedures.includes(procedure)} className="mt-1 size-4 shrink-0 accent-teal-700" />
            <span>{procedure}</span>
          </label>
        ))}
      </fieldset>
      <button type="submit" disabled={disabled || pending} className="rounded-lg bg-teal-800 px-4 py-2 font-semibold text-white hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">{pending ? "Guardando…" : initial ? "Guardar corrección" : onSave ? "Guardar captura" : "Validar captura"}</button>
      <p role="status" className={message?.valid ? "text-teal-800" : "text-red-800"}>{message?.text}</p>
    </form>
  );
}
