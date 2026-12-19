-- Serialize concurrent rate-limit checks for each abuse key. The original
-- function performed its check and insert in one transaction, but two
-- simultaneous requests could both observe the same count before either
-- inserted a row.
-- Keep the public table boundary explicit: anonymous submissions use only the
-- server function, and anonymous users must never read or mutate enquiry rows.
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.enquiries FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION public.check_and_record_enquiry_rate_limit(
  p_abuse_key text,
  p_max_requests int DEFAULT 5,
  p_window_seconds int DEFAULT 900,
  p_cooldown_seconds int DEFAULT 15
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_now timestamptz;
  v_window_start timestamptz;
  v_cooldown_start timestamptz;
  v_count int;
  v_last_created timestamptz;
BEGIN
  IF p_abuse_key IS NULL OR p_abuse_key !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid abuse key.' USING ERRCODE = '22023';
  END IF;

  IF p_max_requests NOT BETWEEN 1 AND 100
    OR p_window_seconds NOT BETWEEN 1 AND 86400
    OR p_cooldown_seconds NOT BETWEEN 0 AND 3600 THEN
    RAISE EXCEPTION 'Invalid rate-limit parameters.' USING ERRCODE = '22023';
  END IF;

  -- A transaction-scoped advisory lock makes check/count/insert serial for a
  -- given key while allowing unrelated requesters to proceed concurrently.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_abuse_key, 0)
  );

  -- Read the clock after acquiring the lock so a waiting request evaluates a
  -- fresh sliding window instead of its transaction start time.
  v_now := pg_catalog.clock_timestamp();
  v_window_start := v_now - (p_window_seconds || ' seconds')::interval;
  v_cooldown_start := v_now - (p_cooldown_seconds || ' seconds')::interval;

  -- Keep the existing 24-hour retention bound.
  DELETE FROM public.enquiry_rate_limits
  WHERE created_at < v_now - interval '24 hours';

  SELECT created_at INTO v_last_created
  FROM public.enquiry_rate_limits
  WHERE abuse_key = p_abuse_key
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_last_created IS NOT NULL AND v_last_created > v_cooldown_start THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'cooldown',
      'retry_after', GREATEST(
        1,
        EXTRACT(EPOCH FROM (
          v_last_created + (p_cooldown_seconds || ' seconds')::interval - v_now
        ))::int
      )
    );
  END IF;

  SELECT count(*) INTO v_count
  FROM public.enquiry_rate_limits
  WHERE abuse_key = p_abuse_key AND created_at >= v_window_start;

  IF v_count >= p_max_requests THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'rate_limit',
      'retry_after', GREATEST(
        1,
        EXTRACT(EPOCH FROM (
          v_window_start + (p_window_seconds || ' seconds')::interval - v_now
        ))::int
      )
    );
  END IF;

  INSERT INTO public.enquiry_rate_limits (abuse_key, created_at)
  VALUES (p_abuse_key, v_now);

  RETURN jsonb_build_object(
    'allowed', true,
    'remaining', p_max_requests - (v_count + 1)
  );
END;
$$;

-- Keep the RPC restricted to the trusted server-side service role.
REVOKE ALL ON FUNCTION public.check_and_record_enquiry_rate_limit(text, int, int, int)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_and_record_enquiry_rate_limit(text, int, int, int)
  TO service_role;
