"use client";

import { useState, type FormEvent } from "react";
import { assistanceActionRole, assistanceAvailableActions, assistanceMovementSchema, type AssistanceDetail, type AssistanceMovement } from "@r360/shared";
import { CaseEvidence } from "../case-evidence";
import { assistanceCard, detentionLabels, fieldClass, intakeLabels, modeLabels } from "./assistance-fields";

export const stageLabels = {
  recibido: "Recibido", asignado: "Abogado asignado", aceptado: "Asignación aceptada",
  en_traslado: "En traslado", arribo: "Arribo registrado", contacto: "Contacto confirmado", tramite: "En trámite con Coordinación", en_revision: "Pendiente de visto bueno", concluido: "Concluido",
} as const;
const actionLabels = {
  recibir: "Siniestro registrado", asignar: "Asignar abogado", aceptar: "Confirmar aceptación",
  salir: "Registrar salida", arribar: "Registrar arribo", contactar: "Confirmar contacto",
  registrar_detencion: "Registrar detención", monitorear_detencion: "Registrar seguimiento de detención",
  registrar_liberacion: "Registrar liberación", turnar: "Turnar a Coordinación",
  registrar_actuacion: "Registrar actuación legal", solicitar_cierre: "Enviar a visto bueno",
  devolver_cierre: "Devolver a Coordinación", aprobar_cierre: "Aprobar y concluir",
} as const;
const outcomeLabels = { resuelto: "Resuelto", sin_continuidad: "Sin continuidad", otro: "Otro" } as const;
export const assistanceDate = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City",
});

