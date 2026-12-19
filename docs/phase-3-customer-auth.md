# Phase 3 customer authentication

## Implemented

- Customer registration, sign in, email verification/resend, password recovery/reset, sign out, account dashboard, profile editing and order history routes use the existing Supabase Auth browser session.
- Signup sends only a display name as user metadata. The existing database trigger creates the profile; customer code does not write to `user_roles` or trusted identity fields.
- `profiles` remains owner/staff-readable under RLS. Authenticated clients can update only `full_name`.
- Authenticated checkouts attach the subject from a Supabase-validated bearer token. Checkout without a session remains a guest checkout. The submitted email is never used to associate an order.
- Customer order, item and payment-status reads are limited by RLS to `customer_user_id = auth.uid()`. Browser grants exclude order notes, Cashfree order/payment identifiers and raw webhook payloads. The Admin orders view remains `security_invoker`; its shared browser contract masks provider IDs and notes for all callers, while the staff order list continues to search by internal order ID and customer details.
- Existing guest orders remain unassociated and are not automatically claimed, even where their email matches a customer account.

## Supabase project configuration required before enabling signup

The repository has public signup disabled by policy, and Auth settings are hosted-project configuration rather than a SQL migration. Before deploying this feature, use the intended Supabase project’s Auth settings to:

1. Enable customer signup and require email confirmation.
2. Add the deployed origin plus `/auth/verify` and `/account/reset-password` to the allowed redirect URLs. Add local development origins only in non-production environments.
3. Confirm the confirmation email and recovery email templates redirect through Supabase’s verification flow and return to those routes. Ensure outbound email delivery is configured.
4. Keep staff role assignment restricted to trusted tooling. Do not enable a client write policy on `user_roles` or add roles from signup metadata.
5. Apply `20261219120000_customer_auth_and_order_ownership.sql` first in a non-production project after confirming it has the expected `orders`, `order_items`, and `payments` schema. The migration intentionally aborts if those tables are absent. Review it and apply separately to production only after staging RLS checks pass.

The repository’s `supabase/config.toml` points at a legacy project reference, so it was not used to access a hosted database. No hosted Auth settings or database migrations were changed as part of this implementation.

## Order history boundary

Only new orders created while the customer is signed in receive an owner ID. Older guest orders stay available through the existing checkout/Admin flow but do not appear in customer accounts. Email matching is not an ownership proof; any future guest-order association needs a separately verified claim process (for example, an expiring, single-use order claim sent to the verified order email).

The browser can show order total/status, item snapshots and payment status/method. It cannot select payment gateway IDs, provider transaction IDs, raw webhooks, or internal order notes.
