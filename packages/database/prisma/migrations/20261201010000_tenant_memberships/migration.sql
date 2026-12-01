-- CreateEnum
CREATE TYPE "TenantPermission" AS ENUM ('VEHICLE_CAPTURE_CREATE', 'VEHICLE_CAPTURE_READ');

-- CreateTable
CREATE TABLE "tenant_memberships" (
    "tenant_id" UUID NOT NULL,
    "issuer" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "permissions" "TenantPermission"[] DEFAULT ARRAY[]::"TenantPermission"[],

    CONSTRAINT "tenant_memberships_pkey" PRIMARY KEY ("tenant_id","issuer","subject")
);

-- AddForeignKey
ALTER TABLE "tenant_memberships" ADD CONSTRAINT "tenant_memberships_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
