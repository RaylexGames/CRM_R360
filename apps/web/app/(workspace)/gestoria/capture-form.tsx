"use client";

import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  type VehicleDocumentReceipt,
  type VehicleManagementCapture,
  type VehicleManagementClientType,
  type ProcedureStage,
  vehicleManagementCaptureSchema,
  vehicleManagementClientTypeSchema,
  vehicleManagementEntities,
  vehicleManagementPaymentSources,
  vehicleProcedureTypes,
} from "@r360/shared";

const inputStyle = "mt-1 w-full rounded-lg border border-slate-400 bg-white px-3 py-2 focus-visible:outline-2 focus-visible:outline-teal-700";

export interface StoredCapture {
  caseId: string;
  folio?: string;
  documents?: VehicleDocumentReceipt[];
  documentsUpdatedAt?: string | null;
  closedAt?: string | null;
  procedureStages?: ProcedureStage[];
  revision: number;
  clientName: string;
  clientType?: VehicleManagementClientType | null;
  clientCurp?: string | null;
  clientRfc?: string | null;
  reporterPhone: string;
  reporterName: string | null;
  reporterEmail: string | null;
  paymentSource: string | null;
  notes: string | null;
  vin: string;
  plate: string | null;
  vehicleBrand: string | null;
  vehicleModel: string | null;
  vehicleYear: string | null;
  ownerName: string | null;
  entity: string;
  municipality?: string | null;
  procedures: string[];
}

interface Props {
  initial?: StoredCapture;
  disabled?: boolean;
  compact?: boolean;
  lockedProcedures?: boolean;
  onSave?: (capture: VehicleManagementCapture, requestId: string) => Promise<string>;
}

function CaptureSection({ title, open, children }: { title: string; open: boolean; children: ReactNode }) {
  return (
    <details open={open} className="rounded-xl border border-slate-200">
      <summary className="cursor-pointer rounded-xl bg-slate-50 px-4 py-3 text-base font-semibold text-teal-950 focus-visible:outline-2 focus-visible:outline-teal-700">
        {title}
      </summary>
      <div className="p-4">{children}</div>
    </details>
  );
}

function showField(field: Element) {
  for (let section = field.closest("details"); section; section = section.parentElement?.closest("details") ?? null) {
    section.open = true;
  }
}

const formField = {
  vehicle: "vin",
  "vehicle.brand": "vehicleBrand",
  "vehicle.model": "vehicleModel",
  "vehicle.year": "vehicleYear",
  "vehicle.ownerName": "ownerName",
  "vehicle.plate": "plate",
  "vehicle.vin": "vin",
} as const;

