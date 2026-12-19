# Phase 7 staging foundation

- **Review date:** 2026-12-19
- **Branch:** phase-7-staging-foundation
- **Base:** GitHub main, b964ed9696a845c204994f961f6459d15ad4c95d
- **Verdict:** BLOCKED — REQUIRED BASELINE OR APPROVALS MISSING

## Repository and Phase 6 status

- GitHub API confirms main at b964ed9696a845c204994f961f6459d15ad4c95d, the merge of PR #21.
- The original checkout remains on feat/client-website-requirements with unrelated modified and untracked files. This Phase 7 work is isolated in a separate clone/branch from the verified main commit.
- Phase 6 handover commit 5235b7e9c7ed4339803ce9db7000e2fe5664e826 and its documents exist in a separate local Git working copy. GitHub returned 404 for that commit and the Phase 6 readiness document on main. They are local only, not pushed or merged. This report restates the relevant approval checklist so it stands on the main-based Phase 7 branch.
- No Supabase management connector is available in this session. No staging project was created or verified.

## Staging and environment status

- supabase/config.toml contains legacy project_id gwtuegmszbuvkzlcfpvy. Do not use it as the staging target or proof of project identity.
- A presence-only inspection of the original local .env found SUPABASE_URL and VITE_SUPABASE_URL targeting the current production project; SUPABASE_SERVICE_ROLE_KEY and the browser publishable key were present. No SUPABASE_TEST_* variables or live-test opt-in flags were present. No values were displayed or loaded into this worktree.
- The Phase 7 worktree has no .env and no Supabase/Cashfree variables inherited by the test process. No database calls were made.
- Required manual setup is in the “Manual staging setup” section below. Staging remains uncreated/unverified and must use separate project URL, publishable key, service-role key, Auth configuration, Storage buckets, and synthetic records.

## Baseline investigation

All 15 SQL migrations, migration references in source, generated database types, Admin order reads, checkout writes, customer order reads, and repository/history SQL/documentation were searched. No checked-in or reachable historical migration/schema creates public.orders, public.order_items, or public.payments. docs/phase-3-customer-auth.md and docs/phase-4-cashfree.md explicitly describe these as pre-existing tables. The generated Supabase TypeScript types describe a client contract but are not DDL and cannot establish actual column types, constraints, indexes, triggers, or RLS.

The first migration creates Auth/profile/role and catalogue/CMS/enquiry objects. Later migrations 20261219120000_customer_auth_and_order_ownership.sql and 20261219130000_atomic_cashfree_payment_status.sql contain schema preflight checks and abort if required order/payment objects are missing or incompatible. A blank staging Supabase project cannot be initialized safely from repository migrations alone. Do not invent these tables or fabricate migration history. The owner request is in phase-7-schema-baseline-request.md.

## Migration dependency map and order

The following is a static, source-control review in timestamp order. It is not a hosted migration-history comparison. Review full SQL, compare remote history, and inspect the owner-approved baseline before any staging apply. No migrations were applied or dry-run remotely.

