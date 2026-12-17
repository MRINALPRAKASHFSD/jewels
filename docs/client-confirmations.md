# Client confirmations required before publication

## Publication safeguards in this PR

All twelve policy routes remain in the storefront navigation. Each route now renders its title, a clear review-draft state, related-policy links and the existing enquiries navigation, but no policy clauses. The route copy says it is not an operative customer policy and does not set order terms. `src/data/policies.ts` retains the supplied draft clauses in the repository; public components use only `src/data/policy-navigation.ts`, so the unapproved policy text is not sent in the storefront bundle. `noindex, nofollow` remains supplemental metadata, not the access restriction.

The supplied DOCX labels some clauses `Suggested`. Those are options for the client to decide, not instructions from the user. They have not been added to the policy drafts. No replacement commercial terms were invented.

## About Us facts and source traceability

The About page copy is based on the client-supplied `about-us-copy.md` and matching `about-us.html`. Those files state that Lt. Lokesh Babbar opened a small shop in Meerut Cantt in 1989 selling silver coins; name Mr. Atharava Babbar and Mr. Retesh Babbar as co-founders; and describe silver and gold as the current range. The copy is visibly marked for client confirmation. The production page has no Organization or FAQ structured data while these claims remain unconfirmed.

The supplied About files use image placeholders and do not provide founder or historical-shop photographs. This implementation does not create or imply those photographs. The co-founder biography text in the source is explicitly placeholder text and is not used.

Confirm the historical account, date and location, founder attribution, co-founder names and roles, present assortment, online availability and India delivery coverage. The existing catalogue has no approved 925 silver products. Add approved silver records through Admin before describing silver as available. Keep approved product names, prices, images, categories, certification, stone details and care instructions grounded in Admin records; no products or product details were invented for this PR.

## Commercial and policy commitments needing approval

The following are present in the supplied policy source or its derived review copy. They remain unavailable on public policy routes until approved.

### Returns and exchanges

- The 7-day return/exchange request window and separate 7-day damaged, defective or incorrect-item notice period.
- Eligibility requirements, original packaging/tags/certificate/invoice/free gifts, condition checks and returning rejected items at the customer’s expense.
- The exception for personalized or engraved items, and the promised free replacement or full refund after a verified arrival issue.
- Exchange eligibility, stock availability, price-difference collection/refund, and the reference to lifetime exchange as an exception after the return window.
- The request channel, reverse pickup coverage, return address, pickup/return shipping charges, and who pays in each case.
- DOCX options not adopted: non-returnable earrings or vouchers, unboxing-video requests, and free return shipping for defects versus a reverse-pickup fee for other returns.

### Refunds

- Refund eligibility after quality checks, pre-dispatch cancellations, store cancellation, or a verified damaged/defective/incorrect item.
- The original payment method and the listed UPI, card, net-banking and wallet methods.
- The refund amount: item price including GST, when shipping is refunded, and how coupon/offer discounts affect it.
- The refund initiation period, bank/payment-provider posting period, and the option of store credit (suggested in the DOCX, not adopted).

### Cancellations

- Customer cancellation any time before dispatch, non-cancellation after dispatch, and the return alternative after delivery.
- The point at which personalized/engraved work can no longer be cancelled.
- Store cancellation grounds (unavailable stock, incorrect price/details, undeliverable pin code), customer notification channels, and full-refund handling.
- Fraud/misuse as an additional cancellation ground is only a DOCX suggestion and was not adopted.

### Shipping and delivery

- India-only delivery and no international shipping.
- Dispatch, personalization and delivery estimates, free-shipping threshold, shipping charge and courier partners.
- Tracking delivery channels and the failed-delivery process, including possible reshipping charges and refunding less shipping charges.
- Instructions for refusing/reporting tampered or damaged packages and the response channel.
- Unboxing-video evidence is only a DOCX suggestion and was not adopted.

### Payments

- Prepaid-only orders and the restriction that Cash on Delivery is unavailable.
- Supported methods, payment gateway, EMI/other options, invoice availability and payment-failure support process.
- INR pricing including GST, GST invoice availability, and the claim that failed or duplicate charges usually reverse automatically.
- The payment-reversal timeline.

### Silver authenticity, care and warranty

- The 925 sterling-silver composition claim, certificate with every order, hallmark status, plating/material statements and stone descriptions.
- How customers raise a purity concern and whether testing costs are reimbursed (reimbursement is only a DOCX suggestion).
- The statement that plating is not covered by warranty and that fading/wear/colour change is not a defect eligible for warranty, return or exchange.
- Material-specific care instructions (the listed care recommendations are DOCX suggestions and were not adopted).
- The 7-day arrival-defect period and promised free replacement or full refund.

### Lifetime exchange and buyback

- The lifetime/at-any-time exchange and buyback representation and which products/channels qualify.
- Exchange and buyback percentages, valuation basis, effect of original discounts/shipping, payout method and payout timing.
- Proof requirements, condition rules, normal wear, pickup/return arrangements and quality checks.
- Treatment of personalized/engraved pieces and repeat exchanges/store-credit purchases (the related valuation clauses are DOCX suggestions and were not adopted).

### Privacy

- Data collected and its uses; marketing consent and unsubscribe; claims about selling/sharing data; order-based consent and withdrawal; cookies; retention/deletion; user rights; privacy contact/escalation; security and breach notices; age/children rules; and applicable statutory references.
- Legal entity, privacy contact, registered address, retention periods and the current effect/timing of cited laws and rules.

### Terms and conditions

- Age/contract eligibility, account responsibilities, price and GST statements, price/offer changes, correcting pricing errors, order confirmation on full payment, and incorporation of the other policies.
- Legal ownership of content, use restrictions, account suspension, and rights to reuse customer reviews/photos/comments.
- The liability cap and excluded losses/delays, governing law, exclusive-jurisdiction city and consumer-commission wording.
- Legal entity, production website URL and all references to the public policies.

### Grievance redressal

- The claim that a Grievance Officer is appointed, their name/designation/contact/address, support details and hours.
- The 48-hour acknowledgement and one-month resolution commitments.
- National Consumer Helpline and e-Daakhil escalation links are DOCX suggestions and were not adopted.

### Seller and contact disclosures

- Legal entity/trading name, registered/principal address, GSTIN and production website URL.
- Customer-support email, phone/WhatsApp number and support hours.
- Grievance Officer identity and contact details.

## Legal review

The source DOCX recommends legal review. Counsel should review the privacy, terms, consumer-facing policies, seller disclosures and silver-authenticity language before publication. The DOCX also points to government publications for the Consumer Protection (E-Commerce) Rules and Digital Personal Data Protection Act/rules; confirm the applicable text and commencement details against current official publications before restoring any clauses to public routes.

The existing homepage copy in `src/data/content.ts` also contains craftsmanship-process statements (hand drawings, stone selection, one karigar, hallmarking) and an appointment/reply-within-an-hour representation. Those claims are outside the supplied About materials and are marked for client confirmation in the source; confirm them before treating them as verified business facts.
