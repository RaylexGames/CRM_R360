ALTER TYPE "CaseService" ADD VALUE 'MEDIATION';
ALTER TYPE "TenantPermission" ADD VALUE 'MEDIATION_CREATE';
ALTER TYPE "TenantPermission" ADD VALUE 'MEDIATION_READ';

CREATE TABLE "mediation_counters" (
    "tenant_id" UUID NOT NULL,
    "last_number" INTEGER NOT NULL,
    CONSTRAINT "mediation_counters_pkey" PRIMARY KEY ("tenant_id"),
    CONSTRAINT "mediation_counters_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "mediation" (
    "tenant_id" UUID NOT NULL,
    "case_id" UUID NOT NULL,
    "folio" INTEGER NOT NULL,
    "incident_number" TEXT NOT NULL,
    "insured_name" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "intake" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actor_issuer" TEXT NOT NULL,
    "actor_subject" TEXT NOT NULL,
    CONSTRAINT "mediation_pkey" PRIMARY KEY ("tenant_id", "case_id"),
    CONSTRAINT "mediation_tenant_id_case_id_fkey" FOREIGN KEY ("tenant_id", "case_id") REFERENCES "cases"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "mediation_tenant_id_folio_key" ON "mediation"("tenant_id", "folio");

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'r360_api') THEN
    GRANT SELECT, INSERT ON public.mediation TO r360_api;
    GRANT SELECT, INSERT, UPDATE ON public.mediation_counters TO r360_api;
  END IF;
END;
$$;
