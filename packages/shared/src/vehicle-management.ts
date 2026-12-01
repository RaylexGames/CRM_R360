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

export const vehicleManagementPaymentSources = ["cliente corporativo", "fondo", "usuario"] as const;

// La hoja solo marca como obligatorio el VIN y como opcional la placa entre estos campos.
const optionalText = (max: number) => z.string().trim().max(max).transform((value) => value || undefined).optional();

// GESTORIA!A12:D12, A20:C21 y A28:A34.
export const vehicleManagementPhoneSchema = z.string().trim().regex(/^[0-9]{10}$/);
export const vehicleManagementProceduresSchema = z.array(z.enum(vehicleProcedureTypes)).min(1).max(6);
export const vehicleManagementVehicleSchema = z.object({
  vin: z.string().trim().min(1),
  plate: z.string().trim().optional(),
  brand: optionalText(120),
  model: optionalText(120),
  year: z.union([z.literal(""), z.string().regex(/^[0-9]{4}$/)]).transform((value) => value || undefined).optional(),
  ownerName: optionalText(250),
});

// Primera captura de persona física. El catálogo de personas morales tiene su propio recorrido.
export const vehicleManagementCaptureSchema = z.object({
  clientName: z.string().trim().min(1, "Escribe el nombre del cliente.").max(250),
  reporterPhone: vehicleManagementPhoneSchema,
  reporterName: optionalText(250),
  reporterEmail: z.union([z.literal(""), z.email().max(254)]).transform((value) => value || undefined).optional(),
  paymentSource: z.enum(vehicleManagementPaymentSources).optional(),
  notes: optionalText(4_000),
  vehicle: vehicleManagementVehicleSchema,
  entity: z.enum(vehicleManagementEntities),
  procedures: vehicleManagementProceduresSchema,
});

export type VehicleManagementCapture = z.input<typeof vehicleManagementCaptureSchema>;

export const vehicleManagementCapturePageSchema = z.object({
  items: z.array(z.object({
    caseId: z.uuid(),
    clientName: z.string().nullable(),
    entity: z.string(),
    procedures: z.array(z.string()),
    createdAt: z.iso.datetime(),
    revision: z.number().int().nonnegative(),
  })),
  nextCursor: z.uuid().nullable(),
});

export type VehicleManagementCapturePage = z.infer<typeof vehicleManagementCapturePageSchema>;

export const vehicleManagementAssignmentHistorySchema = z.array(z.object({
  action: z.enum(["CLAIMED", "RELEASED"]),
  date: z.iso.datetime(),
  ownAction: z.boolean(),
  reason: z.string().nullable(),
}));

export type VehicleManagementAssignmentHistory = z.infer<typeof vehicleManagementAssignmentHistorySchema>;
