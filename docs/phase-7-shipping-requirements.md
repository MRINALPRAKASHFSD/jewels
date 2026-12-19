# Shipping and order fulfillment requirements

**Status:** requirements open; implementation blocked on client decisions and authoritative order schema.

## Current order flow verified in source

- /checkout is entered for one product using productId and slug. The form collects full name, email, and a 10-digit Indian mobile number displayed with +91. It does not collect a delivery address, postal code, country, or delivery instructions.
- Server checkout reloads the published product and current database price; it creates an order and one order_items snapshot with quantity 1. The order amount and Cashfree amount are currently the product price only, INR; there is no shipping fee calculation.
- Authenticated ownership is derived from the verified Supabase user. Guest checkout remains available; matching email does not claim an old order.
- The customer account order pages show the existing order/item/payment-status fields. Admin /admin/orders shows customer name/email/phone, amount, payment/order status, method and date. Neither workflow shows shipping/fulfillment details.
- The repository does not define the baseline orders/order_items/payments DDL. The actual hosted schema, its constraints and RLS are not verified.

## Decisions required before implementation

| Decision | Options / details client must specify | Why it is needed | Current status |
| --- | --- | --- | --- |
| Countries/regions served | Domestic only or international; state/region rules | Determines address form, validation, currency/tax handling and carrier serviceability | Pending |
| Recipient name | Required name rules and whether it may differ from account/customer name | Needed for delivery hand-off | Pending |
| Contact number | Country code, format, whether alternate number is allowed, who may contact recipient | Current UI is India-only; dispatch/failed delivery needs a reliable contact | Pending |
| Address lines | Required line 1, optional line 2, apartment/building/house, landmark, district/locality | Prevent incomplete delivery details | Pending |
| City/state/country/postal code | Required fields and validation source for each served region | Needed to validate serviceability and shipping labels | Pending |
| Delivery instructions | Whether to collect; maximum length and prohibited sensitive instructions | Avoid unbounded/free-form or operationally unusable content | Pending |
| Pincode/serviceability | Supported pincodes/regions and whether to reject before payment | Prevent accepting undeliverable orders | Pending |
| Shipping charges | Fixed, zone-based, carrier-calculated or another approved method | Current payable amount is product-only; shipping must be included before provider order creation | Pending |
| Free-shipping threshold | Threshold, currency, eligible products, treatment of discounts | Required for deterministic server-side amount calculation | Pending |
| Taxes and invoice | Tax rates/inclusion, invoice identity, GSTIN display, tax invoice delivery | Affects order totals and required customer/business information | Pending; accountant approval required |
| Dispatch responsibility | Named owner, packing/courier workflow, target dispatch times | Defines Admin workflow and customer communication | Pending |
| Tracking | Carrier, tracking number URL, notification channel, who enters it and when | Defines order history and support process | Pending |
| Cancellation | Cutoff before dispatch, post-payment handling, who may cancel | Must align status transitions and refunds | Pending |
| Failed delivery/return to sender | Reattempts, customer contact, additional charges, refund/re-ship choice | Defines exceptions and support work | Pending |
| Address change after order | Allowed before payment/dispatch? Who approves, how is it audited? | Prevents an untracked destination change after payment | Pending |
| Retention/access | Who can read addresses, retention period, deletion rules, audit requirements | Address/contact details are customer PII | Pending privacy/business approval |

No shipping fee, free-shipping offer, country list, delivery period, tax claim, return commitment, or operational rule is assumed in this document.

## Minimal technical proposal (not implemented)

1. Extend checkout with an address form only after the client approves fields, country rules, contact format, serviceability and copy. Validate in the browser for usability and again on the server; ignore client-supplied totals, shipping fees and eligibility decisions.
2. Calculate the complete amount server-side from the current product price plus an approved shipping/tax calculation. Save the exact item, shipping and tax snapshots associated with the order before creating the Cashfree order. Payment amount and order amount must use that same snapshot.
3. Because the order baseline is missing, do not choose a production table definition yet. Preferred review candidate: a separate one-per-order shipping-address snapshot with a foreign key to orders, explicit structured fields, and no client writes. The owner must approve the migration and actual existing order key/types first.
4. Apply RLS so a customer can SELECT only the address joined to an order whose customer_user_id equals auth.uid(); authorized staff can read it for fulfillment. Keep address writes on the trusted checkout/server path. Restrict selected columns/grants and never return addresses to unrelated public routes.
5. Add an Admin fulfillment detail view with address, dispatch status, carrier/tracking fields only after business decisions. Add an owner-only customer order detail view for that order’s own delivery information. Keep payment provider IDs, raw webhook data and internal notes out of customer responses.
6. Do not copy address data to Cashfree order notes or logs. Send only provider-required fields after confirming Cashfree’s requirements. Audit Admin changes and define whether address edits are allowed after payment.
7. Test cross-account read denial, unauthenticated denial, staff access, checkout failure, incomplete/invalid address, guest checkout, signed-in checkout, fee/total consistency, payment-return verification, tracking visibility, and retention/cleanup using synthetic staging records only.

## Required gates

- Client approves shipping fields and policies in phase-7-client-decisions.md.
- Project owner supplies the authoritative order/payment baseline requested in phase-7-schema-baseline-request.md.
- Staging project/ref, credentials and RLS setup are verified before any live test.
- No production migration or record changes are part of Phase 7.