| Timestamp / file | Objects and dependencies | RLS / permissions | Data risk and recovery |
| --- | --- | --- | --- |
| 20261003050447_9a3204db-15f5-4f6f-a00f-82fdc8b867de.sql | Creates app_role, profiles, user_roles, role helpers/Auth triggers, categories, collections, products, product_images, lookbook_items, homepage_sections, site_settings and enquiries; inserts demo content. Does not create orders/order_items/payments. | Enables RLS and defines initial public/staff policies and grants; anon enquiry INSERT initially allowed. | Foundational, non-rerunnable DDL. Seeds include unapproved example products, business claims and old-project Storage URLs. Dropping objects to roll back destroys data. |
| 20261003050558_fe8f4874-76df-49d7-a225-70e32181d5a9.sql | Replaces initial public policies using active/published columns and adds more demo product rows. Requires base tables and named policies. | Revokes helper execution from PUBLIC/anon and tightens public predicates. | Policy drops are not generally rerunnable. No intended business-row deletion; demo seed data still needs review. Reverse policy changes can broaden reads. |
| 20261003050651_4cf713ab-b2b0-4423-bce7-95d4fa4145ab.sql | Adds initial Storage object policies for products, collections, lookbook, brand and homepage. Requires Supabase storage.objects and public.is_staff. | Initially grants anonymous/authenticated SELECT; staff upload/update/delete policies are later replaced. | No object deletion. Reverting to public reads would undermine private-bucket design. |
| 20261003052758_b9bb8a5f-a567-43ee-9370-11dbdc148e36.sql | Creates private.has_role/is_staff, staff/admin policies, role/profile policies, archive guards, audit_logs, and audit functions/triggers. Requires base tables, enum, auth.users, storage.objects and policy names. | Drops broad policies and recreates granular staff/admin policies; restricts private schema and helper execution; Admin-only deletes and log reads. | No intended business-row deletion; policy changes may lock out staff if role helpers or existing grants differ. Reverse should not restore broad access. |
| 20261003054532_324b0de6-c23f-45f5-9afe-2c7b7eb8964f.sql | Adds collections/lookbook status fields, maps is_active to status, then drops both is_active columns; adds lookbook updated_at; adds homepage_sections content/updated_at, homepage_drafts, enquiry_notes and audit triggers. Requires the base schema, private.guard_archive, update trigger helper and audit_logs. | Replaces public collection/lookbook predicates; homepage_drafts and enquiry_notes are staff-scoped; audit log reads are scoped. | Dropping is_active removes old columns after status mapping. Homepage ON CONFLICT updates seeded section content/sort_order and may overwrite prior content. Non-rerunnable. Restore only from a backup and reviewed mapping. |
| 20261004210051_private_storage_buckets.sql | Creates/sets five buckets private; drops public object read and adds staff-only object read. Requires storage schema and private.is_staff. | Makes object listing/download policy staff-only; public site delivery uses server-signed URLs. Staff upload/update/admin delete policies are defined in prior security migration. | No object deletion. Reversing to public buckets is a security regression. |
| 20261018205500_enquiry_abuse_protection.sql | Revokes anonymous direct enquiry insert; creates enquiry_rate_limits and service-role-only check_and_record_enquiry_rate_limit RPC. Requires enquiries and public.app_role-independent server RPC support. | RLS on rate table, no browser grants; only service_role executes RPC. | No enquiry deletion; limiter rows are operational data. Rollback reopens direct public insert or removes abuse controls. |
| 20261023000000_remediate_admin_orders_security_definer.sql | If admin_orders exists, marks it security_invoker and changes grants; otherwise conditionally creates a view if orders and payments exist. Requires actual baseline view/table columns when branch is taken. | Revokes PUBLIC/anon; grants authenticated and service_role. Staff reads depend on underlying RLS. | Conditional no-op is possible if neither view nor baseline tables exist. Reverting can expose all orders through a definer view. |
| 20261217153000_atomic_lookbook_reorder.sql | Creates staff-authorized reorder_lookbook_items RPC. Requires lookbook_items and private.is_staff. | SECURITY INVOKER; rejects anonymous, non-staff, duplicate and invalid IDs; grants authenticated only. | No row deletion; rollback removes reorder capability. |
| 20261217153100_product_price_integrity.sql | Adds products_price_integrity CHECK NOT VALID. Requires products.price and price_on_request. | Constraint applies to every new or updated row even while NOT VALID. | No data rewrite. Existing incompatible rows block edits and later validation; dropping constraint weakens price integrity. |
| 20261219100000_serialize_enquiry_rate_limits.sql | Replaces limiter RPC with validated, transaction-advisory-lock serialization. Requires enquiry_rate_limits and the earlier function. | Revokes direct enquiry table access and limits RPC execute to service_role. | Deletes limiter rows older than 24 hours as part of normal RPC calls. Rollback restores a race-prone limiter. |
| 20261219120000_customer_auth_and_order_ownership.sql | Requires orders, order_items, payments plus expected columns and types; adds customer_user_id and index; creates own-order/item/payment RLS; replaces admin_orders with masked security_invoker view; narrows profiles/order column grants. | Customer predicates use auth.uid(); existing staff policies must remain; customer cannot write roles or sensitive fields. | Adds nullable ownership without claiming guest orders. View/grant changes can disrupt Admin or expose data if baseline policies are permissive. Rollback must preserve ownership and staff protections. |
| 20261219130000_atomic_cashfree_payment_status.sql | Requires orders/payments columns, UUID order IDs, numeric amounts, text-compatible identifiers/statuses, payments.order_id UUID, and an unfiltered unique payments(order_id) key; creates apply_cashfree_payment_event RPC. | SECURITY DEFINER RPC with service_role-only execution; locks order/payment, checks amount/currency/status and terminal paid state. | No intended data rewrite. Dropping RPC breaks payment updates; do not weaken grants or remove unique key without redesign. |
| 20261219140000_unpublish_demo_seed_content.sql | Updates only exact matching demo products, collections and lookbook items from published to draft. Requires CMS status columns and seed identifiers. | Uses existing status RLS; no policy change. | No deletes. Exact-match rows may be missed if edited; rerun could unpublish a republished exact seed. Restore only per reviewed row and client approval. |
| 20261219141000_homepage_visibility_flag.sql | Replaces Visible homepage sections policy. Requires homepage_sections. | Grants anon/authenticated SELECT with USING(true); homepage_drafts remains staff-only. | Hidden section content is still exposed through the public table API and is hidden by the storefront UI, not confidential. Do not store secrets or private drafts there. Reversion affects the Admin hide/show behavior. |

