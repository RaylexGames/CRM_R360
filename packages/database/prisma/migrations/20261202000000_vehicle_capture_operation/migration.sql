BEGIN;

ALTER TABLE public.vehicle_management_captures
  ADD COLUMN folio TEXT NOT NULL DEFAULT '',
  ADD COLUMN documents JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN documents_updated_at TIMESTAMPTZ(3),
  ADD CONSTRAINT vehicle_capture_documents_array CHECK (jsonb_typeof(documents) = 'array');

CREATE TABLE public.vehicle_management_folio_counters (
  tenant_id UUID NOT NULL,
  year INTEGER NOT NULL,
  last_number INTEGER NOT NULL CHECK (last_number > 0),
  CONSTRAINT vehicle_management_folio_counters_pkey PRIMARY KEY (tenant_id, year),
  CONSTRAINT vehicle_management_folio_counters_tenant_id_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE ON UPDATE CASCADE
);

WITH captures AS (
  SELECT capture.tenant_id, capture.case_id, original.created_at,
         extract(year FROM original.created_at AT TIME ZONE 'America/Mexico_City')::integer AS year
  FROM public.vehicle_management_captures AS capture
  JOIN public.cases AS original
    ON (original.tenant_id, original.id) = (capture.tenant_id, capture.case_id)
), ranked AS (
  SELECT tenant_id, case_id, year,
         row_number() OVER (PARTITION BY tenant_id, year ORDER BY created_at, case_id) AS number
  FROM captures
)
UPDATE public.vehicle_management_captures AS capture
SET folio = 'GV-' || ranked.year || '-' || lpad(ranked.number::text, greatest(7, length(ranked.number::text)), '0')
FROM ranked
WHERE (capture.tenant_id, capture.case_id) = (ranked.tenant_id, ranked.case_id);

INSERT INTO public.vehicle_management_folio_counters (tenant_id, year, last_number)
SELECT capture.tenant_id,
       extract(year FROM original.created_at AT TIME ZONE 'America/Mexico_City')::integer,
       count(*)::integer
FROM public.vehicle_management_captures AS capture
JOIN public.cases AS original
  ON (original.tenant_id, original.id) = (capture.tenant_id, capture.case_id)
GROUP BY 1, 2;

CREATE UNIQUE INDEX "vehicle_management_captures_tenant_id_folio_key"
  ON public.vehicle_management_captures(tenant_id, folio);
ALTER TABLE public.vehicle_management_captures
  ADD CONSTRAINT vehicle_capture_folio_format CHECK (folio ~ '^GV-[0-9]{4}-[0-9]{7,10}$');

-- The trigger also covers inserts from the preceding API during rollout.
CREATE FUNCTION public.allocate_vehicle_capture_folio() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  folio_year integer;
  folio_number integer;
BEGIN
  SELECT extract(year FROM created_at AT TIME ZONE 'America/Mexico_City')::integer
    INTO STRICT folio_year
  FROM public.cases
  WHERE tenant_id = NEW.tenant_id AND id = NEW.case_id;

  INSERT INTO public.vehicle_management_folio_counters AS counter (tenant_id, year, last_number)
  VALUES (NEW.tenant_id, folio_year, 1)
  ON CONFLICT (tenant_id, year)
  DO UPDATE SET last_number = counter.last_number + 1
  RETURNING last_number INTO folio_number;

  NEW.folio := 'GV-' || folio_year || '-' || lpad(folio_number::text, greatest(7, length(folio_number::text)), '0');
  RETURN NEW;
END;
$$;

CREATE TRIGGER allocate_vehicle_capture_folio
  BEFORE INSERT ON public.vehicle_management_captures
  FOR EACH ROW EXECUTE FUNCTION public.allocate_vehicle_capture_folio();

REVOKE ALL ON FUNCTION public.allocate_vehicle_capture_folio() FROM PUBLIC;
COMMIT;
