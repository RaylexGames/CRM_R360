ALTER TYPE "TenantPermission" ADD VALUE 'AUTOMOTIVE_ASSISTANCE_COORDINATE';
ALTER TYPE "TenantPermission" ADD VALUE 'AUTOMOTIVE_ASSISTANCE_APPROVE';
ALTER TYPE "TenantPermission" ADD VALUE 'MEDIATION_OPERATE';

ALTER TABLE "mediation"
    ADD COLUMN "stage" TEXT NOT NULL DEFAULT 'abierto',
    ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "mediation_events" (
    "tenant_id" UUID NOT NULL,
    "case_id" UUID NOT NULL,
    "revision" INTEGER NOT NULL,
    "actor_issuer" TEXT NOT NULL,
    "actor_subject" TEXT NOT NULL,
    "movement" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "mediation_events_pkey" PRIMARY KEY ("tenant_id", "case_id", "revision"),
    CONSTRAINT "mediation_events_tenant_id_case_id_fkey" FOREIGN KEY ("tenant_id", "case_id") REFERENCES "mediation"("tenant_id", "case_id") ON DELETE CASCADE ON UPDATE CASCADE
);

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'r360_api') THEN
    GRANT UPDATE (stage, revision) ON public.mediation TO r360_api;
    GRANT SELECT, INSERT ON public.mediation_events TO r360_api;
  END IF;
END;
$$;

CREATE TABLE "case_evidence" (
    "tenant_id" UUID NOT NULL,
    "case_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "media_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "content" BYTEA NOT NULL,
    "actor_issuer" TEXT NOT NULL,
    "actor_subject" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "case_evidence_pkey" PRIMARY KEY ("tenant_id", "case_id", "id"),
    CONSTRAINT "case_evidence_tenant_id_case_id_fkey" FOREIGN KEY ("tenant_id", "case_id") REFERENCES "cases"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'r360_api') THEN
    GRANT SELECT, INSERT ON public.case_evidence TO r360_api;
  END IF;
END;
$$;
