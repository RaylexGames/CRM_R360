import Link from "next/link";
import { readAssistance } from "../../lib/assistance";
import { readMediation } from "../../lib/mediation";
import { assistanceModule, gestoriaModule, mediationModule, modules, readWorkspace, type WorkspaceAccess } from "../../lib/workspace";
import { WorkspaceIcon } from "./workspace-icons";

const actions = {
  ready: { label: "Abrir Gestoría", href: gestoriaModule.href },
  demo: { label: "Abrir demostración", href: gestoriaModule.href },
  anonymous: { label: "Entrar a Gestoría", href: gestoriaModule.href },
  expired: { label: "Volver a iniciar sesión", href: "/auth/login?destino=gestoria" },
  denied: { label: "Acceso restringido" },
  unavailable: { label: "Conexión no disponible" },
  unconfigured: { label: "Acceso por configurar" },
} satisfies Record<WorkspaceAccess["status"], { label: string; href?: string }>;
const portfolio = [
  "Defensa y recuperación civil", "Apoderado legal", "Robo",
  "Localización de vehículo robado", "Cobranza judicial", "CONDUSEF",
];
const date = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: "America/Mexico_City" });

export default async function Home({ searchParams }: { searchParams: Promise<{ auth?: string }> }) {
  const [access, assistance, mediation, { auth }] = await Promise.all([readWorkspace(), readAssistance(), readMediation(), searchParams]);
  const gestoriaAction: { label: string; href?: string } = actions[access.status];
  const panel = access.status === "ready" ? access.panel : undefined;
  const counters = panel ? [
    { label: "Mis expedientes", count: panel.counts.own, href: "/gestoria?vista=mis", icon: "file", color: "teal" },
    { label: "Disponibles", count: panel.counts.available, href: "/gestoria?vista=comun", icon: "inbox", color: "violet" },
    { label: "Por revisar", count: panel.counts.review, href: "/gestoria?vista=revision", icon: "review", color: "amber" },
  ] as const : [];

  return (
    <div className="workspace-home">
      {auth === "error" && <p role="alert" className="workspace-alert">No se pudo iniciar sesión. Intenta de nuevo.</p>}
      <header className="workspace-hero">
        <div className="min-w-0">
          <h1>Panel de control</h1>
          <p>Elige un sistema para trabajar con tus expedientes.</p>
        </div>
        {panel?.canCreate && <Link href="/gestoria?vista=nueva" className="workspace-button">
          <span aria-hidden="true" className="text-lg leading-none">+</span> Nueva solicitud
        </Link>}
      </header>
      <section id="sistemas" className="workspace-section" aria-labelledby="systems-title">
        <h2 id="systems-title">Sistemas</h2>
        <div className="workspace-modules">
          {modules.map((module) => (
            <article key={module.id} className={`workspace-module workspace-module-${module.id}`}>
              <div className="flex items-start justify-between gap-2">
                <span className="workspace-module-icon"><WorkspaceIcon name={module.id} className="size-6" /></span>
                {module.id === "gestoria" && access.status === "ready" && <span className="workspace-tag workspace-tag-live">Disponible</span>}
                {module.id === "mediacion" && mediation.status === "ready" && <span className="workspace-tag workspace-tag-live">Disponible</span>}
                {module.id === "asistencia" && assistance.status === "ready" && <span className="workspace-tag workspace-tag-live">Disponible</span>}
              </div>
              <h3>{module.name}</h3>
              <p>{module.description}</p>
              {module.id === "gestoria" && (
                gestoriaAction.href ? <Link href={gestoriaAction.href} className="workspace-module-link">
                  {gestoriaAction.label} <WorkspaceIcon name="arrow" className="size-4" />
                </Link> : <span className="mt-4 block text-sm font-medium text-slate-600">{gestoriaAction.label}</span>
              )}
              {module.id === "asistencia" && (assistance.status === "ready" || assistance.status === "anonymous" || assistance.status === "expired" ? (
                <Link href={assistanceModule.href} className="workspace-module-link">
                  {assistance.status === "ready" ? "Abrir Asistencia Legal" : "Entrar a Asistencia Legal"} <WorkspaceIcon name="arrow" className="size-4" />
                </Link>
              ) : <span className="mt-4 block text-sm font-medium text-slate-600">
                {assistance.status === "denied" ? "Acceso restringido" : assistance.status === "unavailable" ? "Conexión no disponible" : "Acceso por configurar"}
              </span>)}
              {module.id === "mediacion" && (mediation.status === "ready" || mediation.status === "anonymous" || mediation.status === "expired" ? (
                <Link href={mediationModule.href} className="workspace-module-link">
                  {mediation.status === "ready" ? "Abrir Mediación" : "Entrar a Mediación"} <WorkspaceIcon name="arrow" className="size-4" />
                </Link>
              ) : <span className="mt-4 block text-sm font-medium text-slate-600">
                {mediation.status === "denied" ? "Acceso restringido" : mediation.status === "unavailable" ? "Conexión no disponible" : "Acceso por configurar"}
              </span>)}
            </article>
          ))}
        </div>
      </section>
      {panel?.canRead && (
        <section className="workspace-section" aria-labelledby="gestoria-summary">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="gestoria-summary">Resumen de Gestoría</h2>
            <Link className="workspace-text-link" href="/gestoria">Ver bandeja <WorkspaceIcon name="arrow" className="size-4" /></Link>
          </div>
          <div className="workspace-metrics">
            {counters.filter(({ count }) => count !== null).map(({ label, count, href, icon, color }) => (
              <Link key={href} href={href} className={`workspace-metric workspace-metric-${color}`}>
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <span>{label}</span><WorkspaceIcon name={icon} className="size-[18px]" />
                </div>
                <strong>{count}</strong>
              </Link>
            ))}
          </div>
          <div className="workspace-recent">
            <h3>Expedientes recientes</h3>
            {panel.recent.length === 0 ? <p className="workspace-recent-empty">Aún no hay expedientes en tu bandeja.</p> : (
              <ul>
                {panel.recent.map((entry) => (
                  <li key={entry.caseId}>
                    <Link href={`/gestoria?folio=${entry.folio ?? entry.caseId}`} className="workspace-case">
                      <div className="min-w-0">
                        <span className="block truncate font-semibold">{entry.folio ?? entry.caseId}</span>
                        <span className="block truncate text-sm text-slate-600">{entry.clientName ?? entry.procedures.join(", ")}</span>
                      </div>
                      <span className={`workspace-tag ${entry.closed ? "workspace-tag-planned" : entry.clientName ? "workspace-tag-live" : "workspace-tag-demo"}`}>
                        {entry.closed ? "Concluido" : entry.clientName ? "A tu cargo" : "Disponible"}
                      </span>
                      <time className="hidden text-sm text-slate-600 sm:block" dateTime={entry.createdAt}>{date.format(new Date(entry.createdAt))}</time>
                      <WorkspaceIcon name="arrow" className="size-4 text-slate-500" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
      <section className="workspace-section workspace-portfolio" aria-labelledby="portfolio-title">
        <h2 id="portfolio-title">Portafolio previsto</h2>
        <ul>{portfolio.map((service) => <li key={service}>{service}</li>)}</ul>
      </section>
    </div>
  );
}
