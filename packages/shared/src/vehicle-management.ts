import { z } from "zod";

// GESTORIA!A75:A86
export const vehicleProcedureTypes = [
  "Alta de vehículo  nuevo",
  "Alta de vehiculo usado",
  "Baja de placas General o cambio de entidad",
  "Baja de placas por robo",
  "Baja de placas por pérdida total",
  "Cambio de propietario",
  "Pago de tenencia",
  "Reposición de Tarjeta de circulación",
  "Renovación de Tarjeta de circulación",
  "Acta de extravío",
  "Renovación de placas",
  "Acompañamiento a dependencia de gobierno",
  "Certificación de tenencias",
  "Servicio a domicilio",
  "Pago de multas o infracciones",
] as const;

// GESTORIA!E75:E84
export const vehicleProcedureStates = [
  "Recibido",
  "Documentación completa",
  "Documentación Incompleta",
  "En proceso",
  "Pagado",
  "En revisión",
  "Listo",
  "Entregado",
  "Cancelado",
  "Facturado",
] as const;

// GESTORIA!C75:C106
export const vehicleManagementEntities = [
  "Aguascalientes",
  "Baja California",
  "Baja California Sur",
  "Campeche",
  "CDMX",
  "Chiapas",
  "Chihuahua",
  "Coahuila",
  "Colima",
  "Durango",
  "Estado de México",
  "Guanajuato",
  "Guerrero",
  "Hidalgo",
  "Jalisco",
  "Michoacán",
  "Morelos",
  "Nayarit",
  "Nuevo León",
  "Oaxaca",
  "Puebla",
  "Querétaro",
  "Quintana Roo",
  "San Luis Potosí",
  "Sinaloa",
  "Sonora",
  "Tabasco",
  "Tamaulipas",
  "Tlaxcala",
  "Veracruz",
  "Yucatán",
  "Zacatecas",
] as const;

export const vehicleManagementPaymentSources = ["cliente corporativo", "fondo", "usuario", "financiado"] as const;
export const vehicleManagementClientTypeSchema = z.enum(["fisica", "moral"]);
export type VehicleManagementClientType = z.infer<typeof vehicleManagementClientTypeSchema>;

// La hoja solo marca como obligatorio el VIN y como opcional la placa entre estos campos.
const optionalText = (max: number) => z.string().trim().max(max).transform((value) => value || undefined).optional();

// GESTORIA!A12:D12, A20:C21 y A28:A34.
export const vehicleManagementPhoneSchema = z.string().trim().regex(/^[0-9]{10}$/)
  .refine((phone) => !/^([0-9])\1{9}$/.test(phone), "Escribe un teléfono de 10 dígitos distinto de un número de relleno.");
export const vehicleManagementProceduresSchema = z.array(z.enum(vehicleProcedureTypes)).min(1).max(6);
export const vehicleManagementVehicleSchema = z.object({
  vin: z.string().trim().min(1),
  plate: z.string().trim().optional(),
  brand: optionalText(120),
  model: optionalText(120),
  year: z.union([z.literal(""), z.string().regex(/^[0-9]{4}$/)]).transform((value) => value || undefined).optional(),
  ownerName: optionalText(250),
});

const clientCurpSchema = z.string().trim().toUpperCase()
  .regex(/^[A-Z]{4}[0-9]{6}[HM][A-Z]{5}[A-Z0-9][0-9]$/, "Revisa el formato de la CURP.");
const clientRfcSchema = z.string().trim().toUpperCase()
  .regex(/^[A-ZÑ&]{3}[0-9]{6}[A-Z0-9]{3}$/, "Escribe el RFC de 12 caracteres de la persona moral.");

// El tipo puede omitirse para admitir las capturas y los clientes de API anteriores.
export const vehicleManagementCaptureSchema = z.object({
  clientName: z.string().trim().min(1, "Escribe el nombre del cliente.").max(250),
  clientType: vehicleManagementClientTypeSchema.optional(),
  clientCurp: clientCurpSchema.optional(),
  clientRfc: clientRfcSchema.optional(),
  reporterPhone: vehicleManagementPhoneSchema,
  reporterName: optionalText(250),
  reporterEmail: z.union([z.literal(""), z.email().max(254)]).transform((value) => value || undefined).optional(),
  paymentSource: z.enum(vehicleManagementPaymentSources).optional(),
  notes: optionalText(4_000),
  vehicle: vehicleManagementVehicleSchema,
  entity: z.enum(vehicleManagementEntities),
  municipality: optionalText(100),
  procedures: vehicleManagementProceduresSchema,
}).refine(({ clientType, clientCurp }) => clientType === "fisica" ? !!clientCurp : !clientCurp, {
  path: ["clientCurp"], message: "La CURP corresponde a la persona física.",
}).refine(({ clientType, clientRfc }) => clientType === "moral" ? !!clientRfc : !clientRfc, {
  path: ["clientRfc"], message: "El RFC corresponde a la persona moral.",
});

