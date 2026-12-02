import { z } from "zod";

export const healthResponseSchema = z.object({
  status: z.enum(["ok", "unavailable"]),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export {
  vehicleDocumentChecklistSchema,
  vehicleDocumentKinds,
  type VehicleDocumentReceipt,
  vehicleManagementCaptureSchema,
  vehicleManagementAssignmentHistorySchema,
  type VehicleManagementAssignmentHistory,
  vehicleManagementCapturePageSchema,
  type VehicleManagementCapturePage,
  type VehicleManagementCapture,
  vehicleManagementEntities,
  vehicleManagementPaymentSources,
  vehicleManagementPhoneSchema,
  vehicleManagementProceduresSchema,
  vehicleManagementReferenceSchema,
  vehicleManagementTraySchema,
  vehicleManagementVehicleSchema,
  vehicleProcedureStates,
  vehicleProcedureTypes,
} from "./vehicle-management.js";
