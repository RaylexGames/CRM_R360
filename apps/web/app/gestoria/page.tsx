import { notFound } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import { CaptureForm } from "./capture-form";

export default async function VehicleManagementPage() {
  await connection();
  if (process.env.R360_CAPTURE_REVIEW !== "true") notFound();

  return (
    <main className="mx-auto max-w-4xl px-5 py-10 sm:px-10">
      <Link className="text-sm font-semibold text-teal-800 underline" href="/">CRM Legal R360</Link>
      <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">Captura de Gestoría Vehicular</h1>
      <p className="mt-2 text-slate-700">Valida la captura de una persona física con datos ficticios. Este formulario no envía ni guarda los datos.</p>
      <CaptureForm />
    </main>
  );
}
