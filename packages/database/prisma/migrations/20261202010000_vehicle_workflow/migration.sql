BEGIN;

ALTER TYPE "TenantPermission" ADD VALUE 'VEHICLE_CAPTURE_REVIEW';
ALTER TYPE "TenantPermission" ADD VALUE 'VEHICLE_CAPTURE_CLOSE';

ALTER TABLE public.vehicle_management_captures
  ADD COLUMN procedure_stages JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN awaiting_review BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN closed_at TIMESTAMPTZ(3),
  ADD CONSTRAINT vehicle_procedure_stages_array CHECK (jsonb_typeof(procedure_stages) = 'array');

CREATE INDEX vehicle_management_captures_tenant_id_awaiting_review_idx
  ON public.vehicle_management_captures (tenant_id, awaiting_review);

CREATE TABLE public.vehicle_operation_events (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL,
  case_id UUID NOT NULL,
  actor_issuer TEXT NOT NULL,
  actor_subject TEXT NOT NULL,
  revision INTEGER NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT vehicle_operation_events_tenant_id_case_id_fkey
    FOREIGN KEY (tenant_id, case_id) REFERENCES public.vehicle_management_captures (tenant_id, case_id)
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX vehicle_operation_events_tenant_id_case_id_revision_key
  ON public.vehicle_operation_events (tenant_id, case_id, revision);

CREATE TABLE public.vehicle_operation_files (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL,
  case_id UUID NOT NULL,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  media_type TEXT NOT NULL,
  size INTEGER NOT NULL,
  content BYTEA NOT NULL,
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT vehicle_operation_file_size CHECK (size = octet_length(content) AND size BETWEEN 1 AND 5242880),
  CONSTRAINT vehicle_operation_files_tenant_id_case_id_fkey
    FOREIGN KEY (tenant_id, case_id) REFERENCES public.vehicle_management_captures (tenant_id, case_id)
    ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX vehicle_operation_files_tenant_id_case_id_idx ON public.vehicle_operation_files (tenant_id, case_id);

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'r360_api') THEN
    GRANT SELECT, INSERT ON public.vehicle_operation_events, public.vehicle_operation_files TO r360_api;
  END IF;
END;
$$;

COMMIT;
