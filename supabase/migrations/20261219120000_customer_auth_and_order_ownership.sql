-- Customer Auth: keep guest checkout intact while associating only new,
-- authenticated checkouts with the verified Supabase user ID.
-- Historical guest orders remain unclaimed (customer_user_id stays NULL).

DO $$
BEGIN
  IF to_regclass('public.orders') IS NULL
     OR to_regclass('public.order_items') IS NULL
     OR to_regclass('public.payments') IS NULL THEN
    RAISE EXCEPTION 'Customer account migration requires the existing orders, order_items, and payments tables';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'id'
  ) OR NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'status'
  ) THEN
    RAISE EXCEPTION 'Customer account migration found an unsupported orders schema';
  END IF;
END;
$$;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS customer_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS orders_customer_user_created_idx
  ON public.orders (customer_user_id, created_at DESC)
  WHERE customer_user_id IS NOT NULL;

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- Existing staff policies remain in force. These additional policies let a
-- signed-in customer read only records attached to their Auth subject.
CREATE POLICY "Customers read own orders"
  ON public.orders FOR SELECT TO authenticated
  USING (customer_user_id = auth.uid());

CREATE POLICY "Customers read own order items"
  ON public.order_items FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_items.order_id AND o.customer_user_id = auth.uid()
  ));

CREATE POLICY "Customers read own payment status"
  ON public.payments FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = payments.order_id AND o.customer_user_id = auth.uid()
  ));

-- Remove broad browser reads, then grant only fields needed by the account
-- pages and the staff list. Internal order IDs, notes, gateway identifiers,
-- and raw webhook payloads are not selectable through the public API.
REVOKE ALL ON public.orders FROM PUBLIC, anon, authenticated;
REVOKE SELECT (cf_order_id, notes) ON public.orders FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  id, customer_user_id, customer_name, customer_email, customer_phone,
  amount, currency, status, created_at, updated_at
) ON public.orders TO authenticated;

REVOKE ALL ON public.order_items FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  id, order_id, product_id, product_name_snapshot, quantity, unit_price, subtotal
) ON public.order_items TO authenticated;

REVOKE ALL ON public.payments FROM PUBLIC, anon, authenticated;
REVOKE SELECT (gateway_order_id, gateway_payment_id, raw_webhook)
  ON public.payments FROM PUBLIC, anon, authenticated;
GRANT SELECT (order_id, status, payment_method) ON public.payments TO authenticated;

-- Keep the existing staff orders view invoker-secure. Preserve its column
-- contract for dependent code, but mask provider IDs and internal notes.
DO $$
DECLARE
  cf_order_type text;
  notes_type text;
  gateway_payment_type text;
BEGIN
  SELECT format_type(a.atttypid, a.atttypmod) INTO cf_order_type
  FROM pg_attribute a
  WHERE a.attrelid = 'public.orders'::regclass AND a.attname = 'cf_order_id'
    AND a.attnum > 0 AND NOT a.attisdropped;
  SELECT format_type(a.atttypid, a.atttypmod) INTO notes_type
  FROM pg_attribute a
  WHERE a.attrelid = 'public.orders'::regclass AND a.attname = 'notes'
    AND a.attnum > 0 AND NOT a.attisdropped;
  SELECT format_type(a.atttypid, a.atttypmod) INTO gateway_payment_type
  FROM pg_attribute a
  WHERE a.attrelid = 'public.payments'::regclass AND a.attname = 'gateway_payment_id'
    AND a.attnum > 0 AND NOT a.attisdropped;

  IF cf_order_type IS NULL OR notes_type IS NULL OR gateway_payment_type IS NULL THEN
    RAISE EXCEPTION 'Customer account migration found an unsupported orders or payments schema';
  END IF;

  EXECUTE format($view$
    CREATE OR REPLACE VIEW public.admin_orders WITH (security_invoker = true) AS
    SELECT
      o.id,
      o.customer_name,
      o.customer_email,
      o.customer_phone,
      o.amount,
      o.currency,
      o.status AS order_status,
      NULL::%s AS cf_order_id,
      NULL::%s AS notes,
      o.created_at,
      o.updated_at,
      p.status AS payment_status,
      p.payment_method,
      NULL::%s AS gateway_payment_id
    FROM public.orders o
    LEFT JOIN public.payments p ON p.order_id = o.id
  $view$, cf_order_type, notes_type, gateway_payment_type);
END;
$$;

REVOKE ALL ON public.admin_orders FROM PUBLIC, anon;
GRANT SELECT ON public.admin_orders TO authenticated, service_role;

-- Profiles remain readable only by the owner and existing staff policy. A
-- customer can edit only their display name; role and identity columns stay
-- controlled by trusted Auth/database tooling.
REVOKE UPDATE ON public.profiles FROM PUBLIC, anon, authenticated;
REVOKE UPDATE (id, created_at, updated_at) ON public.profiles FROM PUBLIC, anon, authenticated;
GRANT UPDATE (full_name) ON public.profiles TO authenticated;