export type VehicleManagementCapture = z.input<typeof vehicleManagementCaptureSchema>;

export const vehicleManagementFolioSchema = z.string().regex(/^GV-[0-9]{4}-[0-9]{7,10}$/);
export const vehicleManagementReferenceSchema = z.string().trim().toUpperCase()
  .pipe(z.union([vehicleManagementFolioSchema, z.uuid()]));
export const vehicleManagementSearchTextSchema = z.string().trim().min(2).max(120);
export const vehicleManagementOpeningDateSchema = z.iso.date().refine((date) => !date.startsWith("0000-"));
export const vehicleManagementSearchSectionSchema = z.enum(["todos", "cliente", "vehiculo", "tramite"]);
export type VehicleManagementSearchSection = z.infer<typeof vehicleManagementSearchSectionSchema>;

export const vehicleManagementTraySchema = z.enum(["mis", "comun", "revision"]);

// GESTORIA!A38:A46 y B37:E37.
export const vehicleDocumentKinds = [
  "factura", "carta_factura", "pedimento", "identificacion", "domicilio",
  "tarjeta_circulacion", "tenencia", "contrato_venta", "otros",
] as const;
export const vehicleDocumentReceiptSchema = z.strictObject({
  kind: z.enum(vehicleDocumentKinds),
  status: z.enum(["original", "copia", "sin_entregar", "observacion"]),
  notes: z.string().trim().max(500),
}).refine(({ kind, status, notes }) => status !== "observacion" || (kind === "factura" && notes.length > 0), {
  path: ["notes"], message: "Escribe la observación de la factura.",
}).refine(({ kind, status, notes }) => status === "sin_entregar" ||
  (kind !== "identificacion" && kind !== "tenencia") || notes.length > 0, {
  path: ["notes"], message: "Indica el documento recibido o los años de tenencia en observaciones.",
});
export const vehicleDocumentChecklistSchema = z.array(vehicleDocumentReceiptSchema).max(vehicleDocumentKinds.length)
  .refine((entries) => new Set(entries.map(({ kind }) => kind)).size === entries.length,
    "Cada tipo de documento debe aparecer una sola vez.");
export type VehicleDocumentReceipt = z.infer<typeof vehicleDocumentReceiptSchema>;

export const vehicleManagementCapturePageSchema = z.object({
  items: z.array(z.object({
    caseId: z.uuid(),
    folio: vehicleManagementFolioSchema.optional(),
    review: z.literal(true).optional(),
    closed: z.literal(true).optional(),
    clientName: z.string().nullable(),
    vehicle: z.object({ vin: z.string(), plate: z.string().nullable(), vinCount: z.number().int().positive() }).optional(),
    entity: z.string(),
    municipality: z.string().optional(),
    procedures: z.array(z.string()),
    createdAt: z.iso.datetime(),
    revision: z.number().int().nonnegative(),
  })),
  nextCursor: z.uuid().nullable(),
  canReview: z.literal(true).optional(),
});

export type VehicleManagementCapturePage = z.infer<typeof vehicleManagementCapturePageSchema>;

const dashboardCount = z.number().int().nonnegative().nullable();
export const vehicleManagementDashboardSchema = z.object({
  canCreate: z.boolean(),
  canRead: z.boolean(),
  counts: z.object({ own: dashboardCount, available: dashboardCount, review: dashboardCount }),
  recent: vehicleManagementCapturePageSchema.shape.items,
});
export type VehicleManagementDashboard = z.infer<typeof vehicleManagementDashboardSchema>;

export const vehicleManagementAssignmentHistorySchema = z.array(z.object({
  action: z.enum(["CLAIMED", "RELEASED"]),
  date: z.iso.datetime(),
  ownAction: z.boolean(),
  reason: z.string().nullable(),
}));

export type VehicleManagementAssignmentHistory = z.infer<typeof vehicleManagementAssignmentHistorySchema>;
