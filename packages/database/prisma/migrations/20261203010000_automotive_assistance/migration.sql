ALTER TYPE "CaseService" ADD VALUE 'AUTOMOTIVE_ASSISTANCE';
ALTER TYPE "TenantPermission" ADD VALUE 'AUTOMOTIVE_ASSISTANCE_READ';
ALTER TYPE "TenantPermission" ADD VALUE 'AUTOMOTIVE_ASSISTANCE_CREATE';
ALTER TYPE "TenantPermission" ADD VALUE 'AUTOMOTIVE_ASSISTANCE_OPERATE';

CREATE TABLE "automotive_assistance_counters" (
    "tenant_id" UUID NOT NULL,
    "last_number" INTEGER NOT NULL,
    CONSTRAINT "automotive_assistance_counters_pkey" PRIMARY KEY ("tenant_id"),
    CONSTRAINT "automotive_assistance_counters_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "automotive_assistance" (
    "tenant_id" UUID NOT NULL,
    "case_id" UUID NOT NULL,
    "folio" INTEGER NOT NULL,
    "account" TEXT NOT NULL,
    "incident_number" TEXT NOT NULL,
    "policy_number" TEXT,
    "entity" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "stage" TEXT NOT NULL DEFAULT 'recibido',
    "detention" TEXT NOT NULL,
    "lawyer" TEXT,
    "intake" JSONB NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "creation_fingerprint" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "automotive_assistance_pkey" PRIMARY KEY ("tenant_id", "case_id"),
    CONSTRAINT "automotive_assistance_tenant_id_case_id_fkey" FOREIGN KEY ("tenant_id", "case_id") REFERENCES "cases"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "automotive_assistance_tenant_id_folio_key" ON "automotive_assistance"("tenant_id", "folio");
CREATE INDEX "automotive_assistance_tenant_id_incident_number_folio_idx" ON "automotive_assistance"("tenant_id", "incident_number", "folio");
CREATE INDEX "automotive_assistance_tenant_id_policy_number_folio_idx" ON "automotive_assistance"("tenant_id", "policy_number", "folio");

CREATE TABLE "automotive_assistance_events" (
    "tenant_id" UUID NOT NULL,
    "case_id" UUID NOT NULL,
    "revision" INTEGER NOT NULL,
    "actor_issuer" TEXT NOT NULL,
    "actor_subject" TEXT NOT NULL,
    "movement" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "automotive_assistance_events_pkey" PRIMARY KEY ("tenant_id", "case_id", "revision"),
    CONSTRAINT "automotive_assistance_events_tenant_id_case_id_fkey" FOREIGN KEY ("tenant_id", "case_id") REFERENCES "automotive_assistance"("tenant_id", "case_id") ON DELETE CASCADE ON UPDATE CASCADE
);

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'r360_api') THEN
    GRANT SELECT, INSERT ON public.automotive_assistance_events TO r360_api;
    GRANT SELECT, INSERT, UPDATE ON public.automotive_assistance, public.automotive_assistance_counters TO r360_api;
  END IF;
END;
$$;
