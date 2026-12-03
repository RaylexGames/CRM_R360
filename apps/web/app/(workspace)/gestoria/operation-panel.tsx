"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import {
  attachmentKinds, expenseKinds, maxVehicleFileBytes, procedureTransitions, vehicleOperationActionSchema,
  vehicleOperationHistorySchema, vehicleOperationSchema, vehicleTransitionEvidence, vehicleTransitionRequiresReview,
  type ProcedureStage, type VehicleOperation, type VehicleOperationAction,
} from "@r360/shared";

const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const dates = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" });
const expenseLabel = {
  derechos: "Costos gubernamentales", honorarios: "Honorarios", anticipo: "Anticipo", pago: "Pago", factura: "Factura", saldo: "Saldo informado",
};
const fileLabel: Record<(typeof attachmentKinds)[number], string> = {
  factura: "Factura del vehículo", carta_factura: "Carta factura", pedimento: "Pedimento", identificacion: "Identificación",
  domicilio: "Comprobante de domicilio", tarjeta_circulacion: "Tarjeta de circulación", tenencia: "Pagos de tenencia",
  contrato_venta: "Contrato o responsiva", otros: "Otro documento", deposito: "Comprobante de depósito",
  resultado: "Resultado para revisión", entrega: "Evidencia de entrega", factura_servicio: "Factura del servicio",
};
const box = "rounded-xl border border-slate-200 bg-white p-4 sm:p-5";
const field = "mt-1 block w-full min-w-0 rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm";
const submit = "rounded-lg bg-teal-800 px-3 py-2 font-semibold text-white disabled:opacity-60";

function text(data: FormData, key: string) {
  return String(data.get(key) ?? "").trim();
}

async function readOperation(path: string, signal?: AbortSignal) {
  const result = await fetch(path, { cache: "no-store", signal });
  if (!result.ok) throw new Error(result.status === 404 ? "Este expediente ya no está disponible en esta bandeja." : "No se pudo consultar el seguimiento.");
  return vehicleOperationSchema.parse(await result.json());
}

function ProcedureCard({ operation, index, onSave }: {
  operation: VehicleOperation;
  index: number;
  onSave: (change: VehicleOperationAction) => Promise<void>;
}) {
  const item = operation.procedures[index];
  const id = useId();
  const [value, setValue] = useState<ProcedureStage | "">("");
  const options: readonly ProcedureStage[] = procedureTransitions[item.stage];
  const next = options.filter((stage) => vehicleTransitionRequiresReview(item.stage, stage)
    ? operation.canReview && (item.stage === "En revisión" || operation.canWork)
    : operation.canWork);
  const evidence = value ? vehicleTransitionEvidence(value) : undefined;
  const candidates = operation.files.filter((file) => !evidence || file.kind === evidence);
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!value) return;
    const data = new FormData(event.currentTarget);
    void onSave({ action: "estado", index, stage: value, note: text(data, "note"), attachmentId: text(data, "file") || undefined });
  }
  return (
    <article className="min-w-0 rounded-lg border border-slate-200 p-3">
      <h3 className="font-semibold">{item.name}</h3>
      <p className="mt-1 text-sm font-medium text-teal-800">{item.stage}</p>
      {!operation.closedAt && next.length > 0 && (
        <form method="dialog" className="mt-3 space-y-2" onSubmit={save}>
          <div>
            <label htmlFor={id} className="block text-sm">Siguiente estado de {item.name}</label>
            <select id={id} value={value} className={field} required onChange={(event) => setValue(event.target.value as ProcedureStage | "")}>
              <option value="">Selecciona un estado</option>
              {next.map((stage) => <option key={stage}>{stage}</option>)}
            </select>
          </div>
          {value && (
            <>
              <label className="block text-sm">Motivo o resultado
                <textarea name="note" required maxLength={500} rows={2} className={field} />
              </label>
              {evidence && (
                <label className="block text-sm">{fileLabel[evidence]}
                  <select name="file" required className={field}>
                    <option value="">{candidates.length ? "Selecciona un archivo" : "Primero sube la evidencia en Evidencias y comprobantes"}</option>
                    {candidates.map((file) => <option key={file.id} value={file.id}>{file.name}</option>)}
                  </select>
                </label>
              )}
              <button type="submit" className={submit}>Guardar estado</button>
            </>
          )}
        </form>
      )}
    </article>
  );
}