export function CaptureForm({ initial, disabled, compact, lockedProcedures, onSave }: Props) {
  const id = useId();
  const [clientType, setClientType] = useState(initial?.clientType ?? "");
  const [message, setMessage] = useState<{ valid: boolean; text: string }>();

  const [pending, setPending] = useState(false);
  const saving = useRef(false);
  const requestId = useRef<string | undefined>(undefined);
  const [procedureCount, setProcedureCount] = useState(initial?.procedures.length ?? 0);

  async function validate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || saving.current) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const result = vehicleManagementCaptureSchema.safeParse({
      clientName: values.get("clientName"),
      clientType: clientType || undefined,
      clientCurp: values.get("clientCurp") || undefined,
      clientRfc: values.get("clientRfc") || undefined,
      reporterPhone: values.get("reporterPhone"),
      reporterName: values.get("reporterName"),
      reporterEmail: values.get("reporterEmail"),
      paymentSource: values.get("paymentSource") || undefined,
      notes: values.get("notes"),
      vehicle: {
        vin: values.get("vin"),
        plate: values.get("plate"),
        brand: values.get("vehicleBrand"),
        model: values.get("vehicleModel"),
        year: values.get("vehicleYear"),
        ownerName: values.get("ownerName"),
      },
      entity: values.get("entity"),
      municipality: values.get("municipality"),
      procedures: lockedProcedures ? initial?.procedures : values.getAll("procedures"),
    });
    const labels = {
      clientName: "Revisa el nombre del cliente.",
      clientType: "Selecciona el tipo de cliente.",
      clientCurp: "Escribe una CURP de 18 caracteres con el formato correspondiente.",
      clientRfc: "Escribe un RFC de 12 caracteres de persona moral.",
      reporterPhone: "Escribe un teléfono de 10 dígitos distinto de un número de relleno.",
      reporterName: "Revisa el nombre de quien reporta.",
      reporterEmail: "Revisa el correo de quien reporta.",
      paymentSource: "Selecciona un tipo de pago del catálogo.",
      notes: "Revisa las observaciones.",
      vehicle: "Revisa el VIN y los datos del vehículo.",
      entity: "Selecciona una entidad.",
      municipality: "Revisa el municipio o la alcaldía.",
      procedures: "Selecciona entre uno y seis trámites.",
    };
    if (!result.success) {
      const issues = new Set(result.error.issues.map(({ path }) => labels[path[0] as keyof typeof labels]));
      setMessage({ valid: false, text: [...issues].join(" ") });
      const path = result.error.issues[0].path.join(".");
      const name = formField[path as keyof typeof formField] ?? String(result.error.issues[0].path[0]);
      const field = form.querySelector<HTMLElement>(`[name="${CSS.escape(name)}"]`);
      if (field) {
        showField(field);
        field.focus();
      }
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

  const extraFields = (
    <>
      <label>Persona que reporta<input className={inputStyle} name="reporterName" defaultValue={initial?.reporterName ?? ""} maxLength={250} /></label>
      <label>Correo electrónico<input className={inputStyle} name="reporterEmail" defaultValue={initial?.reporterEmail ?? ""} type="email" maxLength={254} /></label>
      <div>
        <label htmlFor={`${id}-payment-source`}>Tipo de pago de derechos</label>
        <select className={inputStyle} id={`${id}-payment-source`} name="paymentSource" defaultValue={initial?.paymentSource ?? ""}>
          <option value="">Sin especificar</option>
          {vehicleManagementPaymentSources.map((source) => <option key={source}>{source}</option>)}
        </select>
      </div>
      <label className="sm:col-span-2">Observaciones<textarea className={inputStyle} name="notes" defaultValue={initial?.notes ?? ""} maxLength={4000} rows={3} /></label>
    </>
  );
  const vehicleFields = (
    <>
      <label>Marca<input className={inputStyle} name="vehicleBrand" defaultValue={initial?.vehicleBrand ?? ""} maxLength={120} /></label>
      <label>Modelo<input className={inputStyle} name="vehicleModel" defaultValue={initial?.vehicleModel ?? ""} maxLength={120} /></label>
      <label>Año del vehículo<input className={inputStyle} name="vehicleYear" defaultValue={initial?.vehicleYear ?? ""} inputMode="numeric" pattern="[0-9]{4}" maxLength={4} /></label>
      <label>Nombre del propietario<input className={inputStyle} name="ownerName" defaultValue={initial?.ownerName ?? ""} maxLength={250} /></label>
    </>
  );

  return (
    <form method="dialog" className="mt-6 space-y-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8"
      onSubmit={validate} onChange={() => setMessage(undefined)} onInvalidCapture={(event) => {
        if (event.target instanceof Element) showField(event.target);
      }}>
      <CaptureSection title="Alta de expediente" open>
        <fieldset disabled={disabled || pending} className="grid gap-4 sm:grid-cols-2">
          <legend className="sr-only">Cliente y reportante</legend>
          <label>Tipo de cliente
            <select className={inputStyle} name="clientType" value={clientType} required={!initial}
              onChange={(event) => {
                const selected = vehicleManagementClientTypeSchema.safeParse(event.target.value);
                setClientType(selected.success ? selected.data : "");
              }}>
              <option value="" disabled>{initial && !initial.clientType ? "Sin clasificar" : "Selecciona el tipo de cliente"}</option>
              <option value="fisica">Persona física</option>
              <option value="moral">Persona moral</option>
            </select>
          </label>
          <label>{clientType === "moral" ? "Razón social" : "Nombre del cliente"}
            <input className={inputStyle} name="clientName" defaultValue={initial?.clientName} maxLength={250} required />
          </label>
          {clientType === "fisica" && (
            <label>CURP<input className={inputStyle} name="clientCurp" defaultValue={initial?.clientCurp ?? ""}
              autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={18} required /></label>
          )}
          {clientType === "moral" && (
            <label>RFC<input className={inputStyle} name="clientRfc" defaultValue={initial?.clientRfc ?? ""}
              autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={12} required /></label>
          )}
          <label>Teléfono de quien reporta<input className={inputStyle} name="reporterPhone" defaultValue={initial?.reporterPhone} type="tel" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} required /></label>
          {compact ? (
            <details className="sm:col-span-2">
              <summary className="cursor-pointer font-semibold text-teal-900">Contacto adicional, pago y observaciones</summary>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">{extraFields}</div>
            </details>
          ) : extraFields}
        </fieldset>
      </CaptureSection>
      <CaptureSection title="Datos del vehículo" open={Boolean(initial)}>
        <fieldset disabled={disabled || pending} className="grid gap-4 sm:grid-cols-2">
          <legend className="sr-only">Vehículo</legend>
          <label>Serie o VIN<input className={inputStyle} name="vin" defaultValue={initial?.vin} required /></label>
          <label>Placa (opcional)<input className={inputStyle} name="plate" defaultValue={initial?.plate ?? ""} /></label>
          {compact ? (
            <details className="sm:col-span-2">
              <summary className="cursor-pointer font-semibold text-teal-900">Marca, modelo, año y propietario</summary>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">{vehicleFields}</div>
            </details>
          ) : vehicleFields}
        </fieldset>
      </CaptureSection>
      <CaptureSection title="Trámites solicitados" open={Boolean(initial)}>
        <fieldset disabled={disabled || pending} className="grid gap-3 sm:grid-cols-2">
          <legend className="sr-only">Trámites solicitados</legend>
          <div>
            <label htmlFor={`${id}-entity`}>Entidad</label>
            <select className={inputStyle} id={`${id}-entity`} name="entity" defaultValue={initial?.entity ?? ""} required>
              <option value="" disabled>Selecciona una entidad</option>
              {vehicleManagementEntities.map((entity) => <option key={entity}>{entity}</option>)}
            </select>
          </div>
          <label>Municipio o alcaldía<input className={inputStyle} name="municipality" defaultValue={initial?.municipality ?? ""} maxLength={100} /></label>
          <p className="text-sm text-slate-700 sm:col-span-2" aria-live="polite">
            {lockedProcedures ? "Trámites en seguimiento" : `Selecciona entre uno y seis. ${procedureCount} de 6 seleccionados.`}
          </p>
          {vehicleProcedureTypes.map((procedure) => (
            <label key={procedure} className="flex items-start gap-3">
              <input type="checkbox" name="procedures" value={procedure} disabled={lockedProcedures}
                defaultChecked={initial?.procedures.includes(procedure)} className="mt-1 size-4 shrink-0 accent-teal-700"
                onChange={(event) => setProcedureCount(event.currentTarget.form?.querySelectorAll('[name="procedures"]:checked').length ?? 0)} />
              <span>{procedure}</span>
            </label>
          ))}
        </fieldset>
      </CaptureSection>
      <button type="submit" disabled={disabled || pending} className="rounded-lg bg-teal-800 px-4 py-2 font-semibold text-white hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">{pending ? "Guardando…" : initial ? "Guardar corrección" : onSave ? "Guardar captura" : "Validar captura"}</button>
      <p role="status" className={message?.valid ? "text-teal-800" : "text-red-800"}>{message?.text}</p>
    </form>
  );
}
