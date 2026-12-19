# Phase 4 Cashfree Payments

## Runtime configuration

Set Cashfree and Supabase values in the deployment's server environment. Do not
commit credentials or expose server-only values with a `VITE_` prefix.

| Variable                    | Use                                                         | Exposure                                                     |
| --------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------ |
| `CASHFREE_APP_ID`           | Cashfree API application ID                                 | Server only                                                  |
| `CASHFREE_SECRET_KEY`       | Cashfree API and webhook verification secret                | Server only                                                  |
| `CASHFREE_ENVIRONMENT`      | `sandbox` or `production` for server API calls              | Server only                                                  |
| `CASHFREE_RETURN_ORIGIN`    | Canonical HTTPS origin used in Cashfree return URLs         | Server only                                                  |
| `CASHFREE_WEBHOOK_URL`      | Public HTTPS URL configured as the Cashfree notify URL      | Server only                                                  |
| `VITE_CASHFREE_ENVIRONMENT` | Existing browser SDK mode fallback                          | Public; server response selects the actual mode for checkout |
| `SUPABASE_URL`              | Supabase URL for server database/Auth operations            | Server only                                                  |
| `SUPABASE_PUBLISHABLE_KEY`  | Validates optional customer sessions for checkout ownership | Server only                                                  |
| `SUPABASE_SERVICE_ROLE_KEY` | Trusted order writes and payment status RPC                 | Server only; privileged                                      |

`CASHFREE_RETURN_ORIGIN` must contain only an origin, for example
`https://shop.example`; do not include a path, query or fragment. Production
mode requires HTTPS and an explicitly configured origin. Local sandbox requests
may use a loopback origin when the variable is omitted. A deployed preview must
set its own return origin.

The Cashfree dashboard webhook URL must match
`https://<deployed-origin>/api/webhook/cashfree`. Configure the matching
environment's credentials and webhook secret in the hosting secret manager.
Sandbox browser checkout and server API calls use the server-returned mode so a
mis-set public Vite flag cannot silently select production or sandbox.

## Payment flow and data boundaries

1. The server verifies any supplied Supabase bearer token. A confirmed user's
   Auth subject is the only value written to `orders.customer_user_id`; without
   a session, the same flow creates a guest order.
2. The server loads a published product and its current database price. It
   rejects price-on-request, sold-out, invalid, and Cashfree-ineligible prices.
3. It writes the internal order and item snapshot before creating a Cashfree
   order. The browser cannot provide amount, currency, ownership, or return URL.
4. The internal UUID is used as Cashfree's merchant `order_id`. The existing
   `orders.cf_order_id` compatibility column stores this merchant ID because
   existing lookup code uses it with Cashfree's `GET /orders/{order_id}` API.
   The provider-generated numeric `cf_order_id` is not used for lookups.
5. Browser returns are verified through Cashfree's server API. Signed webhook
   events and API verification both update state through the same row-locked,
   service-role-only RPC. Paid orders cannot be downgraded by late failure or
   cancellation events. Repeated deliveries update the same payment row.
6. Raw webhook bodies are not persisted. Existing Admin order lists continue to
   read order/payment status and method from the RLS-protected `admin_orders`
   view; customer grants continue to exclude provider IDs and internal data.

The payment migration
`20261219130000_atomic_cashfree_payment_status.sql` does not create or alter
order/payment tables. It checks the existing table, column, type, and unique
key requirements before creating the RPC, and grants RPC execution only to
`service_role`. Review and apply it to a non-production Supabase project first.
This change does not apply any migration to production.

## Testing and launch

Unit tests mock Cashfree, Supabase order persistence, or read migration/API
contracts. They do not prove live gateway credentials, live webhook delivery,
host ingress routing, or production database migration compatibility. Run the
same checkout lifecycle in Cashfree sandbox after configuring sandbox
credentials and a publicly reachable staging webhook. Do not enable production
payments until sandbox payment methods, webhook delivery, return URL, schema
preflight, Admin status visibility, and staff/customer RLS have been verified.

Configure email/order confirmation separately if that workflow is added. This
integration does not implement refunds, shipping fulfillment, inventory
reservation, or payment reconciliation for duplicate real-world charges.
