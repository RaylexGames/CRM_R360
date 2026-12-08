"use client";

import { useId, useState, type FormEvent } from "react";
import { vehicleDocumentChecklistSchema, vehicleDocumentKinds, type VehicleDocumentReceipt } from "@r360/shared";

const labels: Record<(typeof vehicleDocumentKinds)[number], string> = {
  factura: "Factura",
  carta_factura: "Carta factura",
  pedimento: "Pedimento",
  identificacion: "Identificación",
  domicilio: "Comprobante de domicilio",
  tarjeta_circulacion: "Tarjeta de circulación",
  tenencia: "Pagos de tenencia",
  contrato_venta: "Contrato o responsiva de venta",
  otros: "Otros",
};
const dateFormat = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" });

export function DocumentChecklist({ initial, updatedAt, disabled, onSave }: {
  initial: VehicleDocumentReceipt[];
  updatedAt?: string | null;
  disabled: boolean;
  onSave: (documents: VehicleDocumentReceipt[]) => Promise<void>;
}) {
  const id = useId();
  const [error, setError] = useState<string>();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    const form = new FormData(event.currentTarget);
    const rows = vehicleDocumentKinds.map((kind) => ({
      kind,
      status: form.get(kind),
      notes: String(form.get(`${kind}-notes`) ?? "").trim(),
    }));
    const missingStatus = rows.find(({ status, notes }) => !status && notes);
    if (missingStatus) {
      setError(`Selecciona cómo se recibió el documento «${labels[missingStatus.kind]}» para guardar su observación.`);
      return;
    }
    const pending = rows.filter(({ status }) => status);
    const result = vehicleDocumentChecklistSchema.safeParse(pending);
    if (!result.success) {
      const issue = result.error.issues[0];
      const row = pending[Number(issue?.path[0])];
      setError(row ? `${labels[row.kind]}. ${issue.message}` : "Revisa los documentos y sus observaciones.");
      return;
    }
    try {
      setError(undefined);
      await onSave(result.data);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No se pudo guardar la recepción de documentos.");
    }
  }

  function renderRow(kind: (typeof vehicleDocumentKinds)[number]) {
    const saved = initial.find((entry) => entry.kind === kind);
    return (
      <div key={kind} className="grid items-end gap-2 py-3 sm:grid-cols-[minmax(12rem,1fr)_minmax(12rem,2fr)]">
        <div>
          <label htmlFor={`${id}-${kind}`} className="text-sm font-medium">{labels[kind]}</label>
          <select id={`${id}-${kind}`} name={kind} defaultValue={saved?.status ?? ""}
            className="mt-1 block w-full rounded-lg border border-slate-400 bg-white px-3 py-2">
            <option value="">Por registrar</option>
            <option value="original">Original</option>
            <option value="copia">Copia</option>
            <option value="sin_entregar">Sin entregar</option>
            {kind === "factura" && <option value="observacion">Solo observación</option>}
          </select>
        </div>
        <label className="text-sm">Observaciones de {labels[kind].toLowerCase()}
          <input name={`${kind}-notes`} defaultValue={saved?.notes ?? ""} maxLength={500}
            placeholder={kind === "identificacion" ? "Tipo de identificación" : kind === "tenencia" ? "Años cubiertos" : undefined}
            className="mt-1 block w-full rounded-lg border border-slate-400 px-3 py-2" />
        </label>
      </div>
    );
  }

  return (
    <form method="dialog" onSubmit={save} onChange={() => setError(undefined)}
      className="mt-4 rounded-xl border border-slate-200 bg-white p-5">
      <fieldset disabled={disabled}>
        <legend className="text-lg font-semibold">Documentos recibidos</legend>
        {updatedAt && <p className="mt-1 text-sm text-slate-700">
          Último guardado <time dateTime={updatedAt}>{dateFormat.format(new Date(updatedAt))}</time>
        </p>}
        <div className="mt-2 divide-y divide-slate-200">
          {renderRow("factura")}
          <details className="py-3">
            <summary className="cursor-pointer text-sm font-semibold">Otros documentos</summary>
            <div className="mt-2 divide-y divide-slate-200">{vehicleDocumentKinds.filter((kind) => kind !== "factura").map(renderRow)}</div>
          </details>
        </div>
        <button type="submit" className="mt-4 rounded-lg bg-teal-800 px-4 py-2 font-semibold text-white disabled:opacity-60">
          Guardar documentos
        </button>
      </fieldset>
      {error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
    </form>
  );
}
