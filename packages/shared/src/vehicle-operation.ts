import { z } from "zod";
import { vehicleDocumentKinds } from "./vehicle-management.js";

export const procedureStages = [
  "Recibido", "Documentación Incompleta", "Documentación completa", "En proceso",
  "En revisión", "Listo", "Entregado", "Cancelado",
] as const;
export type ProcedureStage = (typeof procedureStages)[number];

export const procedureTransitions = {
  "Recibido": ["Documentación Incompleta", "Documentación completa", "Cancelado"],
  "Documentación Incompleta": ["Documentación completa", "Cancelado"],
  "Documentación completa": ["Documentación Incompleta", "En proceso", "Cancelado"],
  "En proceso": ["Documentación Incompleta", "En revisión", "Cancelado"],
  "En revisión": ["En proceso", "Documentación Incompleta", "Listo", "Cancelado"],
  "Listo": ["Entregado", "En revisión", "Cancelado"],
  "Entregado": [],
  "Cancelado": [],
} as const satisfies Record<ProcedureStage, readonly ProcedureStage[]>;

export const expenseKinds = ["derechos", "honorarios", "anticipo", "pago", "factura", "saldo"] as const;
export const attachmentKinds = [...vehicleDocumentKinds, "deposito", "resultado", "entrega", "factura_servicio"] as const;
export const maxVehicleFileBytes = 5 * 1024 * 1024;
export const vehicleRevisionSchema = z.number().int().min(0).max(2_147_483_646);
const note = z.string().trim().min(1).max(500);
const optionalId = z.uuid().optional();
const reference = z.string().trim().max(120);
const cents = z.number().int().nonnegative().max(99_999_999_999);
const billing = {
  date: z.iso.date(), invoice: reference.min(1), baseCents: cents, taxCents: cents,
  paidOn: z.iso.date().optional(), attachmentId: optionalId,
};
const expense = z.strictObject({
  action: z.literal("movimiento"),
  kind: z.enum(expenseKinds),
  amountCents: cents,
  date: z.iso.date(),
  method: reference.optional(),
  reference: reference.optional(),
  attachmentId: optionalId,
});
export const vehicleOperationActionSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("estado"),
    index: z.number().int().min(0).max(5),
    stage: z.enum(procedureStages),
    note,
    attachmentId: optionalId,
  }),
  expense,
  z.strictObject({
    action: z.literal("comprobar_derechos"), date: z.iso.date(), method: z.enum(["efectivo", "transferencia"]),
    deliveredCents: cents.min(1), justifiedCents: cents, returnedCents: cents,
    reference: reference.optional(), attachmentId: optionalId,
  }),
  z.strictObject({ action: z.literal("factura_cliente"), ...billing }).refine(({ date, paidOn }) => !paidOn || paidOn >= date),
  z.strictObject({
    action: z.literal("honorarios_proveedor"), provider: z.string().trim().min(1).max(150), ...billing,
  }).refine(({ date, paidOn }) => !paidOn || paidOn >= date),
  z.strictObject({
    action: z.literal("actualizar_comprobacion"), entryId: z.uuid(), date: z.iso.date(),
    justifiedCents: cents, returnedCents: cents, attachmentId: optionalId,
  }),
  z.strictObject({ action: z.literal("registrar_pago_factura"), entryId: z.uuid(), date: z.iso.date(), attachmentId: optionalId }),
  z.strictObject({ action: z.literal("concluir"), note }),
  z.strictObject({ action: z.literal("reabrir"), note, index: z.number().int().min(0).max(5).optional() }),
]);
export type VehicleOperationAction = z.infer<typeof vehicleOperationActionSchema>;
export const vehicleAttachmentInputSchema = z.strictObject({
  revision: z.string().regex(/^\d{1,10}$/).transform(Number).pipe(vehicleRevisionSchema),
  kind: z.enum(attachmentKinds),
});

const fileSchema = z.object({ id: z.uuid(), kind: z.enum(attachmentKinds), name: z.string(), size: z.number(), date: z.iso.datetime() });
const attachmentEventSchema = z.object({
  action: z.literal("archivo"), kind: z.enum(attachmentKinds), attachmentId: z.uuid(), name: z.string(),
});
export const vehicleOperationEventSchema = z.object({
  id: z.string(),
  date: z.iso.datetime(),
  ownAction: z.boolean(),
  data: z.union([vehicleOperationActionSchema, attachmentEventSchema]),
});
export const vehicleOperationHistorySchema = z.object({
  events: z.array(vehicleOperationEventSchema),
  nextBefore: z.number().int().positive().nullable(),
});
export const vehicleOperationSchema = z.object({
  revision: vehicleRevisionSchema,
  folio: z.string(),
  entity: z.string(),
  closedAt: z.iso.datetime().nullable(),
  procedures: z.array(z.object({ name: z.string(), stage: z.enum(procedureStages) })),
  files: z.array(fileSchema),
  ...vehicleOperationHistorySchema.shape,
  reportedBalanceCents: z.number().int().nonnegative().nullable(),
  canWork: z.boolean(),
  canReview: z.boolean(),
  canClose: z.boolean(),
});
export type VehicleOperation = z.infer<typeof vehicleOperationSchema>;

export function vehicleTransitionRequiresReview(from: ProcedureStage, to: ProcedureStage) {
  return from === "En revisión" || to === "Cancelado";
}

export function vehicleTransitionEvidence(to: ProcedureStage) {
  if (to === "En revisión") return "resultado";
  if (to === "Entregado") return "entrega";
  return undefined;
}
