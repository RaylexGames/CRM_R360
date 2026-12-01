-- CreateEnum
CREATE TYPE "VehicleCaptureAssignmentAction" AS ENUM ('CLAIMED', 'RELEASED');

-- AlterTable
ALTER TABLE "vehicle_management_captures" ADD COLUMN     "owner_issuer" TEXT,
ADD COLUMN     "owner_subject" TEXT;

-- CreateTable
CREATE TABLE "vehicle_capture_assignment_events" (
    "id" BIGSERIAL NOT NULL,
    "tenant_id" UUID NOT NULL,
    "case_id" UUID NOT NULL,
    "actor_issuer" TEXT NOT NULL,
    "actor_subject" TEXT NOT NULL,
    "action" "VehicleCaptureAssignmentAction" NOT NULL,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vehicle_capture_assignment_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "vehicle_capture_assignment_events_tenant_id_case_id_id_idx" ON "vehicle_capture_assignment_events"("tenant_id", "case_id", "id");

-- AddForeignKey
ALTER TABLE "vehicle_capture_assignment_events" ADD CONSTRAINT "vehicle_capture_assignment_events_tenant_id_case_id_fkey" FOREIGN KEY ("tenant_id", "case_id") REFERENCES "vehicle_management_captures"("tenant_id", "case_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Una captura tiene un responsable completo o está en la bandeja común.
ALTER TABLE "vehicle_management_captures" ADD CONSTRAINT "vehicle_capture_owner_pair"
CHECK (("owner_issuer" IS NULL) = ("owner_subject" IS NULL));
