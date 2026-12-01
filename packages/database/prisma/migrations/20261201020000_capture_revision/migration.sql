-- AlterEnum
ALTER TYPE "TenantPermission" ADD VALUE 'VEHICLE_CAPTURE_EDIT';

-- AlterTable
ALTER TABLE "vehicle_management_captures" ADD COLUMN     "creation_fingerprint" TEXT,
ADD COLUMN     "revision" INTEGER NOT NULL DEFAULT 0;
