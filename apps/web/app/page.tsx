import { connection } from "next/server";
import Link from "next/link";
import { Badge } from "@r360/ui/badge";
import { isApiReady } from "./health";

export default async function Home() {
  await connection();
  const ready = await isApiReady();

  return (
    <main className="mx-auto max-w-5xl px-5 py-12 sm:px-10 sm:py-20">
      <header className="rounded-t-3xl bg-slate-950 px-6 py-12 text-white sm:px-12 sm:py-16">
        <p className="mb-4 text-sm font-semibold text-teal-300">Plataforma de gestión jurídica</p>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">CRM Legal R360</h1>
      </header>
      <section aria-labelledby="connection" className="rounded-b-3xl border border-slate-200 bg-white p-6 sm:p-12">
        <h2 id="connection" className="mb-4 text-xl font-semibold">Estado de la conexión</h2>
        <Badge variant={ready ? "success" : "warning"}>
          <span aria-hidden="true" className="size-2 rounded-full bg-current" />
          {ready ? "API conectada" : "API no disponible"}
        </Badge>
        <p className="mt-4 max-w-prose text-slate-700">
          {ready
            ? "La API respondió y comprobó el acceso a PostgreSQL."
            : "No se pudo verificar la API o su conexión con PostgreSQL. Recarga la página para volver a comprobarlo."}
        </p>
        {(process.env.R360_CAPTURE_REVIEW === "true" || process.env.R360_WEB_AUTH === "true") && (
          <Link href="/gestoria" className="mt-5 inline-block font-semibold text-teal-800 underline">Abrir captura de Gestoría</Link>
        )}
      </section>
    </main>
  );
}
