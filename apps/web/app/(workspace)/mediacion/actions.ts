"use server";

import { mediationChangeSchema, mediationFolio, mediationIntakeSchema, mediationReceiptSchema } from "@r360/shared";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sessionAccessToken, webAuthSettings } from "../../../lib/gestoria-auth";
import { mediationApiUrl, readMediation } from "../../../lib/mediation";
import { accident, observations, people, thirdParty, vehicle, type Field } from "./fields";

export type MediationFormState = { error?: string; receipt?: string };

function readFields(form: FormData, fields: Field[], prefix = "") {
  return Object.fromEntries(fields.map(({ key }) => [key, form.get(prefix + key) ?? undefined]));
}

export async function createMediation(_: MediationFormState, form: FormData): Promise<MediationFormState> {
  const settings = webAuthSettings();
  const token = settings && await sessionAccessToken(settings);
  if (!settings || !token) return { error: "Inicia sesión para guardar el expediente." };

  const requestId = z.uuid().safeParse(form.get("requestId"));
  const intake = mediationIntakeSchema.safeParse({
    ...readFields(form, [...accident, ...people, ...observations]),
    vehicle: readFields(form, vehicle, "vehicle."),
    thirdParty: { ...readFields(form, thirdParty, "third."), vehicle: readFields(form, vehicle, "thirdVehicle.") },
  });
  if (!requestId.success || !intake.success) return { error: "Revisa los datos de apertura, incluidas las fechas y los correos." };

  const access = await readMediation();
  if (access.status !== "ready" || !access.collection.canCreate) return { error: "Tu cuenta no tiene acceso al alta de Mediación." };
  let receipt;
  try {
    const response = await fetch(mediationApiUrl(settings.tenantId), {
      method: "POST",
      body: JSON.stringify(intake.data),
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "Idempotency-Key": requestId.data },
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 403) return { error: "Tu perfil no permite crear expedientes de Mediación." };
      if (response.status === 409) return { error: "Esta clave ya se usó con otros datos. Revisa la bandeja antes de iniciar otra captura." };
      return { error: "No se pudo guardar el expediente. Intenta de nuevo." };
    }
    receipt = mediationReceiptSchema.parse(await response.json());
  } catch {
    return { error: "No se pudo confirmar el guardado. Reintenta con los mismos datos." };
  }

  revalidatePath("/mediacion");
  if (access.collection.canRead) redirect(`/mediacion?expediente=${receipt.caseId}&alta=1`);
  return { receipt: mediationFolio(receipt.folio) };
}

export async function advanceMediation(caseId: string, revision: number, _: MediationFormState, form: FormData): Promise<MediationFormState> {
  const id = z.uuid().safeParse(caseId);
  const settings = webAuthSettings();
  const token = settings && await sessionAccessToken(settings);
  if (!settings || !token) return { error: "Inicia sesión para guardar el movimiento." };
  if (!id.success) return { error: "Expediente inválido." };

  const movement = Object.fromEntries([...form.entries()].filter(([key, value]) => !key.startsWith("$ACTION_") && value !== ""));
  for (const key of ["damagesCents", "agreementCents"]) {
    const amount = movement[key];
    if (typeof amount !== "string") continue;
    if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(amount)) return { error: "Escribe un monto con hasta dos decimales." };
    movement[key] = String(Math.round(Number(amount) * 100));
  }
  const change = mediationChangeSchema.safeParse({
    revision, movement: {
      ...movement,
      ...(movement.damagesCents !== undefined && { damagesCents: Number(movement.damagesCents) }),
      ...(movement.agreementCents !== undefined && { agreementCents: Number(movement.agreementCents) }),
    },
  });
  if (!change.success) return { error: "Revisa los campos, las fechas y la constancia del movimiento." };

  try {
    const response = await fetch(mediationApiUrl(settings.tenantId, `/${id.data}/movimientos`), {
      method: "POST", body: JSON.stringify(change.data),
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) {
      const issue = [400, 409].includes(response.status) ? await response.json().catch(() => null) : null;
      if (typeof issue?.message === "string") return { error: issue.message };
      if (response.status === 403) return { error: "Tu perfil no permite dar seguimiento." };
      if (response.status === 401) return { error: "Tu sesión venció. Vuelve a iniciar sesión." };
      return { error: "No se pudo guardar el movimiento." };
    }
  } catch {
    return { error: "Actualiza el expediente para confirmar si se guardó el movimiento." };
  }

  revalidatePath("/mediacion");
  redirect(`/mediacion?expediente=${id.data}&movimiento=1`);
}
