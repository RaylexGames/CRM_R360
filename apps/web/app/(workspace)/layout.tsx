import { Suspense, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { readAssistance } from "../../lib/assistance";
import { assistanceModule, canNavigateToGestoria, gestoriaModule, readWorkspace } from "../../lib/workspace";
import { isApiReady } from "../health";
import { WorkspaceIcon } from "./workspace-icons";
import { WorkspaceBreadcrumbs, WorkspaceNavigation } from "./workspace-nav";
import "./workspace.css";

async function ApiStatus() {
  const online = await isApiReady();
  return <span className={`workspace-connection ${online ? "text-emerald-800" : "text-amber-800"}`}>
    <span className="size-2 rounded-full bg-current" aria-hidden="true" />
    {online ? "API conectada" : "API no disponible"}
  </span>;
}

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  await connection();
  const [access, assistance] = await Promise.all([readWorkspace(), readAssistance()]);
  const systems = [];
  if (canNavigateToGestoria(access)) systems.push(gestoriaModule);
  if (assistance.status === "ready") systems.push(assistanceModule);
  const signedIn = access.status === "ready" || access.status === "denied" || access.status === "unavailable";
  const canSearch = access.status === "ready" && access.panel.canRead;
  return (
    <div className="workspace-frame">
      <a href="#contenido" className="sr-only z-20 focus:not-sr-only focus:absolute focus:rounded-lg focus:bg-white focus:p-3">
        Saltar al contenido
      </a>
      <aside className="workspace-sidebar">
        <Link href="/" className="workspace-brand" aria-label="CRM Legal R360, inicio">
          <Image src="/icons/r360-192.png" width={42} height={42} alt="" className="rounded-xl" />
          <span>CRM Legal <strong>R360</strong><small>Centro de operación</small></span>
        </Link>
        <WorkspaceNavigation systems={systems} />
        <div className="workspace-sidebar-footer">
          <Suspense fallback={<span className="text-xs text-slate-600">Verificando conexión…</span>}><ApiStatus /></Suspense>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="workspace-topbar">
          <WorkspaceBreadcrumbs />
          {canSearch && (
            <form action="/gestoria" className="workspace-search">
              <label className="sr-only" htmlFor="workspace-folio">Buscar expedientes por folio</label>
              <input id="workspace-folio" name="folio" placeholder="Buscar por folio" maxLength={36} required />
              <button className="workspace-search-button" type="submit" aria-label="Buscar por folio"><WorkspaceIcon name="search" /></button>
            </form>
          )}
          <div className="ml-auto flex shrink-0 items-center gap-3">
            {access.status === "demo" && <span className="workspace-tag workspace-tag-demo">Demostración</span>}
            {(access.status === "anonymous" || access.status === "expired") &&
              <a className="workspace-button" href="/auth/login?destino=inicio">Iniciar sesión</a>}
            {signedIn && <form action="/auth/logout" method="post">
              <button className="workspace-button workspace-button-secondary" type="submit">
                <WorkspaceIcon name="logout" /> Cerrar sesión
              </button>
            </form>}
          </div>
        </header>
        <main id="contenido" tabIndex={-1} className="workspace-content">{children}</main>
      </div>
    </div>
  );
}
