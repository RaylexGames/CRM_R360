"use client";

import { useRef, useState, type FormEvent } from "react";
import {
  assistanceCollectionSchema, assistanceDetailSchema, assistanceReceiptSchema,
  type AssistanceCollection, type AssistanceDetail, type AssistanceIntake, type AssistanceMovement,
} from "@r360/shared";
import { AssistanceDetailView, assistanceDate, stageLabels } from "./assistance-detail";
import { AssistanceIntakeForm, assistanceCard, detentionLabels, fieldClass, modeLabels } from "./assistance-fields";

const resource = "/api/asistencia/expedientes";
const secondary = "workspace-button workspace-button-secondary disabled:opacity-60";
const errors: Record<number, string> = {
  400: "Revisa los datos e intenta de nuevo.",
  401: "Tu sesión venció. Vuelve a iniciar sesión.",
  403: "Tu perfil no tiene permiso para esta operación.",
  404: "No se encontró el expediente.",
  409: "El expediente cambió o la clave de guardado ya se usó. Actualiza y vuelve a intentarlo.",
};

async function request(path: string, data?: object, requestId?: string) {
  const response = await fetch(resource + path, {
    cache: "no-store",
    ...(data && {
      method: "POST", body: JSON.stringify(data),
      headers: { "Content-Type": "application/json", ...(requestId && { "Idempotency-Key": requestId }) },
    }),
  });
  if (!response.ok) {
    const issue = [400, 409].includes(response.status) ? await response.json().catch(() => null) : null;
    throw new Error(typeof issue?.message === "string" ? issue.message : errors[response.status] ?? "Cabina no está disponible. Intenta de nuevo.");
  }
  return response;
}

