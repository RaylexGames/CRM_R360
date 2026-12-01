import { notFound } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import { sessionAccessToken, webAuthSettings } from "../../lib/gestoria-auth";
import { CaptureForm } from "./capture-form";
import { CaptureWorkspace } from "./capture-workspace";

export default async function VehicleManagementPage({ searchParams }: {
  searchParams: Promise<{ auth?: string }>;
}) {
  await connection();
  const settings = webAuthSettings();
  if (!settings && process.env.R360_CAPTURE_REVIEW !== "true") notFound();
  const signedIn = settings && Boolean(await sessionAccessToken(settings));
  const { auth } = await searchParams;

  return (
    <main className="mx-auto max-w-4xl px-5 py-10 sm:px-10">
      <Link className="text-sm font-semibold text-teal-800 underline" href="/">CRM Legal R360</Link>
      <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">Captura de Gestoría Vehicular</h1>
      {settings ? (
        signedIn ? (
          <>
            <form action="/auth/logout" method="post" className="mt-3">
              <button className="font-semibold text-teal-800 underline" type="submit">Cerrar sesión</button>
            </form>
            <CaptureWorkspace />
          </>
        ) : (
          <section className="mt-6">
            <p>Inicia sesión para gestionar expedientes de tu cuenta.</p>
            {auth === "error" && <p role="alert" className="mt-2 text-red-800">No se pudo iniciar sesión. Intenta de nuevo.</p>}
            <a className="mt-3 inline-block rounded-lg bg-teal-800 px-4 py-2 font-semibold text-white" href="/auth/login">Iniciar sesión</a>
          </section>
        )
      ) : (
        <>
          <p className="mt-2 text-slate-700">Valida la captura de una persona física con datos ficticios. Este formulario no envía ni guarda los datos.</p>
          <CaptureForm />
        </>
      )}
    </main>
  );
}
