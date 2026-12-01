-- CreateTable
CREATE TABLE "vehicle_management_captures" (
    "tenant_id" UUID NOT NULL,
    "case_id" UUID NOT NULL,
    "client_name" TEXT NOT NULL,
    "reporter_phone" TEXT NOT NULL,
    "vin" TEXT NOT NULL,
    "plate" TEXT,
    "entity" TEXT NOT NULL,
    "procedures" TEXT[],

    CONSTRAINT "vehicle_management_captures_pkey" PRIMARY KEY ("tenant_id","case_id")
);

-- AddForeignKey
ALTER TABLE "vehicle_management_captures" ADD CONSTRAINT "vehicle_management_captures_tenant_id_case_id_fkey" FOREIGN KEY ("tenant_id", "case_id") REFERENCES "cases"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