function Expenses({ operation, formVersion, onSave }: {
  operation: VehicleOperation;
  formVersion: number;
  onSave: (change: VehicleOperationAction) => Promise<void>;
}) {
  const [kind, setKind] = useState<(typeof expenseKinds)[number]>("derechos");
  const entries = operation.events.flatMap(({ data, id }) => data.action === "movimiento" ? [{ ...data, id }] : []);
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void onSave({
      action: "movimiento", kind, amountCents: Math.round(Number(text(data, "amount")) * 100),
      date: text(data, "date"), method: text(data, "method") || undefined, reference: text(data, "reference") || undefined,
      attachmentId: text(data, "file") || undefined,
    });
  }
  const files = operation.files.filter((file) => kind === "factura" ? file.kind === "factura_servicio" : file.kind === "deposito");
  return (
    <details className={box}>
      <summary className="cursor-pointer text-lg font-semibold">Pagos y facturación</summary>
      {operation.reportedBalanceCents !== null && (
        <p className="mt-3 text-sm font-semibold">Saldo informado · {money.format(operation.reportedBalanceCents / 100)}</p>
      )}
      {entries.length === 0 && <p className="mt-3 text-sm text-slate-600">Todavía no hay movimientos registrados.</p>}
      {entries.length > 0 && (
        <ul className="mt-3 divide-y divide-slate-200">
          {entries.map((entry) => (
            <li key={entry.id} className="py-2 text-sm">
              <span className="font-semibold">{expenseLabel[entry.kind]} · {money.format(entry.amountCents / 100)}</span>
              <span className="block break-words text-slate-700">{[entry.date, entry.method, entry.reference].filter(Boolean).join(" · ")}</span>
            </li>
          ))}
        </ul>
      )}
      {!operation.closedAt && operation.canWork && (
        <form key={formVersion} method="dialog" onSubmit={save} className="mt-4 grid gap-3 border-t border-slate-200 pt-3 sm:grid-cols-2">
          <label>Concepto
            <select className={field} value={kind} onChange={(event) => setKind(event.target.value as typeof kind)}>
              {expenseKinds.map((key) => <option value={key} key={key}>{expenseLabel[key]}</option>)}
            </select>
          </label>
          <label>Importe en pesos<input name="amount" className={field} type="number" min={kind === "saldo" ? "0" : "0.01"}
            max="999999999.99" step="0.01" required /></label>
          <label>Fecha<input name="date" className={field} type="date" required /></label>
          <label>Método de pago<input name="method" className={field} maxLength={120} required={kind === "pago" || kind === "anticipo"} /></label>
          <label>Referencia<input name="reference" className={field} maxLength={120} required={kind === "factura"} /></label>
          {files.length > 0 && <label>Comprobante<select name="file" className={field}><option value="">Sin comprobante</option>
            {files.map((file) => <option key={file.id} value={file.id}>{file.name}</option>)}</select></label>}
          <div className="sm:col-span-2"><button type="submit" className={submit}>Registrar movimiento</button></div>
        </form>
      )}
    </details>
  );
}

