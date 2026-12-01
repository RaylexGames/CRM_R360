-- CreateEnum
CREATE TYPE "CaseService" AS ENUM ('VEHICLE_MANAGEMENT');

-- CreateTable
CREATE TABLE "cases" (
    "tenant_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "service" "CaseService" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cases_pkey" PRIMARY KEY ("tenant_id","id")
);

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
