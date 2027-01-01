import { z } from "zod";
import { vehicleManagementEntities } from "./vehicle-management.js";

const optionalText = (max: number) => z.string().trim().max(max).transform((value) => value || undefined).optional();
const optionalDate = z.union([z.iso.date(), z.literal("")]).transform((value) => value || undefined).optional();
const optionalEmail = z.union([z.email().max(254), z.literal("")]).transform((value) => value || undefined).optional();

const mediationVehicle = z.object({
  brand: optionalText(120),
  model: optionalText(120),
  kind: optionalText(120),
  plate: optionalText(10),
  vin: optionalText(17),
});

// MEDIACIÓN, filas 8–14, 29–33 y 37–38.
export const mediationIntakeSchema = z.object({
  incidentNumber: z.string().trim().min(1).max(30),
  incidentDate: optionalDate,
  claimFiledOn: optionalDate,
  referenceKey: optionalText(20),
  insuredName: z.string().trim().min(1).max(150),
  driverName: optionalText(150),
  insuredAddress: optionalText(250),
  insuredPhone: optionalText(15),
  driverPhone: optionalText(15),
  insuredEmail: optionalEmail,
  reporterName: optionalText(150),
  entity: z.enum(vehicleManagementEntities),
  municipality: optionalText(100),
  analysis: optionalText(4000),
  preliminaryOpinion: optionalText(4000),
  vehicle: mediationVehicle,
  thirdParty: z.object({
    name: optionalText(150),
    address: optionalText(250),
    phone: optionalText(15),
    email: optionalEmail,
    rfc: optionalText(13),
    curp: optionalText(18),
    vehicle: mediationVehicle,
  }),
});
export type MediationIntake = z.infer<typeof mediationIntakeSchema>;

export const mediationStages = ["abierto", "asignado", "conciliado", "con_vobo", "firmado", "registrado", "concluido", "sin_convenio"] as const;
export type MediationStage = (typeof mediationStages)[number];
const requiredText = (max: number) => z.string().trim().min(1).max(max);
const cents = z.number().int().nonnegative().max(99_999_999_999);
const revision = z.number().int().min(0).max(2_147_483_646);
export const mediationPaymentMethods = ["orden", "efectivo", "transferencia", "billete_de_deposito"] as const;

export const mediationMovementSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("asignar"), lawyer: requiredText(150), documents: optionalText(500), note: optionalText(500) }),
  z.strictObject({
    action: z.literal("conciliar"), date: z.iso.date(), identitiesChecked: z.enum(["si", "no"]),
    damagesCents: cents.optional(), note: requiredText(500), investigation: optionalText(120),
    courtCase: optionalText(120), originEntity: z.enum(vehicleManagementEntities).optional(),
    originMunicipality: optionalText(100), proceeding: optionalText(120),
  }),
  z.strictObject({
    action: z.literal("registrar_vobo"), date: z.iso.date(), sentOn: z.iso.date(),
    agreementCents: cents, method: z.enum(mediationPaymentMethods).optional(), note: optionalText(500),
  }).refine(({ date, sentOn }) => date >= sentOn),
  z.strictObject({ action: z.literal("registrar_firma"), date: z.iso.date(), supportId: z.uuid(), note: optionalText(500) }),
  z.strictObject({ action: z.literal("registrar_tsj"), date: z.iso.date(), reference: requiredText(120), supportId: z.uuid(), note: optionalText(500) }),
  z.strictObject({ action: z.literal("exceptuar_tsj"), note: requiredText(500) }),
  z.strictObject({
    action: z.literal("entregar"), date: z.iso.date(), criminalClosedOn: optionalDate,
    closure: requiredText(500),
  }),
  z.strictObject({ action: z.literal("cerrar_sin_convenio"), date: z.iso.date(), closure: requiredText(500) }),
]);

export type MediationMovement = z.infer<typeof mediationMovementSchema>;
type MediationAction = MediationMovement["action"];
const mediationTransitions = {
  abierto: { asignar: "asignado" },
  asignado: { conciliar: "conciliado" },
  conciliado: { registrar_vobo: "con_vobo", cerrar_sin_convenio: "sin_convenio" },
  con_vobo: { registrar_firma: "firmado", cerrar_sin_convenio: "sin_convenio" },
  firmado: { registrar_tsj: "registrado", exceptuar_tsj: "registrado" },
  registrado: { entregar: "concluido" },
  concluido: {},
  sin_convenio: {},
} as const satisfies Record<MediationStage, Partial<Record<MediationAction, MediationStage>>>;

export function mediationActions(stage: MediationStage) {
  return Object.keys(mediationTransitions[stage]) as MediationAction[];
}

export function mediationNextStage(stage: MediationStage, action: MediationAction) {
  const transitions: Partial<Record<MediationAction, MediationStage>> = mediationTransitions[stage];
  return transitions[action];
}

export const mediationChangeSchema = z.strictObject({ revision, movement: mediationMovementSchema });
const mediationEventSchema = z.object({ revision, date: z.iso.datetime(), ownAction: z.boolean(), movement: mediationMovementSchema });
const mediationFileSchema = z.object({ id: z.uuid(), name: z.string(), size: z.number().int().positive() });

const mediationRowSchema = z.object({
  caseId: z.uuid(), folio: z.number().int().positive(), createdAt: z.iso.datetime(),
  insuredName: z.string(), incidentNumber: z.string(), entity: z.string(), stage: z.enum(mediationStages).default("abierto"),
});
export const mediationReceiptSchema = mediationRowSchema.pick({ caseId: true, folio: true });
export const mediationCaseSchema = mediationRowSchema.extend({
  intake: mediationIntakeSchema, revision: revision.default(0), canOperate: z.boolean().default(false),
  events: z.array(mediationEventSchema).default([]), files: z.array(mediationFileSchema).default([]),
});
export const mediationCollectionSchema = z.object({
  canRead: z.boolean(), canCreate: z.boolean(),
  items: z.array(mediationRowSchema),
  nextBefore: z.number().int().positive().nullable(),
});
export const mediationSearchSchema = z.string().trim().min(2).max(150);
export const mediationFolio = (number: number) => "MED-" + String(number).padStart(6, "0");
export type MediationCollection = z.infer<typeof mediationCollectionSchema>;
export type MediationCase = z.infer<typeof mediationCaseSchema>;
