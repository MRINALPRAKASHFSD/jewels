# Request: authoritative Supabase order/payment schema baseline

- **To:** project owner or previous backend/database developer
- **Subject:** Required original schema and migration history for orders, order_items, payments and admin_orders

The current repository migrations do not create public.orders, public.order_items, or public.payments. The customer-ownership and Cashfree-status migrations depend on those existing objects and intentionally stop when required columns/constraints are absent. Generated TypeScript types and application queries are not sufficient evidence to reconstruct production DDL. Please provide the authoritative migration(s), schema-only dump, or version-controlled source that created these objects, plus their original migration history. Do not include customer/payment rows or production credentials.

## Required deliverable

Provide a reviewed schema-only package and the migration provenance that identifies:

1. The exact DDL and creation order for public.orders, public.order_items and public.payments.
2. The exact DDL for public.admin_orders and any dependent views/functions.
3. All constraints, indexes, triggers, functions, grants and RLS policies on the tables and view.
4. The migration version/history entries associated with the baseline, including any manual changes that were not recorded as migrations.
5. Any application/server code or hosted extension required by the baseline.

Do not export or provide production customer or payment records. A schema-only artifact is sufficient. Keep the staging project empty of production rows.

## Repository-derived application contract — verify against authoritative DDL

The following names are referenced by migrations, current server writes, Admin/customer pages, or generated TypeScript types. These are requirements to compare, not a proposed table definition.

### public.orders

Current code/migrations reference:

- id: expected by code as order identifier; the payment migration explicitly requires UUID.
- customer_user_id: added by the customer migration as nullable UUID referencing auth.users with ON DELETE SET NULL; historical guest rows remain null.
- customer_name, customer_email, customer_phone.
- amount: numeric; the payment migration checks numeric type/category.
- currency, status, cf_order_id and notes. The payment migration requires currency/status/cf_order_id to be text-compatible. The customer migration requires cf_order_id and notes so it can preserve view type while masking them.
- created_at and updated_at. Customer migration adds index on customer_user_id, created_at DESC; Cashfree function updates updated_at.
- Whether cf_order_id stores the merchant order identifier is documented in docs/phase-4-cashfree.md and must be checked against the original code/schema owner.

Ask for actual nullability, defaults, enums/domains, check constraints, unique keys, FK actions, identity/default generation, timestamp type/time zone, monetary precision/scale, status vocabulary, and amount/currency semantics. Current checkout expects to insert order customer identity, amount, INR currency, pending status and notes; updates cf_order_id/status; deletes an incomplete order or marks it failed. Do not assume its original schema constraints match this contract.

### public.order_items

Current writes and customer reads reference:

- id, order_id, product_id, product_name_snapshot, quantity, unit_price, subtotal.
- Current code writes one product item with quantity 1 and a snapshot of current product name/price. The generated type lists order_id -> orders.id and product_id -> products.id, but the actual foreign keys and deletion behavior must be verified from the owner source.
- Identify whether amount/unit_price/subtotal types, quantity bounds, snapshot requirements, indexes, uniqueness and cascade behavior are defined by the original baseline.

### public.payments

Current code/migrations reference:

- id, order_id, gateway, gateway_order_id, gateway_payment_id, amount, currency, status, payment_method, raw_webhook, created_at, updated_at.
- order_id must be UUID and the Cashfree RPC requires an unconditional unique key on payments(order_id), with a single key column. The source does not reveal whether this came from a constraint or unique index; provide the exact object.
- amount must be numeric. gateway, gateway_order_id, gateway_payment_id, currency, status, payment_method must be text-compatible. The customer migration expects gateway_payment_id and masks it in admin_orders; browser grants explicitly exclude gateway IDs and raw_webhook.
- The Cashfree RPC inserts/updates one payment row per order and preserves a prior paid status. Confirm status values, gateway identifiers, payment method rules, amount/currency constraints, and whether raw_webhook is used or populated by any legacy code.

### public.admin_orders

The current Admin page reads id, customer_name, customer_email, customer_phone, amount, currency, order_status, created_at, updated_at, payment_status and payment_method. The earlier remediation migration conditionally changes an existing view to security_invoker or builds one from orders/payments. The customer migration rewrites it as security_invoker, masks cf_order_id, notes and gateway_payment_id as typed NULLs, then grants SELECT to authenticated/service_role. Provide:

- Original CREATE VIEW text and owner/security_invoker settings.
- Exact dependency/column types and any consumers outside this repository.
- Grants and underlying table RLS policies. Staff must keep reading orders through this view; non-staff/customer callers must not inherit staff visibility.

## Security objects required

Provide the full pre-existing table/view privilege and policy definitions, including:

- RLS enabled/forced state on orders, order_items and payments.
- Every SELECT/INSERT/UPDATE/DELETE policy and its role/USING/WITH CHECK expressions. PostgreSQL permissive policies combine with OR, so a broad pre-existing policy can defeat a later customer ownership predicate.
- Existing staff_read_orders and staff_read_payments (or actual equivalent) behavior used by private.is_staff(auth.uid()). State whether policies use private.has_role/is_staff or another helper and provide the helper definition/security/search_path/grants.
- Column-level privileges for anon, authenticated and service_role, including sensitive payment IDs/raw_webhook and order notes.
- Order/payment triggers and their called functions: updated_at maintenance, audit, inventory/reservation, customer profile, or status synchronization.
- Any RPC that inserts/updates/deletes orders, items, payments or Admin status, including argument types, SECURITY DEFINER/INVOKER, search_path, grants and transaction behavior.
- Indexes required for order customer history, order-item joins, payment lookup and Admin filters; unique constraints and FK definitions.

## Staging constraints and non-goals

- The requested baseline must be suitable for an empty, separate staging project. It must not depend on importing real orders or customer records.
- Do not include production API keys, database URLs, Auth users, order rows, payment identifiers, raw webhooks, or backups.
- Do not mark this request as satisfied by generated TypeScript types, a dashboard screenshot, or a hand-reconstructed SQL script.
- Phase 7 will compare the authoritative baseline with migration SQL and run static compatibility checks first. Any live staging apply or test requires a verified staging target and explicit user approval.

## Response checklist

- [ ] Authoritative baseline migration/schema file(s) attached or linked.
- [ ] Migration history entries and deployment order provided.
- [ ] Orders, order_items, payments and admin_orders definitions confirmed.
- [ ] RLS policies, grants, helpers, triggers, indexes and FKs supplied.
- [ ] Confirmation that supplied artifact contains schema only and no real customer/payment data.
- [ ] Owner available to review compatibility findings before any staging apply.
