"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { WorkspaceIcon } from "./workspace-icons";

export function WorkspaceNavigation({ systems }: { systems: readonly { id: "gestoria" | "asistencia" | "mediacion"; name: string; href: string }[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Navegación principal" className="flex flex-wrap items-center gap-1 lg:block">
      <Link href="/" className="workspace-nav-link" aria-current={pathname === "/" ? "page" : undefined}>
        <WorkspaceIcon name="panel" /> Panel de control
      </Link>
      <Link href="/#sistemas" className="workspace-nav-link">
        <WorkspaceIcon name="systems" /> Sistemas
      </Link>
      {systems.map((system) => <Link key={system.id} href={system.href} className="workspace-nav-link"
        aria-current={pathname === system.href ? "page" : undefined}>
        <WorkspaceIcon name={system.id} /> {system.name}
      </Link>)}
    </nav>
  );
}

export function WorkspaceBreadcrumbs() {
  const pathname = usePathname();
  const locations: Record<string, string> = { "/gestoria": "Gestoría Vehicular", "/asistencia": "Asistencia Legal Automovilística", "/mediacion": "Mediación" };
  return <div className="hidden items-center gap-2 text-sm font-medium text-slate-600 sm:flex" aria-label="Ubicación">
    <Link href="/" className="rounded-sm hover:text-teal-800">Operación</Link>
    <span aria-hidden="true" className="text-slate-400">/</span>
    <span className="text-slate-900">{locations[pathname] ?? "Panel de control"}</span>
  </div>;
}
