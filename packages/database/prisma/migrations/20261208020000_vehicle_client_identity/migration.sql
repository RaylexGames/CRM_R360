ALTER TABLE public.vehicle_management_captures
  ADD COLUMN "client_type" TEXT,
  ADD COLUMN "client_curp" TEXT,
  ADD COLUMN "client_rfc" TEXT,
  ADD CONSTRAINT vehicle_capture_client_identity CHECK (
    CASE "client_type"
      WHEN 'fisica' THEN "client_curp" IS NOT NULL AND "client_rfc" IS NULL
      WHEN 'moral' THEN "client_rfc" IS NOT NULL AND "client_curp" IS NULL
      ELSE "client_type" IS NULL AND "client_curp" IS NULL AND "client_rfc" IS NULL
    END
  );
