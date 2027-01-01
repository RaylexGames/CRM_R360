import { randomUUID } from "node:crypto";
import Link from "next/link";
import { z } from "zod";
import { mediationFolio, mediationSearchSchema, type MediationCase } from "@r360/shared";
import { readMediation, readMediationCase } from "../../../lib/mediation";
import { accident, card, field, mediationStageLabels, observations, people, thirdParty, vehicle, type Field } from "./fields";
import { MediationFollowup } from "./followup";
import { MediationForm } from "./mediation-form";

const dateFormat = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: "America/Mexico_City" });
const secondary = "workspace-button workspace-button-secondary";

function DataFields({ entries, value }: { entries: Field[]; value: Record<string, unknown> }) {
  const present = entries.filter(({ key }) => typeof value[key] === "string" && value[key]);
  if (present.length === 0) return null;
  return <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">{present.map(({ key, label }) => (
    <div key={key} className="min-w-0 break-words">
      <dt className="font-medium text-slate-700">{label}</dt><dd className="whitespace-pre-wrap">{String(value[key])}</dd>
    </div>
  ))}</dl>;
}

function Detail({ record }: { record: MediationCase }) {
  const { intake } = record;
  return <div className="mt-5 space-y-4">
    <section className={card}>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-semibold">Expediente {mediationFolio(record.folio)}</h2>
        <span className="workspace-tag workspace-tag-live">{mediationStageLabels[record.stage]}</span>
      </div>
      <p className="mt-1 text-sm text-slate-700">Abierto el <time dateTime={record.createdAt}>{dateFormat.format(new Date(record.createdAt))}</time></p>
      <DataFields entries={accident} value={intake} />
    </section>
    <MediationFollowup record={record} />
    <section className={card}><h2 className="text-lg font-semibold">Asegurado y conductor</h2><DataFields entries={people} value={intake} /></section>
    <details className={card}>
      <summary className="cursor-pointer font-semibold">Vehículo del asegurado</summary>
      <DataFields entries={vehicle} value={intake.vehicle} />
    </details>
    <details className={card}>
      <summary className="cursor-pointer font-semibold">Tercero y su vehículo</summary>
      <DataFields entries={thirdParty} value={intake.thirdParty} />
      <DataFields entries={vehicle} value={intake.thirdParty.vehicle} />
    </details>
    <details className={card}>
      <summary className="cursor-pointer font-semibold">Análisis y dictamen preliminar</summary>
      <DataFields entries={observations} value={intake} />
    </details>
  </div>;
}

export default async function MediationPage({ searchParams }: {
  searchParams: Promise<{ vista?: string; expediente?: string; buscar?: string; antes?: string; alta?: string; movimiento?: string }>;
}) {
  const { vista, expediente, buscar, antes, alta, movimiento } = await searchParams;
  const search = mediationSearchSchema.safeParse(buscar).data;
  const cursor = typeof antes === "string" && /^\d{1,10}$/.test(antes) && Number(antes) > 0 && Number(antes) <= 2_147_483_647 ? antes : undefined;
  const access = await readMediation(search, cursor);
  const permitted = access.status === "ready" ? access.collection : undefined;
  const create = permitted?.canCreate && (vista === "nueva" || !permitted.canRead);
  const caseId = z.uuid().safeParse(expediente).data;
  const record = permitted?.canRead && caseId && !create ? await readMediationCase(caseId) : undefined;

  return <div className="mx-auto max-w-5xl">
    <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Mediación</h1>
    {permitted ? <>
      <nav aria-label="Mediación" className="mt-5 flex flex-wrap gap-2">
        {permitted.canRead && <Link href="/mediacion" className={secondary}>Bandeja</Link>}
        {permitted.canCreate && <Link href="/mediacion?vista=nueva" className="workspace-button">Nuevo expediente</Link>}
      </nav>
      {create ? <MediationForm requestId={randomUUID()} /> : expediente ? record ? <>
        {alta === "1" && <p role="status" className="mt-4 text-sm text-teal-900">Expediente guardado.</p>}
        {movimiento === "1" && <p role="status" className="mt-4 text-sm text-teal-900">Movimiento guardado.</p>}
        <Detail record={record} />
      </> : <p role="alert" className="mt-5 text-red-800">No se pudo consultar el expediente.</p> : (
        <section className={`mt-5 ${card}`}>
          <h2 className="text-lg font-semibold">Expedientes de Mediación</h2>
          <form action="/mediacion" className="mt-3 flex flex-wrap items-end gap-2">
            <label className="min-w-48 flex-1 text-sm font-medium">Folio, siniestro o asegurado
              <input type="search" name="buscar" defaultValue={search} maxLength={150} minLength={2} className={field} />
            </label>
            <button className={secondary} type="submit">Buscar</button>
            {search && <Link href="/mediacion" className="workspace-text-link px-2 py-2">Limpiar búsqueda</Link>}
          </form>
          {buscar && !search && <p role="alert" className="mt-3 text-sm text-red-800">Escribe entre 2 y 150 caracteres para buscar.</p>}
          {permitted.items.length ? <ul className="mt-4 divide-y divide-slate-200">
            {permitted.items.map((item) => (
              <li key={item.caseId} className="py-3">
                <Link className="block rounded px-1 py-1 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-teal-800" href={`/mediacion?expediente=${item.caseId}`}>
                  <span className="block break-words font-semibold text-teal-900">{mediationFolio(item.folio)} · {item.insuredName}</span>
                  <span className="text-sm text-slate-700">{item.incidentNumber} · {item.entity} · {mediationStageLabels[item.stage]} · <time dateTime={item.createdAt}>{dateFormat.format(new Date(item.createdAt))}</time></span>
                </Link>
              </li>
            ))}
          </ul> : <p className="mt-4 text-sm text-slate-700">{search ? "No hay coincidencias." : "Todavía no hay expedientes."}</p>}
          {permitted.nextBefore !== null && <Link className="workspace-text-link mt-4"
            href={{ pathname: "/mediacion", query: { antes: permitted.nextBefore, ...(search && { buscar: search }) } }}>Siguiente página</Link>}
        </section>
      )}
    </> : <section className={`mt-5 ${card}`}>
      {(access.status === "anonymous" || access.status === "expired") ? <>
        <p>Inicia sesión para abrir Mediación.</p>
        <a href="/auth/login?destino=mediacion" className="workspace-button mt-4">Iniciar sesión en Mediación</a>
      </> : <p>{access.status === "denied" ? "Tu cuenta no tiene acceso a Mediación." : access.status === "unconfigured"
        ? "El acceso a Mediación está por configurar." : "Mediación no está disponible en este momento."}</p>}
    </section>}
  </div>;
}