export function OperationPanel({ path, section, captureRevision, disabled, onBusy, onChanged, onReviewed }: {
  path: string;
  section: "seguimiento" | "archivos" | "revision";
  captureRevision?: number;
  disabled?: boolean;
  onBusy: (busy: boolean) => void;
  onChanged?: (previousRevision: number, operation: VehicleOperation) => void;
  onReviewed?: () => void;
}) {
  const reviewOnly = section === "revision";
  const filesOnly = section === "archivos";
  const [operation, setOperation] = useState<VehicleOperation>();
  const [failure, setFailure] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [formVersion, setFormVersion] = useState(0);
  const [loadVersion, setLoadVersion] = useState(0);
  const isUpdating = operation !== undefined && captureRevision !== undefined && operation.revision < captureRevision;
  useEffect(() => {
    const controller = new AbortController();
    void readOperation(path + "/operacion", controller.signal).then((data) => {
      if (!controller.signal.aborted) setOperation(data);
    }).catch((error: Error) => {
      if (!controller.signal.aborted) setFailure(error.message);
    });
    return () => controller.abort();
  }, [path, loadVersion, captureRevision]);

  async function persist(suffix: string, body: BodyInit, json = false) {
    if (busy || disabled || isUpdating) return;
    setBusy(true);
    onBusy(true);
    setFailure(undefined);
    setNotice(undefined);
    try {
      const saved = await fetch(path + suffix, {
        method: "POST", body,
        ...(json ? { headers: { "Content-Type": "application/json" } } : {}),
      });
      if (!saved.ok) {
        const issue = await saved.json().catch(() => undefined);
        throw new Error(typeof issue?.message === "string" ? issue.message :
          saved.status === 413 ? "El archivo supera 5 MB." : saved.status === 403 ? "Tu perfil no permite esta operación." : "No se pudo guardar.");
      }
      if (reviewOnly) {
        onReviewed?.();
        return;
      }
      const result = await saved.json();
      const value = await readOperation(path + "/operacion");
      setOperation(value);
      if (operation && result.revision === value.revision) onChanged?.(operation.revision, value);
      setFormVersion((version) => version + 1);
      setNotice("Cambios guardados.");
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
      onBusy(false);
    }
  }

  async function change(action: VehicleOperationAction) {
    const parsed = vehicleOperationActionSchema.safeParse(action);
    if (!parsed.success) {
      setFailure("Completa los campos requeridos.");
      return;
    }
    await persist("/operacion", JSON.stringify({ revision: operation?.revision, change: parsed.data }), true);
  }

  function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const file = data.get("file");
    if (!(file instanceof File) || file.size === 0 || file.size > maxVehicleFileBytes) {
      setFailure("Selecciona un PDF, JPG o PNG de hasta 5 MB.");
      return;
    }
    data.append("revision", String(operation?.revision));
    void persist("/archivos", data);
  }

  function close(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const note = text(data, "note");
    const selected = text(data, "index");
    void change(operation?.closedAt
      ? { action: "reabrir", note, index: selected ? Number(selected) : undefined }
      : { action: "concluir", note });
  }

  async function olderEvents() {
    if (!operation?.nextBefore || busy) return;
    setBusy(true);
    setFailure(undefined);
    try {
      const result = await fetch(`${path}/operacion/historial?antes=${operation.nextBefore}`, { cache: "no-store" });
      if (!result.ok) throw new Error("No se pudo consultar el historial.");
      const page = vehicleOperationHistorySchema.parse(await result.json());
      setOperation({ ...operation, events: [...operation.events, ...page.events], nextBefore: page.nextBefore });
    } catch {
      setFailure("No se pudo consultar el historial.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-5 space-y-4">
      {failure && (
        <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-900">
          {failure}{" "}
          <button type="button" className="underline" onClick={() => {
            setFailure(undefined);
            setLoadVersion((version) => version + 1);
          }}>Actualizar expediente</button>
        </div>
      )}
      {notice && <p role="status" className="rounded-lg bg-teal-50 p-3 text-teal-900">{notice}</p>}
      {(!operation || isUpdating) && !failure && <p role="status">{filesOnly ? "Cargando archivos…" : "Cargando seguimiento…"}</p>}
      {operation && (
        <fieldset disabled={busy || disabled || isUpdating} className="min-w-0 space-y-4">
          {reviewOnly && <h2 className="text-xl font-semibold">Revisión · {operation.folio} · {operation.entity}</h2>}
          {!filesOnly && <section className={box}>
            <h2 className="text-lg font-semibold">Trámites</h2>
            {operation.closedAt && <p className="mt-1 text-sm font-semibold text-teal-900">Expediente concluido</p>}
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {operation.procedures.map(({ stage }, index) => (!reviewOnly || stage === "En revisión") && (
                <ProcedureCard key={`${index}:${stage}`} index={index} operation={operation} onSave={change} />
              ))}
            </div>
          </section>}
          <details className={box} open={reviewOnly || filesOnly || undefined}>
            <summary className="cursor-pointer text-lg font-semibold">{filesOnly || reviewOnly ? "Archivos adjuntos" : "Evidencias y comprobantes"}</summary>
            {!reviewOnly && !filesOnly && (
              <p className="mt-2 text-sm text-slate-700">Sube resultados, comprobantes o evidencias de entrega y selecciónalos al guardar el estado o movimiento correspondiente.</p>
            )}
            {operation.files.length === 0 && <p className="mt-3 text-sm text-slate-600">Todavía no hay archivos.</p>}
            <ul className="mt-2 space-y-2">
              {operation.files.map((file) => (
                <li key={file.id} className="break-words text-sm">
                  <a className="font-medium text-teal-900 underline" href={`${path}/archivos/${file.id}`}>{file.name}</a>
                  {" · "}{fileLabel[file.kind]}
                </li>
              ))}
            </ul>
            {!operation.closedAt && operation.canWork && !reviewOnly && (
              <form key={formVersion} method="dialog" onSubmit={upload} className="mt-3 grid gap-3 border-t border-slate-200 pt-3 sm:grid-cols-2">
                <label>Tipo de archivo
                  <select name="kind" className={field}>{attachmentKinds.map((kind) => <option key={kind} value={kind}>{fileLabel[kind]}</option>)}</select>
                </label>
                <label>Archivo (PDF, JPG o PNG de hasta 5 MB)<input type="file" name="file" required accept=".pdf,.jpg,.jpeg,.png" className={field} /></label>
                <div className="sm:col-span-2"><button type="submit" className={submit}>Subir archivo</button></div>
              </form>
            )}
          </details>
          {section === "seguimiento" && <Expenses formVersion={formVersion} operation={operation} onSave={change} />}
          {operation.canClose && section === "seguimiento" && (
            <details className={box}>
              <summary className="cursor-pointer text-lg font-semibold">Conclusión del expediente</summary>
              <form key={formVersion} method="dialog" onSubmit={close} className="mt-3 space-y-3">
                {!operation.closedAt && <p className="text-sm text-slate-700">Para concluir, todos los trámites deben estar entregados o cancelados.</p>}
                {operation.closedAt && <label>Trámite que vuelve a gestión
                  <select name="index" className={field}>
                    <option value="">Ninguno</option>
                    {operation.procedures.map(({ name }, index) => <option key={index} value={index}>{name}</option>)}
                  </select>
                </label>}
                <label className="block">Motivo<textarea name="note" required maxLength={500} rows={2} className={field} /></label>
                <button type="submit" className={submit}>{operation.closedAt ? "Reabrir expediente" : "Concluir expediente"}</button>
              </form>
            </details>
          )}
          {!filesOnly && <details className={box}>
            <summary className="cursor-pointer text-lg font-semibold">Historial de seguimiento</summary>
            {operation.events.length === 0 && <p className="mt-3 text-sm text-slate-600">Todavía no hay movimientos.</p>}
            <ul className="mt-3 divide-y divide-slate-200 text-sm">
              {operation.events.map((event) => {
                const data = event.data;
                const label = data.action === "estado" ? data.stage : data.action === "archivo" ? fileLabel[data.kind] :
                  data.action === "movimiento" ? expenseLabel[data.kind] : data.action === "concluir" ? "Expediente concluido" : "Expediente reabierto";
                return <li className="py-2" key={event.id}>
                  <p className="font-semibold">{label}</p>
                  <p>{dates.format(new Date(event.date))} · {event.ownAction ? "Tú" : "Otro usuario"}</p>
                  {"note" in data && <p className="break-words">{data.note}</p>}
                </li>;
              })}
            </ul>
            {operation.nextBefore !== null && (
              <button type="button" onClick={() => void olderEvents()} className="mt-3 text-sm font-semibold text-teal-900 underline">
                Ver movimientos anteriores
              </button>
            )}
          </details>}
        </fieldset>
      )}
    </section>
  );
}
