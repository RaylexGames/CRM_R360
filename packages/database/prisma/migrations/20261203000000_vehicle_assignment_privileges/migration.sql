DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'r360_api') THEN
    GRANT SELECT, INSERT ON TABLE public.vehicle_capture_assignment_events TO r360_api;
    GRANT USAGE ON SEQUENCE public.vehicle_capture_assignment_events_id_seq TO r360_api;
  END IF;
END;
$$;