export function AssistanceWorkspace({ initial }: { initial: AssistanceCollection }) {
  const [collection, setCollection] = useState(initial);
  const [view, setView] = useState<"lista" | "nueva" | "detalle">(initial.canRead ? "lista" : "nueva");
  const [reference, setReference] = useState("");
  const [detail, setDetail] = useState<AssistanceDetail>();
  const [busy, setBusy] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [failure, setFailure] = useState<string>();
  const [formVersion, setFormVersion] = useState(0);
  const requestId = useRef<string>(undefined);

  async function perform(operation: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setFailure(undefined);
    try {
      await operation();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Cabina no está disponible. Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  async function refreshList(value: string, before?: number) {
    const params = new URLSearchParams();
    if (value) params.set("referencia", value);
    if (before !== undefined) params.set("antes", String(before));
    const response = await request(`?${params}`);
    const page = assistanceCollectionSchema.parse(await response.json());
    setCollection((previous) => before !== undefined ? { ...page, items: [...previous.items, ...page.items] } : page);
    setReference(value);
  }

  async function readDetail(id: string, before?: number) {
    const response = await request(`/${id}${before === undefined ? "" : `?antes=${before}`}`);
    return assistanceDetailSchema.parse(await response.json());
  }

  function open(id: string) {
    return perform(async () => {
      const value = await readDetail(id);
      setDetail(value);
      setNeedsRefresh(false);
      setView("detalle");
    });
  }

  function create(intake: AssistanceIntake) {
    return perform(async () => {
      requestId.current ??= crypto.randomUUID();
      const response = await request("", intake, requestId.current);
      const receipt = assistanceReceiptSchema.parse(await response.json());
      requestId.current = undefined;
      setNotice(`Siniestro guardado. Expediente ${receipt.folio}.`);
      setFormVersion((version) => version + 1);
      if (collection.canRead) {
        setReference(String(receipt.folio));
        setView("lista");
        await refreshList(String(receipt.folio));
      }
    });
  }

  function update(movement: AssistanceMovement) {
    return perform(async () => {
      if (!detail || needsRefresh) return;
      await request(`/${detail.caseId}/movimientos`, { revision: detail.revision, movement });
      setNotice("Movimiento guardado.");
      setNeedsRefresh(true);
      setDetail(await readDetail(detail.caseId));
      setNeedsRefresh(false);
    });
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("reference") ?? "").trim();
    void perform(() => refreshList(value));
  }

  return <>
    <nav aria-label="Operación de Cabina" className="mt-5 flex flex-wrap gap-2">
      {collection.canRead && <button type="button" className={secondary} disabled={busy}
        aria-current={view === "lista" ? "page" : undefined} onClick={() => {
          setView("lista");
          setNotice(undefined);
          void perform(() => refreshList(reference));
        }}>Bandeja</button>}
      {collection.canCreate && <button type="button" className="workspace-button disabled:opacity-60" disabled={busy}
        aria-current={view === "nueva" ? "page" : undefined} onClick={() => {
          setNotice(undefined);
          setFailure(undefined);
          setView("nueva");
        }}>Nuevo siniestro</button>}
    </nav>
    {notice && <p role="status" className="mt-3 rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-900">{notice}</p>}
    {failure && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{failure}</p>}
    {busy && <p role="status" className="mt-2 text-sm text-slate-700">Procesando…</p>}
    {view === "lista" && collection.canRead && <section className={`mt-5 ${assistanceCard}`}>
      <h2 className="text-lg font-semibold">Expedientes de Cabina</h2>
      <form key={reference} className="mt-3 flex flex-wrap items-end gap-2" onSubmit={search}>
        <label className="min-w-52 flex-1 text-sm font-medium">Folio, siniestro o póliza
          <input name="reference" type="search" defaultValue={reference} maxLength={36} className={fieldClass} />
        </label>
        <button className={secondary} type="submit" disabled={busy}>Buscar</button>
        {reference && <button className={secondary} type="button" disabled={busy}
          onClick={() => void perform(() => refreshList(""))}>Ver todos</button>}
      </form>
      <ul className="mt-3 divide-y divide-slate-200">
        {collection.items.map((item) => <li key={item.caseId} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="min-w-0 break-words text-sm">
            <p className="font-semibold">{item.folio} · {item.account}</p>
            <p>Siniestro {item.incidentNumber} · {item.entity} · {modeLabels[item.mode]}</p>
            <p className="text-slate-700">{stageLabels[item.stage]} · {detentionLabels[item.detention]} · <time dateTime={item.createdAt}>{assistanceDate.format(new Date(item.createdAt))}</time></p>
          </div>
          <button className={secondary} type="button" disabled={busy} aria-label={`Abrir expediente ${item.folio}`}
            onClick={() => void open(item.caseId)}>Abrir expediente</button>
        </li>)}
      </ul>
      {collection.items.length === 0 && <p className="mt-3 text-sm text-slate-700">{reference ? "No hay coincidencias para esa referencia." : "Aún no hay expedientes en la bandeja."}</p>}
      {collection.nextBefore !== null && <button className={secondary} type="button" disabled={busy}
        onClick={() => void perform(() => refreshList(reference, collection.nextBefore ?? undefined))}>Ver más expedientes</button>}
    </section>}
    {collection.canCreate && <div hidden={view !== "nueva"}>
      <AssistanceIntakeForm key={formVersion} busy={busy || view !== "nueva"} onSave={create} />
    </div>}
    {view === "detalle" && detail && <>
      <button className={`mt-4 ${secondary}`} type="button" disabled={busy} onClick={() => void open(detail.caseId)}>Actualizar expediente</button>
      <AssistanceDetailView key={`${detail.caseId}:${detail.revision}`} detail={detail}
        canOperate={collection.canOperate} locked={needsRefresh} busy={busy} onSave={update}
        onUpload={() => perform(async () => {
          setNeedsRefresh(true);
          setDetail(await readDetail(detail.caseId));
          setNeedsRefresh(false);
        })}
        onOlder={() => perform(async () => {
          if (detail.nextEventBefore === null) return;
          const older = await readDetail(detail.caseId, detail.nextEventBefore);
          setDetail(older.revision === detail.revision ? { ...older, events: [...detail.events, ...older.events] } : await readDetail(detail.caseId));
        })} />
    </>}
  </>;
}
