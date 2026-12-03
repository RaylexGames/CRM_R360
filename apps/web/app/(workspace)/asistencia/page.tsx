import { readAssistance } from "../../../lib/assistance";
import { assistanceModule } from "../../../lib/workspace";
import { AssistanceWorkspace } from "./assistance-workspace";

export default async function AssistancePage({ searchParams }: { searchParams: Promise<{ auth?: string }> }) {
  const [access, { auth }] = await Promise.all([readAssistance(), searchParams]);
  return (
    <div className="mx-auto max-w-6xl">
      <header className="workspace-hero">
        <div>
          <h1>{assistanceModule.name}</h1>
          <p>Cabina</p>
        </div>
      </header>
      {auth === "error" && <p role="alert" className="workspace-alert">No se pudo iniciar sesión. Intenta de nuevo.</p>}
      {access.status === "ready" ? <AssistanceWorkspace initial={access.collection} /> : (
        <section className="workspace-section rounded-xl border border-slate-200 bg-white p-5">
          {(access.status === "anonymous" || access.status === "expired") && <>
            <p className="mb-4">{access.status === "expired" ? "La sesión venció." : "Inicia sesión para trabajar en Cabina."}</p>
            <a className="workspace-button" href="/auth/login?destino=asistencia">Iniciar sesión</a>
          </>}
          {access.status === "unconfigured" && <p>El acceso a Cabina está por configurar.</p>}
          {access.status === "denied" && <p>Tu cuenta no tiene acceso a Cabina.</p>}
          {access.status === "unavailable" && <p>Cabina no está disponible. Intenta de nuevo.</p>}
        </section>
      )}
    </div>
  );
}
