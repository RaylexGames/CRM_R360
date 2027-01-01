"use client";

import { useActionState, useState, type ChangeEvent } from "react";
import { mediationActions, vehicleManagementEntities, type MediationCase, type MediationMovement } from "@r360/shared";
import { CaseEvidence } from "../case-evidence";
import { advanceMediation } from "./actions";
import { card, field } from "./fields";

type Action = MediationMovement["action"];

type Input = { name: string; label: string; type?: "date" | "money" | "long"; required?: boolean; options?: Record<string, string> };
const payment = { orden: "Orden", efectivo: "Efectivo", transferencia: "Transferencia", billete_de_deposito: "Billete de depósito" };
const yesNo = { si: "Sí", no: "No" };
const note: Input = { name: "note", label: "Observaciones", type: "long" };
const support: Input = { name: "supportId", label: "Constancia", required: true };
const forms: Record<Action, { title: string; fields: Input[] }> = {
  asignar: { title: "Asignar abogado", fields: [
    { name: "lawyer", label: "Abogado responsable", required: true }, { name: "documents", label: "Documentos recibidos", type: "long" }, note,
  ] },
  conciliar: { title: "Registrar conciliación", fields: [
    { name: "date", label: "Fecha de conciliación", type: "date", required: true },
    { name: "identitiesChecked", label: "Identificación de las partes verificada", options: yesNo, required: true },
    { name: "damagesCents", label: "Monto de daños (MXN)", type: "money" },
    { name: "investigation", label: "Carpeta de investigación" }, { name: "courtCase", label: "Expediente en juzgado" },
    { name: "originEntity", label: "Entidad de origen", options: Object.fromEntries(vehicleManagementEntities.map((entity) => [entity, entity])) },
    { name: "originMunicipality", label: "Municipio de origen" }, { name: "proceeding", label: "Tipo de juicio" },
    { ...note, label: "Resultado y observaciones de la conciliación", required: true },
  ] },
  registrar_vobo: { title: "Registrar visto bueno del cliente", fields: [
    { name: "sentOn", label: "Fecha de envío del convenio", type: "date", required: true },
    { name: "date", label: "Fecha del visto bueno", type: "date", required: true },
    { name: "agreementCents", label: "Monto del convenio (MXN)", type: "money", required: true },
    { name: "method", label: "Forma de pago del tercero", options: payment }, note,
  ] },
  registrar_firma: { title: "Registrar firma del convenio", fields: [
    { name: "date", label: "Fecha de entrega para firma", type: "date", required: true },
    { ...support, label: "Convenio firmado" }, note,
  ] },
  registrar_tsj: { title: "Registrar ante el TSJ", fields: [
    { name: "date", label: "Fecha de registro ante el TSJ", type: "date", required: true },
    { name: "reference", label: "Referencia del registro", required: true }, { ...support, label: "Constancia del registro" }, note,
  ] },
  exceptuar_tsj: { title: "Continuar cuando el registro ante el TSJ no aplica", fields: [
    { ...note, label: "Motivo por el que no aplica el registro", required: true },
  ] },
  entregar: { title: "Registrar entrega y concluir", fields: [
    { name: "date", label: "Fecha de entrega al cliente", type: "date", required: true },
    { name: "criminalClosedOn", label: "Fecha de cierre penal, si aplica", type: "date" },
    { name: "closure", label: "Conclusión", type: "long", required: true },
  ] },
  cerrar_sin_convenio: { title: "Cerrar sin convenio", fields: [
    { name: "date", label: "Fecha de cierre", type: "date", required: true },
    { name: "closure", label: "Motivo y conclusión", type: "long", required: true },
  ] },
};

const currency = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const timestamp = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" });

