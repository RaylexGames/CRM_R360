"use client";

import { assistanceIntakeSchema, vehicleManagementEntities, type AssistanceIntake } from "@r360/shared";
import { useState, type FormEvent } from "react";

export const fieldClass = "mt-1 block w-full min-w-0 rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm";
export const assistanceCard = "rounded-xl border border-slate-200 bg-white p-4 sm:p-5";

export const intakeLabels = {
  account: "Cuenta o programa",
  incidentNumber: "Número de siniestro",
  policyNumber: "Número de póliza",
  insuredName: "Nombre del asegurado",
  insuredPhone: "Teléfono del asegurado",
  driverName: "Nombre del conductor",
  driverPhone: "Teléfono del conductor",
  adjusterName: "Nombre del ajustador",
  adjusterPhone: "Teléfono del ajustador",
  mode: "Tipo de atención",
  description: "Descripción del siniestro",
  entity: "Entidad del evento",
  municipality: "Municipio o alcaldía",
  location: "Ubicación y referencias",
  plate: "Placas",
  vehicle: "Vehículo y submarca",
  detention: "¿Hay una persona detenida?",
  detentionLocation: "Lugar y autoridad de detención",
} satisfies Record<keyof AssistanceIntake, string>;

export const modeLabels = { presencial: "Presencial", cita: "Contacto o cita" } as const;
export const detentionLabels = {
  por_confirmar: "Por confirmar", sin_detencion: "Sin detención", detenida: "Persona detenida", liberada: "Persona liberada",
} as const;

function Field({ name, max, required, phone }: {
  name: keyof AssistanceIntake; max: number; required?: boolean; phone?: boolean;
}) {
  return <label className="block min-w-0 text-sm font-medium">{intakeLabels[name]}
    <input name={name} className={fieldClass} maxLength={max} required={required} type={phone ? "tel" : "text"} />
  </label>;
}

export function AssistanceIntakeForm({ busy, onSave }: { busy: boolean; onSave(intake: AssistanceIntake): Promise<void> }) {
  const [detention, setDetention] = useState<AssistanceIntake["detention"]>("por_confirmar");
  const [error, setError] = useState<string>();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = assistanceIntakeSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) {
      const key = parsed.error.issues[0].path[0] as keyof AssistanceIntake;
      setError(`Revisa el campo «${intakeLabels[key] ?? "Recepción del siniestro"}».`);
      return;
    }
    setError(undefined);
    void onSave(parsed.data);
  }

  return (
    <form onSubmit={submit} className="mt-5 space-y-4">
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        <section className={assistanceCard}>
          <h2 className="mb-3 text-lg font-semibold">Recepción del siniestro</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field name="account" max={150} required />
            <Field name="incidentNumber" max={30} required />
            <Field name="policyNumber" max={30} />
            <label className="block text-sm font-medium">{intakeLabels.mode}
              <select name="mode" className={fieldClass} required defaultValue="">
                <option value="">Selecciona el tipo de atención</option>
                <option value="presencial">{modeLabels.presencial}</option>
                <option value="cita">{modeLabels.cita}</option>
              </select>
            </label>
            <Field name="insuredName" max={150} required />
            <Field name="insuredPhone" max={15} phone />
            <label className="block text-sm font-medium">{intakeLabels.entity}
              <select name="entity" defaultValue="" required className={fieldClass}>
                <option value="">Selecciona una entidad</option>
                {vehicleManagementEntities.map((entity) => <option key={entity}>{entity}</option>)}
              </select>
            </label>
            <Field name="municipality" max={100} />
            <label className="block text-sm font-medium sm:col-span-2">{intakeLabels.description}
              <textarea name="description" className={fieldClass} maxLength={2000} rows={3} required />
            </label>
            <label className="block text-sm font-medium">{intakeLabels.detention}
              <select name="detention" value={detention} className={fieldClass}
                onChange={(event) => setDetention(event.target.value as AssistanceIntake["detention"])}>
                <option value="por_confirmar">{detentionLabels.por_confirmar}</option>
                <option value="sin_detencion">No</option>
                <option value="detenida">Sí</option>
              </select>
            </label>
            {detention === "detenida" && <Field name="detentionLocation" max={250} />}
          </div>
        </section>
        <details className={assistanceCard}>
          <summary className="cursor-pointer font-semibold">Conductor, ajustador y vehículo</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field name="driverName" max={150} />
            <Field name="driverPhone" max={15} phone />
            <Field name="adjusterName" max={150} />
            <Field name="adjusterPhone" max={15} phone />
            <Field name="vehicle" max={150} />
            <Field name="plate" max={10} />
            <Field name="location" max={250} />
          </div>
        </details>
        {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
        <button className="workspace-button disabled:opacity-60" type="submit">Guardar siniestro</button>
      </fieldset>
    </form>
  );
}
