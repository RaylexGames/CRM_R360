"use client";

import { useState, type FormEvent } from "react";
import {
  vehicleManagementCaptureSchema,
  vehicleManagementEntities,
  vehicleProcedureTypes,
} from "@r360/shared";

const inputStyle = "mt-1 w-full rounded-lg border border-slate-400 bg-white px-3 py-2 focus-visible:outline-2 focus-visible:outline-teal-700";

export function CaptureForm() {
  const [message, setMessage] = useState<{ valid: boolean; text: string }>();

  function validate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
    const issues = result.success ? [] : new Set(result.error.issues.map(({ path }) =>
      labels[path[0] as keyof typeof labels],
    ));
    setMessage(result.success
      ? { valid: true, text: "Captura válida. Los datos no se guardaron." }
      : { valid: false, text: [...issues].join(" ") });
  }

  return (
    <form method="dialog" className="mt-6 space-y-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8" onSubmit={validate} onChange={() => setMessage(undefined)}>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-lg font-semibold">Cliente y vehículo</legend>
        <label>Nombre del cliente<input className={inputStyle} name="clientName" maxLength={250} required /></label>
        <label>Teléfono de quien reporta<input className={inputStyle} name="reporterPhone" type="tel" inputMode="numeric" pattern="[0-9]{10}" required /></label>
        <label>Serie o VIN<input className={inputStyle} name="vin" required /></label>
        <label>Placa (opcional)<input className={inputStyle} name="plate" /></label>
        <div>
          <label htmlFor="capture-entity">Entidad</label>
          <select className={inputStyle} id="capture-entity" name="entity" defaultValue="" required>
            <option value="" disabled>Selecciona una entidad</option>
            {vehicleManagementEntities.map((entity) => <option key={entity}>{entity}</option>)}
          </select>
        </div>
      </fieldset>
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-lg font-semibold">Trámites solicitados</legend>
        <p className="text-sm text-slate-700 sm:col-span-2">Selecciona entre uno y seis.</p>
        {vehicleProcedureTypes.map((procedure) => (
          <label key={procedure} className="flex items-start gap-3">
            <input type="checkbox" name="procedures" value={procedure} className="mt-1 size-4 shrink-0 accent-teal-700" />
            <span>{procedure}</span>
          </label>
        ))}
      </fieldset>
      <button type="submit" className="rounded-lg bg-teal-800 px-4 py-2 font-semibold text-white hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">Validar captura</button>
      <p role="status" className={message?.valid ? "text-teal-800" : "text-red-800"}>{message?.text}</p>
    </form>
  );
}