function MovementField({ input, files, value, onValue }: {
  input: Input; files: MediationCase["files"]; value: string; onValue: (name: string, value: string) => void;
}) {
  const { name, required, label, type } = input;
  const options = name === "supportId" ? Object.fromEntries(files.map(({ id, name }) => [id, name])) : input.options;
  const attributes = {
    name, required, className: field, value,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => onValue(name, event.target.value),
  };
  return <label className={`block text-sm font-medium ${type === "long" ? "sm:col-span-2" : ""}`}>{label}
    {options ? <select {...attributes}>
      <option value="">{name === "supportId" && !files.length ? "Adjunta primero la constancia" : "Selecciona"}</option>
      {Object.entries(options).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select> : type === "long" ? <textarea {...attributes} maxLength={500} rows={2} /> :
      <input {...attributes} type={type === "money" ? "number" : type ?? "text"} step={type === "money" ? "0.01" : undefined}
        min={type === "money" ? 0 : undefined} max={type === "money" ? 999_999_999.99 : undefined}
        maxLength={type ? undefined : name === "originMunicipality" ? 100 : name === "lawyer" ? 150 : 120} />}
  </label>;
}

function MovementForm({ record, actions }: { record: MediationCase; actions: Action[] }) {
  const [selected, select] = useState(actions[0]);
  const [values, setValues] = useState<Partial<Record<Action, Record<string, string>>>>({});
  const onValue = (name: string, value: string) => {
    setValues((previous) => ({ ...previous, [selected]: { ...previous[selected], [name]: value } }));
  };
  const [state, submit, pending] = useActionState(advanceMediation.bind(null, record.caseId, record.revision), {});
  const activeForm = forms[selected];
  const closing = selected === "entregar" || selected === "cerrar_sin_convenio";
  return <form action={submit} className={card}>
    <fieldset disabled={pending} className="space-y-3">
      <legend className="text-lg font-semibold">Siguiente paso</legend>
      <label className="block text-sm font-medium">Movimiento
        <select name="action" className={field} value={selected} onChange={(event) => select(event.target.value as Action)}>
          {actions.map((value) => <option key={value} value={value}>{forms[value].title}</option>)}
        </select>
      </label>
      <div key={selected} className="grid gap-3 sm:grid-cols-2">
        {activeForm.fields.map((input) => <MovementField key={input.name} input={input} files={record.files} value={values[selected]?.[input.name] ?? ""} onValue={onValue} />)}
      </div>
      {closing && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950">
        Al concluir se cerrará la captura y quedará disponible la bitácora del expediente.
      </p>}
      {state.error && <p role="alert" className="text-sm text-red-800">{state.error}</p>}
      <button type="submit" className="workspace-button">{pending ? "Guardando…" : closing ? "Confirmar cierre" : "Guardar movimiento"}</button>
    </fieldset>
  </form>;
}

export function MediationFollowup({ record }: { record: MediationCase }) {
  const actions = mediationActions(record.stage);
  return <>
    {record.canOperate && actions.length > 0 && <MovementForm key={`${record.caseId}:${record.revision}`} record={record} actions={actions} />}
    <CaseEvidence service="mediacion" caseId={record.caseId} revision={record.revision} files={record.files}
      canUpload={record.canOperate && actions.length > 0} card={card} field={field} />
    <section className={card} aria-label="Bitácora de Mediación">
      <h3 className="text-lg font-semibold">Bitácora</h3>
      <ol className="mt-2 divide-y divide-slate-200">
        {record.events.map(({ date, revision, ownAction, movement }) => <li key={revision} className="py-2 text-sm">
          <p className="font-semibold">{forms[movement.action].title}</p>
          <p className="text-slate-700"><time dateTime={date}>{timestamp.format(new Date(date))}</time> · {ownAction ? "Tú" : "Equipo de Mediación"}</p>
          <dl className="mt-2 grid gap-2 sm:grid-cols-2">
            {forms[movement.action].fields.map(({ name, label, type, options }) => {
              const value = movement[name as keyof typeof movement] as unknown;
              if (typeof value !== "string" && typeof value !== "number") return null;
              return <div key={name} className="min-w-0 break-words"><dt className="font-medium">{label}</dt><dd>
                {name === "supportId" ? <a className="workspace-text-link" href={`/api/expedientes/mediacion/${record.caseId}/archivos/${value}`}>Descargar constancia</a> :
                  type === "money" && typeof value === "number" ? currency.format(value / 100) : options?.[String(value)] ?? value}
              </dd></div>;
            })}
          </dl>
        </li>)}
        <li className="py-2 text-sm">Expediente abierto · <time dateTime={record.createdAt}>{timestamp.format(new Date(record.createdAt))}</time></li>
      </ol>
    </section>
  </>;
}