The order is the timestamp order above. It is only a candidate execution order after remote history and the baseline are proven compatible. Early migrations are not generally idempotent. Do not reset, repair, mark migrations applied manually, or rerun a migration. The Cashfree/customer migrations must stop until the baseline request is answered.

## Staging-only target guard implemented

The live database/storage test path now uses only dedicated variables: SUPABASE_TEST_PROJECT_REF, SUPABASE_TEST_URL, SUPABASE_TEST_PUBLISHABLE_KEY, and SUPABASE_TEST_SERVICE_ROLE_KEY. The helper:

- Runs live code only when the named opt-in is exactly true; malformed truthy values fail rather than silently skipping.
- Requires a valid 20-character ref, rejects both known current and legacy refs, and requires an HTTPS host exactly matching that ref.
- Does not fall back to SUPABASE_URL, VITE_SUPABASE_URL, or application keys. If JWT credentials carry project/role claims, it checks them without logging their values.
- Installs the verified target only in the test worker and restores the prior environment after cleanup.
- Makes Admin order integration requests opt-in and staging-only; changes enquiry/Storage integration clients to the same guarded target. The prior Storage test hard-coded the production project ref; it no longer does.

Opaque modern API keys do not reveal their project ref offline. Copy every test key directly from the staging project's API settings; never copy production values into test variables. The guard protects the network target and catches mismatched JWT keys, but it cannot prove the origin of an opaque key without a hosted verification call. No such call was made here.

## Manual staging setup (not performed)

1. A project owner creates a new Supabase project dedicated to staging. Do not clone production records or restore a production backup into it. Record the project ref and project URL from the staging dashboard.
2. Confirm the ref differs from flumamltbxguvimcairr and gwtuegmszbuvkzlcfpvy; confirm the exact URL host matches the ref. Use the staging project's publishable and service-role credentials only.
3. Add the SUPABASE_TEST_* variables from .env.example to a local untracked .env or a dedicated CI secret store. Set live-test flags false by default. Do not alter the existing .env, do not copy production keys, and never use test variables in the browser bundle.
4. Configure separate staging Auth settings: site URL, exact callback URLs for /auth/verify and /account/reset-password, email confirmation/recovery templates and delivery. Do not grant roles from signup metadata.
5. Resolve the missing owner-provided order/payment baseline before migration execution. Then compare full CLI migration history; inspect staging schema, policies and grants; run a remote dry-run against verified staging; stop on unexpected history or SQL. No database operation is approved by this document.
6. Apply repository migrations in timestamp order only after review/approval. Verify buckets private, policy grants, Admin order view and customer ownership. Use synthetic QA identities/records and test prefixes only; remove only those identified QA records after verification.
7. Configure staging Cashfree credentials, return origin and public webhook separately from production. Keep CASHFREE_ENVIRONMENT=sandbox. No Cashfree API call or payment is authorized by this plan.

For future CLI work, explicitly link to the verified staging ref and inspect the CLI target before any command. supabase/config.toml contains the legacy ref, so never assume it selects staging. Use migration list first and a dry-run before a separately approved apply. Do not reset or repair history.

## Staging verification plan

After the baseline, project and explicit approval exist:

1. Create/verify the dedicated Supabase project and separate Auth/Storage configuration.
2. Prove the target ref/URL and test credential source; use only the SUPABASE_TEST_* values.
3. Obtain and review the authoritative baseline migration.
4. Review the repo migrations and baseline compatibility, including current order/payment constraints and indexes.
5. Compare migration history and execute a staging-only dry-run; review every planned migration.
6. Apply the approved sequence and verify actual schema, functions, grants and RLS.
7. Verify all five Storage buckets private, signed public media, no direct anonymous object access and staff/Admin permissions.
8. Configure Auth callback/email settings and run signup, confirmation, recovery, customer isolation, staff separation and guest checkout checks.
9. Create only synthetic QA identities and records with deterministic QA prefixes; record cleanup IDs and clean them after success.
10. Verify customer order ownership and Admin order/payment view on staging.
11. Configure Cashfree Sandbox and public staging callbacks only after database staging checks pass; test payment/webhook only after explicit user approval.
12. Record clean-up, screenshots, actual CLI/test output and any unresolved business decisions. No current step has been executed against a hosted service.

## Validation and current verdict

- Vitest: 21 test files passed, 1 skipped; 146 tests passed, 18 skipped. Live DB/Storage tests stayed skipped; no external requests were made.
- TypeScript passed.
- ESLint passed with 0 errors and 15 react-refresh warnings.
- Prettier checks passed for changed TypeScript files.
- No migration, database, Auth, Storage, Cashfree, deployment or production write occurred.

**BLOCKED — REQUIRED BASELINE OR APPROVALS MISSING.** Staging project is not created, the order/payment baseline is absent from the repository, local app credentials target production, and client shipping/content/policy decisions remain pending.