export function AssistanceDetailView({ detail, canOperate, locked, busy, onSave, onOlder, onUpload }: {
  detail: AssistanceDetail; canOperate: boolean; locked: boolean; busy: boolean;
  onSave(movement: AssistanceMovement): Promise<void>; onOlder(): Promise<void>; onUpload(): Promise<void>;
}) {
  const access = { operate: canOperate, coordinate: detail.canCoordinate, review: detail.canApprove };
  const actions = locked ? [] : assistanceAvailableActions(detail).filter((option) => access[assistanceActionRole(option)]);
  const legalFollowup = detail.stage === "tramite" || detail.stage === "en_revision" || detail.stage === "concluido";
  const [selected, setSelected] = useState<AssistanceMovement["action"]>();
  const [error, setError] = useState(false);
  const action = selected && actions.includes(selected) ? selected : actions[0];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = Object.fromEntries(new FormData(event.currentTarget));
    const movement = assistanceMovementSchema.safeParse(input);
    setError(!movement.success);
    if (movement.success) void onSave(movement.data);
  }

  return (
    <section className="mt-5 space-y-4" aria-label={`Expediente ${detail.folio}`}>
      <div className={assistanceCard}>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold">Expediente {detail.folio}</h2>
          <span className="workspace-tag workspace-tag-live">{stageLabels[detail.stage]}</span>
        </div>
        <p className="mt-2 break-words text-sm text-slate-700">{detail.account} · Siniestro {detail.incidentNumber} · {modeLabels[detail.mode]}</p>
        <p className="mt-2 break-words text-sm text-slate-700">{detentionLabels[detail.detention]}{detail.lawyer && <> · Abogado {detail.lawyer}</>}</p>
      </div>
      {(legalFollowup || detail.files.length > 0) && <CaseEvidence service="asistencia" caseId={detail.caseId}
        revision={detail.revision} files={detail.files} canUpload={detail.canCoordinate && detail.stage === "tramite" && !locked}
        disabled={busy} onUpload={onUpload} card={assistanceCard} field={fieldClass} />}
      {actions.length > 0 && <form onSubmit={submit} className={assistanceCard}>
        <fieldset disabled={busy} className="min-w-0 space-y-3">
          <legend className="text-lg font-semibold">{legalFollowup ? "Seguimiento legal" : "Seguimiento de Cabina"}</legend>
          <label className="block text-sm font-medium">Movimiento
            <select name="action" className={fieldClass} value={action ?? ""} onChange={(event) => {
              setSelected(event.target.value as AssistanceMovement["action"]);
              setError(false);
            }}>
              {actions.map((option) => <option key={option} value={option}>{actionLabels[option]}</option>)}
            </select>
          </label>
          {action === "asignar" && <label className="block text-sm font-medium">Nombre del abogado
            <input name="lawyer" required maxLength={150} className={fieldClass} />
          </label>}
          {action === "turnar" && <>
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950">El expediente pasará a Trámite. Registra a quién se entregó y cómo se confirmó el turnado.</p>
            <label className="block text-sm font-medium">Coordinador responsable
              <input name="coordinator" required maxLength={150} className={fieldClass} />
            </label>
          </>}
          {action === "registrar_actuacion" && <label className="block text-sm font-medium">Fecha de la actuación
            <input name="performedOn" type="date" required className={fieldClass} />
          </label>}
          {action === "solicitar_cierre" && <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">Tipo de conclusión
              <select name="outcome" required className={fieldClass}>
                {Object.entries(outcomeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium">Fecha de conclusión legal
              <input name="concludedOn" type="date" required className={fieldClass} />
            </label>
            <label className="text-sm font-medium">Motivo
              <input name="reason" maxLength={150} required className={fieldClass} />
            </label>
            <label className="text-sm font-medium">Constancia del cierre
              <select name="supportId" required className={fieldClass} defaultValue="">
                <option value="">{detail.files.length ? "Selecciona un archivo" : "Adjunta primero una constancia"}</option>
                {detail.files.map((file) => <option key={file.id} value={file.id}>{file.name}</option>)}
              </select>
            </label>
          </div>}
          {action === "aprobar_cierre" && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950">
            Al aprobar, el expediente quedará concluido y su bitácora seguirá disponible.
          </p>}
          <label className="block text-sm font-medium">{action === "turnar" ? "Constancia del turnado" : "Nota del movimiento"}
            <textarea key={action} name="note" rows={2} maxLength={500} className={fieldClass}
              required={action !== "asignar" && action !== "aceptar" && action !== "salir" && action !== "arribar"} />
          </label>
          {error && <p role="alert" className="text-sm text-red-800">Completa los datos del movimiento.</p>}
          <button className="workspace-button disabled:opacity-60" type="submit">
            {action === "turnar" ? "Confirmar turnado" : "Guardar movimiento"}
          </button>
        </fieldset>
      </form>}
      <details className={assistanceCard}>
        <summary className="cursor-pointer font-semibold">Datos de recepción</summary>
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          {Object.entries(detail.intake).flatMap(([key, value]) => {
            if (!value) return [];
            const label = key as keyof typeof intakeLabels;
            const display = key === "mode" ? modeLabels[detail.mode] :
              key === "detention" ? detentionLabels[detail.intake.detention] : value;
            return [<div key={key} className="min-w-0 break-words"><dt className="font-medium">{intakeLabels[label]}</dt><dd>{display}</dd></div>];
          })}
        </dl>
      </details>
      <section className={assistanceCard} aria-labelledby="assistance-history">
        <h3 id="assistance-history" className="text-lg font-semibold">Bitácora</h3>
        <ol className="mt-2 divide-y divide-slate-200">
          {detail.events.map(({ revision, date, ownAction, movement }) => (
            <li key={revision} className="break-words py-2 text-sm">
              <p className="font-semibold">{actionLabels[movement.action]}</p>
              <p className="text-slate-700"><time dateTime={date}>{assistanceDate.format(new Date(date))}</time> · {ownAction ? "Tú" : "Equipo de Asistencia"}</p>
              {movement.action === "asignar" && <p>{movement.lawyer}</p>}
              {movement.action === "turnar" && <p>{movement.coordinator}</p>}
              {movement.action === "registrar_actuacion" && <p>Fecha de la actuación {movement.performedOn}</p>}
              {movement.action === "solicitar_cierre" && <p>{outcomeLabels[movement.outcome]} · {movement.concludedOn} · {movement.reason} ·{" "}
                <a className="workspace-text-link" href={`/api/expedientes/asistencia/${detail.caseId}/archivos/${movement.supportId}`}>Constancia del cierre</a>
              </p>}
              {"note" in movement && movement.note && <p>{movement.note}</p>}
            </li>
          ))}
        </ol>
        {detail.nextEventBefore !== null && (
          <button type="button" disabled={busy} className="workspace-text-link mt-3" onClick={() => void onOlder()}>
            Ver movimientos anteriores
          </button>
        )}
      </section>
    </section>
  );
}
