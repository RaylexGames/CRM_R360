import { z } from "zod";
import { vehicleManagementEntities } from "./vehicle-management.js";

export const assistanceModes = ["presencial", "cita"] as const;
export const assistanceDetentions = ["por_confirmar", "sin_detencion", "detenida", "liberada"] as const;
export const assistanceStages = ["recibido", "asignado", "aceptado", "en_traslado", "arribo", "contacto", "tramite", "en_revision", "concluido"] as const;

const requiredText = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) => z.string().trim().max(max).transform((value) => value || undefined).optional();
const phone = z.string().trim().max(15).regex(/^(?:\+?[0-9 ()-]+)?$/)
  .refine((value) => !value || value.replace(/\D/g, "").length >= 7)
  .transform((value) => value || undefined).optional();

// Recepción del procedimiento, VIDEO 1 DETALLE EXPEDIENTE y PLANTILLA 2.
export const assistanceIntakeSchema = z.strictObject({
  account: requiredText(150),
  incidentNumber: requiredText(30).transform((value) => value.toUpperCase()),
  policyNumber: optionalText(30).transform((value) => value?.toUpperCase()),
  insuredName: requiredText(150),
  insuredPhone: phone,
  driverName: optionalText(150),
  driverPhone: phone,
  adjusterName: optionalText(150),
  adjusterPhone: phone,
  mode: z.enum(assistanceModes),
  description: requiredText(2_000),
  entity: z.enum(vehicleManagementEntities),
  municipality: optionalText(100),
  location: optionalText(250),
  plate: optionalText(10),
  vehicle: optionalText(150),
  detention: z.enum(["por_confirmar", "sin_detencion", "detenida"]),
  detentionLocation: optionalText(250),
});

export const assistanceClosureOutcomes = ["resuelto", "sin_continuidad", "otro"] as const;

export const assistanceMovementSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("asignar"), lawyer: requiredText(150), note: optionalText(500) }),
  z.strictObject({ action: z.literal("aceptar"), note: optionalText(500) }),
  z.strictObject({ action: z.literal("salir"), note: optionalText(500) }),
  z.strictObject({ action: z.literal("arribar"), note: optionalText(500) }),
  z.strictObject({ action: z.literal("contactar"), note: requiredText(500) }),
  z.strictObject({ action: z.literal("registrar_detencion"), note: requiredText(500) }),
  z.strictObject({ action: z.literal("monitorear_detencion"), note: requiredText(500) }),
  z.strictObject({ action: z.literal("registrar_liberacion"), note: requiredText(500) }),
  z.strictObject({ action: z.literal("turnar"), coordinator: requiredText(150), note: requiredText(500) }),
  z.strictObject({ action: z.literal("registrar_actuacion"), performedOn: z.iso.date(), note: requiredText(500) }),
  z.strictObject({
    action: z.literal("solicitar_cierre"), outcome: z.enum(assistanceClosureOutcomes),
    concludedOn: z.iso.date(), reason: requiredText(150), supportId: z.uuid(), note: requiredText(500),
  }),
  z.strictObject({ action: z.literal("devolver_cierre"), note: requiredText(500) }),
  z.strictObject({ action: z.literal("aprobar_cierre"), note: requiredText(500) }),
]);

export const assistanceRevisionSchema = z.number().int().min(0).max(2_147_483_646);
export const assistanceReferenceSchema = requiredText(36).transform((value) => value.toUpperCase());
export const assistanceChangeSchema = z.strictObject({ revision: assistanceRevisionSchema, movement: assistanceMovementSchema });

const assistanceSummarySchema = z.object({
  caseId: z.uuid(),
  folio: z.number().int().positive(),
  createdAt: z.iso.datetime(),
  account: requiredText(150),
  incidentNumber: requiredText(30),
  entity: z.enum(vehicleManagementEntities),
  mode: z.enum(assistanceModes),
  stage: z.enum(assistanceStages),
  detention: z.enum(assistanceDetentions),
});
export const assistanceCollectionSchema = z.object({
  canRead: z.boolean(), canCreate: z.boolean(), canOperate: z.boolean(),
  items: z.array(assistanceSummarySchema),
  nextBefore: z.number().int().positive().nullable(),
});
export const assistanceReceiptSchema = assistanceSummarySchema.pick({ caseId: true, folio: true });

const assistanceEventSchema = z.object({
  revision: assistanceRevisionSchema,
  date: z.iso.datetime(),
  ownAction: z.boolean(),
  movement: z.union([z.object({ action: z.literal("recibir") }), assistanceMovementSchema]),
});

export const assistanceFileSchema = z.object({ id: z.uuid(), name: z.string(), size: z.number().int().positive() });

export const assistanceDetailSchema = assistanceSummarySchema.extend({
  intake: assistanceIntakeSchema,
  revision: assistanceRevisionSchema,
  lawyer: z.string().nullable(),
  canCoordinate: z.boolean().default(false),
  canApprove: z.boolean().default(false),
  files: z.array(assistanceFileSchema).default([]),
  events: z.array(assistanceEventSchema),
  nextEventBefore: assistanceRevisionSchema.nullable(),
});

export type AssistanceIntake = z.infer<typeof assistanceIntakeSchema>;
export type AssistanceMovement = z.infer<typeof assistanceMovementSchema>;
export type AssistanceCollection = z.infer<typeof assistanceCollectionSchema>;
export type AssistanceDetail = z.infer<typeof assistanceDetailSchema>;

export function assistanceActionRole(action: AssistanceMovement["action"]) {
  if (action === "aprobar_cierre" || action === "devolver_cierre") return "review";
  if (action === "registrar_actuacion" || action === "solicitar_cierre") return "coordinate";
  return "operate";
}

type Situation = Pick<AssistanceDetail, "stage" | "mode" | "detention">;

export function assistanceAvailableActions({ stage, mode, detention }: Situation): AssistanceMovement["action"][] {
  if (stage === "tramite") return ["registrar_actuacion", "solicitar_cierre"];
  if (stage === "en_revision") return ["aprobar_cierre", "devolver_cierre"];
  if (stage === "concluido") return [];
  const actions: AssistanceMovement["action"][] = [];
  if (stage === "recibido") actions.push("asignar");
  if (stage === "asignado") actions.push("aceptar");
  if (stage === "aceptado") actions.push(mode === "presencial" ? "salir" : "contactar");
  if (stage === "en_traslado") actions.push("arribar");
  if (stage === "arribo") actions.push("contactar");
  if (detention === "detenida") actions.push("monitorear_detencion", "registrar_liberacion");
  if (detention === "por_confirmar" || detention === "sin_detencion") actions.push("registrar_detencion");
  if (stage === "contacto" && detention !== "detenida") actions.push("turnar");
  return actions;
}
