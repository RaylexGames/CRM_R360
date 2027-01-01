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
  vehicleManagementDashboardSchema,
  type VehicleManagementDashboard,
  type VehicleManagementCapturePage,
  type VehicleManagementCapture,
  vehicleManagementEntities,
  vehicleManagementClientTypeSchema,
  type VehicleManagementClientType,
  vehicleManagementPaymentSources,
  vehicleManagementPhoneSchema,
  vehicleManagementProceduresSchema,
  vehicleManagementReferenceSchema,
  vehicleManagementSearchTextSchema,
  vehicleManagementOpeningDateSchema,
  vehicleManagementSearchSectionSchema,
  type VehicleManagementSearchSection,
  vehicleManagementTraySchema,
  vehicleManagementVehicleSchema,
  vehicleProcedureStates,
  vehicleProcedureTypes,
} from "./vehicle-management.js";

export {
  attachmentKinds,
  expenseKinds,
  maxVehicleFileBytes,
  procedureStages,
  procedureTransitions,
  vehicleAttachmentInputSchema,
  vehicleOperationActionSchema,
  vehicleOperationHistorySchema,
  vehicleOperationSchema,
  vehicleRevisionSchema,
  vehicleTransitionEvidence,
  vehicleTransitionRequiresReview,
  type ProcedureStage,
  type VehicleOperation,
  type VehicleOperationAction,
} from "./vehicle-operation.js";

export * from "./automotive-assistance.js";

export * from "./mediation.js";
