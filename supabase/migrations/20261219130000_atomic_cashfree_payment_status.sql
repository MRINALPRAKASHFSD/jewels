-- Cashfree status updates are serialized per order and can only be called by
-- trusted server code using the Supabase service role. No production apply is
-- performed by this change.

DO $$
DECLARE
  payment_order_attnum smallint;
BEGIN
  IF to_regclass('public.orders') IS NULL OR to_regclass('public.payments') IS NULL THEN
    RAISE EXCEPTION 'Cashfree status migration requires existing orders and payments tables';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'public.orders'::regclass AND attname = 'id'
      AND attnum > 0 AND NOT attisdropped AND atttypid = 'uuid'::regtype
  ) OR NOT EXISTS (
    SELECT 1
    FROM pg_attribute a JOIN pg_type t ON t.oid = a.atttypid
    WHERE a.attrelid = 'public.orders'::regclass AND a.attname = 'amount'
      AND a.attnum > 0 AND NOT a.attisdropped AND t.typcategory = 'N'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'public.orders'::regclass AND attname = 'currency'
      AND attnum > 0 AND NOT attisdropped
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'public.orders'::regclass AND attname = 'status'
      AND attnum > 0 AND NOT attisdropped
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'public.orders'::regclass AND attname = 'cf_order_id'
      AND attnum > 0 AND NOT attisdropped
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'public.orders'::regclass AND attname = 'updated_at'
      AND attnum > 0 AND NOT attisdropped
  ) THEN
    RAISE EXCEPTION 'Cashfree status migration found an unsupported orders schema';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_attribute a
    JOIN pg_type t ON t.oid = a.atttypid
    WHERE a.attnum > 0 AND NOT a.attisdropped
      AND (
        (a.attrelid = 'public.orders'::regclass AND a.attname IN ('currency', 'status', 'cf_order_id'))
        OR (a.attrelid = 'public.payments'::regclass AND a.attname IN
          ('gateway', 'gateway_order_id', 'gateway_payment_id', 'currency', 'status', 'payment_method'))
      )
      AND t.typcategory <> 'S'
  ) THEN
    RAISE EXCEPTION 'Cashfree status migration requires text-compatible status and identifier columns';
  END IF;

  SELECT attnum INTO payment_order_attnum
  FROM pg_attribute
  WHERE attrelid = 'public.payments'::regclass AND attname = 'order_id'
    AND attnum > 0 AND NOT attisdropped AND atttypid = 'uuid'::regtype;
  IF payment_order_attnum IS NULL THEN
    RAISE EXCEPTION 'Cashfree status migration requires payments.order_id uuid';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_attribute a JOIN pg_type t ON t.oid = a.atttypid
    WHERE a.attrelid = 'public.payments'::regclass AND a.attname = 'amount'
      AND a.attnum > 0 AND NOT a.attisdropped AND t.typcategory = 'N'
  ) THEN
    RAISE EXCEPTION 'Cashfree status migration requires a numeric payments.amount';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_index
    WHERE indrelid = 'public.payments'::regclass
      AND indisunique
      AND indpred IS NULL
      AND indnkeyatts = 1
      AND indkey[0] = payment_order_attnum
  ) THEN
    RAISE EXCEPTION 'Cashfree status migration requires a unique payments(order_id) key';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'public.payments'::regclass AND attname = 'gateway'
      AND attnum > 0 AND NOT attisdropped
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'public.payments'::regclass AND attname = 'gateway_order_id'
      AND attnum > 0 AND NOT attisdropped
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'public.payments'::regclass AND attname = 'gateway_payment_id'
      AND attnum > 0 AND NOT attisdropped
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'public.payments'::regclass AND attname = 'amount'
      AND attnum > 0 AND NOT attisdropped
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'public.payments'::regclass AND attname = 'currency'
      AND attnum > 0 AND NOT attisdropped
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'public.payments'::regclass AND attname = 'status'
      AND attnum > 0 AND NOT attisdropped
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'public.payments'::regclass AND attname = 'payment_method'
      AND attnum > 0 AND NOT attisdropped
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'public.payments'::regclass AND attname = 'updated_at'
      AND attnum > 0 AND NOT attisdropped
  ) THEN
    RAISE EXCEPTION 'Cashfree status migration found an unsupported payments schema';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.apply_cashfree_payment_event(
  p_order_id uuid,
  p_cashfree_order_id text,
  p_order_amount numeric,
  p_order_currency text,
  p_event_status text,
  p_payment_amount numeric DEFAULT NULL,
  p_payment_currency text DEFAULT NULL,
  p_gateway_payment_id text DEFAULT NULL,
  p_payment_method text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  current_order public.orders%ROWTYPE;
  current_payment_status text;
  payment_status text;
  order_status text;
  was_paid boolean;
BEGIN
  IF p_order_id IS NULL OR p_cashfree_order_id IS NULL
     OR p_order_amount IS NULL OR p_order_currency IS NULL THEN
    RETURN 'amount_mismatch';
  END IF;
  IF p_event_status IS NULL OR p_event_status NOT IN ('paid', 'pending', 'failed', 'cancelled') THEN
    RETURN 'invalid_status';
  END IF;

  SELECT * INTO current_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN 'unknown_order';
  END IF;
  IF current_order.cf_order_id IS DISTINCT FROM p_cashfree_order_id THEN
    RETURN 'order_mismatch';
  END IF;
  IF round(current_order.amount::numeric, 2) <> round(p_order_amount, 2)
     OR upper(trim(current_order.currency::text)) <> upper(trim(p_order_currency)) THEN
    RETURN 'amount_mismatch';
  END IF;

  IF p_payment_amount IS NOT NULL
     AND round(p_payment_amount, 2) <> round(current_order.amount::numeric, 2) THEN
    RETURN 'amount_mismatch';
  END IF;
  IF p_payment_currency IS NOT NULL
     AND upper(trim(p_payment_currency)) <> upper(trim(current_order.currency::text)) THEN
    RETURN 'amount_mismatch';
  END IF;
  IF (p_payment_amount IS NULL) <> (p_payment_currency IS NULL) THEN
    RETURN 'amount_mismatch';
  END IF;
  IF p_event_status = 'paid' AND (p_payment_amount IS NULL OR p_payment_currency IS NULL) THEN
    RETURN 'amount_mismatch';
  END IF;

  SELECT status::text INTO current_payment_status
  FROM public.payments
  WHERE order_id = p_order_id
  FOR UPDATE;

  was_paid := current_order.status::text = 'paid' OR current_payment_status = 'paid';
  IF was_paid AND current_order.status::text <> 'paid' THEN
    UPDATE public.orders SET status = 'paid', updated_at = now() WHERE id = p_order_id;
  END IF;
  IF was_paid AND p_event_status <> 'paid' THEN
    RETURN 'ignored_terminal_paid';
  END IF;
  IF current_order.status::text IN ('failed', 'cancelled') AND p_event_status = 'pending' THEN
    RETURN 'ignored_terminal';
  END IF;

  payment_status := p_event_status;
  order_status := p_event_status;
  IF p_event_status = 'pending' THEN
    payment_status := 'pending';
    IF current_order.status::text = 'pending' THEN
      UPDATE public.orders SET status = 'processing', updated_at = now() WHERE id = p_order_id;
    END IF;
  ELSE
    UPDATE public.orders
    SET status = order_status, updated_at = now()
    WHERE id = p_order_id;
  END IF;

  INSERT INTO public.payments (
    order_id, gateway, gateway_order_id, gateway_payment_id,
    amount, currency, status, payment_method
  ) VALUES (
    p_order_id, 'cashfree', p_cashfree_order_id,
    p_gateway_payment_id,
    COALESCE(p_payment_amount, current_order.amount::numeric),
    upper(current_order.currency::text),
    payment_status,
    p_payment_method
  )
  ON CONFLICT (order_id) DO UPDATE SET
    gateway = EXCLUDED.gateway,
    gateway_order_id = EXCLUDED.gateway_order_id,
    gateway_payment_id = CASE
      WHEN public.payments.status = 'paid' THEN public.payments.gateway_payment_id
      ELSE COALESCE(EXCLUDED.gateway_payment_id, public.payments.gateway_payment_id)
    END,
    amount = EXCLUDED.amount,
    currency = EXCLUDED.currency,
    status = CASE
      WHEN public.payments.status = 'paid' THEN public.payments.status
      ELSE EXCLUDED.status
    END,
    payment_method = COALESCE(EXCLUDED.payment_method, public.payments.payment_method),
    updated_at = now();

  IF was_paid THEN
    RETURN 'already_paid';
  END IF;
  RETURN 'applied';
END;
$function$;

REVOKE ALL ON FUNCTION public.apply_cashfree_payment_event(
  uuid, text, numeric, text, text, numeric, text, text, text
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_cashfree_payment_event(
  uuid, text, numeric, text, text, numeric, text, text, text
) TO service_role;
