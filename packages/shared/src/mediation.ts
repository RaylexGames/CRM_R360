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

const mediationRowSchema = z.object({
  caseId: z.uuid(), folio: z.number().int().positive(), createdAt: z.iso.datetime(),
  insuredName: z.string(), incidentNumber: z.string(), entity: z.string(),
});
export const mediationReceiptSchema = mediationRowSchema.pick({ caseId: true, folio: true });
export const mediationCaseSchema = mediationRowSchema.extend({ intake: mediationIntakeSchema });
export const mediationCollectionSchema = z.object({
  canRead: z.boolean(), canCreate: z.boolean(),
  items: z.array(mediationRowSchema),
  nextBefore: z.number().int().positive().nullable(),
});
export const mediationSearchSchema = z.string().trim().min(2).max(150);
export const mediationFolio = (number: number) => "MED-" + String(number).padStart(6, "0");
export type MediationCollection = z.infer<typeof mediationCollectionSchema>;
export type MediationCase = z.infer<typeof mediationCaseSchema>;
