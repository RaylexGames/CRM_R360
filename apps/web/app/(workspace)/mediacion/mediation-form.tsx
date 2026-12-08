"use client";

import { vehicleManagementEntities } from "@r360/shared";
import { useActionState, useId, useState } from "react";
import { createMediation } from "./actions";
import { accident, card, field, observations, people, thirdParty, vehicle, type Field } from "./fields";

function Fields({ entries, prefix = "", values, onValue }: {
  entries: Field[]; prefix?: string; values: Record<string, string>; onValue: (name: string, value: string) => void;
}) {
  const id = useId();
  return <div className="mt-3 grid gap-4 sm:grid-cols-2">{entries.map(({ key, label, max, type, required }) => {
    const name = prefix + key;
    const fieldId = `${id}-${key}`;
    const common = {
      value: values[name] ?? "", className: field, id: fieldId, name, required,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => onValue(name, event.target.value),
    };
    return <div key={name} className={`min-w-0 text-sm font-medium ${type === "textarea" ? "sm:col-span-2" : ""}`}>
      <label htmlFor={fieldId}>{label}</label>
      {type === "entity" ? <select {...common}>
        <option value="">Selecciona una entidad</option>
        {vehicleManagementEntities.map((entity) => <option key={entity}>{entity}</option>)}
      </select> : type === "textarea" ? <textarea {...common} maxLength={max} rows={3} /> :
        <input {...common} maxLength={max} type={type ?? "text"} />}
    </div>;
  })}</div>;
}

export function MediationForm({ requestId }: { requestId: string }) {
  const [state, save, busy] = useActionState(createMediation, {});
  const [idempotencyKey] = useState(requestId);
  const [values, setValues] = useState<Record<string, string>>({});
  const onValue = (name: string, value: string) => setValues((current) => ({ ...current, [name]: value }));
  const fields = { values, onValue };

  if (state.receipt) return <section className={card}>
    <p role="status">Expediente {state.receipt} guardado.</p>
    <a href="/mediacion?vista=nueva" className="workspace-button mt-4">Capturar otro expediente</a>
  </section>;

  return <form action={save} className="mt-5 space-y-4">
    <input type="hidden" name="requestId" value={idempotencyKey} />
    <fieldset disabled={busy} className="min-w-0 space-y-4">
      <section className={card}><h2 className="text-lg font-semibold">Datos del siniestro</h2><Fields entries={accident} {...fields} /></section>
      <section className={card}><h2 className="text-lg font-semibold">Asegurado y conductor</h2><Fields entries={people} {...fields} /></section>
      <details className={card}><summary className="cursor-pointer font-semibold">Vehículo del asegurado</summary><Fields entries={vehicle} prefix="vehicle." {...fields} /></details>
      <details className={card}><summary className="cursor-pointer font-semibold">Tercero y su vehículo</summary>
        <Fields entries={thirdParty} prefix="third." {...fields} />
        <h3 className="mt-5 text-sm font-semibold">Vehículo del tercero</h3>
        <Fields entries={vehicle} prefix="thirdVehicle." {...fields} />
      </details>
      <details className={card}><summary className="cursor-pointer font-semibold">Análisis y dictamen preliminar</summary><Fields entries={observations} {...fields} /></details>
      {state.error && <p role="alert" className="text-sm text-red-800">{state.error}</p>}
      <button className="workspace-button disabled:opacity-60" type="submit">{busy ? "Guardando…" : "Guardar expediente"}</button>
    </fieldset>
  </form>;
}
