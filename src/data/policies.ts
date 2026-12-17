export type PolicySlug =
  | "returns"
  | "refunds"
  | "cancellations"
  | "shipping-delivery"
  | "payments"
  | "silver-authenticity"
  | "product-care"
  | "lifetime-exchange-buyback"
  | "privacy"
  | "terms"
  | "grievance-redressal"
  | "seller-contact";

export type PolicyBlock =
  { type: "paragraph"; text: string } | { type: "list"; items: readonly string[] };

export type StorePolicy = {
  slug: PolicySlug;
  title: string;
  shortTitle: string;
  description: string;
  reviewNote: string;
  sections: readonly {
    title: string;
    blocks: readonly PolicyBlock[];
  }[];
  related: readonly PolicySlug[];
};

export const storePolicies = [
  {
    slug: "returns",
    title: "Return & Exchange Policy",
    shortTitle: "Returns & exchanges",
    description: "The return and exchange terms supplied for Atharava Jewels orders.",
    reviewNote:
      "Return-channel, pickup and shipping-fee details still need approval. Use the Enquiries page to contact the team while this page is under review.",
    sections: [
      {
        title: "Return and exchange window",
        blocks: [
          {
            type: "paragraph",
            text: "You can request a return or an exchange within 7 days from the date of delivery.",
          },
          {
            type: "paragraph",
            text: "Requests made after 7 days from delivery cannot be accepted, except under the Lifetime Exchange & Buyback Policy.",
          },
        ],
      },
      {
        title: "Eligibility",
        blocks: [
          {
            type: "list",
            items: [
              "The product must be unused, unworn, and in the same condition in which you received it.",
              "It must be in its original packaging, with all tags, the certificate of authenticity, the invoice, and any free gifts that came with it.",
              "It must be free of scratches, dents, or damage caused after delivery.",
            ],
          },
        ],
      },
      {
        title: "Items that cannot be returned or exchanged",
        blocks: [
          {
            type: "paragraph",
            text: "Personalised or engraved pieces cannot be returned or exchanged unless the item arrived damaged, defective, or different from what you ordered.",
          },
        ],
      },
      {
        title: "Damaged, defective, or incorrect items",
        blocks: [
          {
            type: "paragraph",
            text: "If your order arrives damaged, has a manufacturing defect, or is different from what you ordered, contact us within 7 days of delivery with your order number and clear photos of the item and packaging.",
          },
          {
            type: "paragraph",
            text: "Once the claim is verified, we will offer a free replacement or a full refund, at your choice.",
          },
        ],
      },
      {
        title: "Requesting a return or exchange",
        blocks: [
          {
            type: "paragraph",
            text: "Contact us through Enquiries with your order number and reason for the request. Pack the item securely in its original packaging with its tags, certificate, and invoice. Returned items go through a quality check.",
          },
          {
            type: "paragraph",
            text: "If an item does not meet the eligibility conditions above, we will not be able to accept the return or exchange and will ship it back to you.",
          },
        ],
      },
      {
        title: "Exchanges",
        blocks: [
          {
            type: "list",
            items: [
              "You can exchange an item for a different size, design, or product.",
              "If the new item costs more, you pay the difference. If it costs less, we refund the difference as described in the Refund Policy.",
              "Exchanges are subject to stock availability.",
            ],
          },
        ],
      },
    ],
    related: ["refunds", "cancellations", "lifetime-exchange-buyback"],
  },
  {
    slug: "refunds",
    title: "Refund Policy",
    shortTitle: "Refunds",
    description: "When refunds are available and how approved refunds are returned.",
    reviewNote:
      "The refund initiation timeline and support contact details still need approval. No processing-time estimate is shown here.",
    sections: [
      {
        title: "When a refund is available",
        blocks: [
          {
            type: "list",
            items: [
              "A return is approved after the quality check.",
              "An order is cancelled before dispatch.",
              "We cancel an order, for example because an item is out of stock.",
              "An item arrives damaged, defective, or incorrect and you choose a refund instead of a replacement.",
            ],
          },
        ],
      },
      {
        title: "How refunds are paid",
        blocks: [
          {
            type: "paragraph",
            text: "Orders are prepaid, so refunds go back to the original payment method: UPI, card, net banking, or wallet.",
          },
          {
            type: "paragraph",
            text: "Your bank or payment provider may take a few more working days to show the amount in your account.",
          },
        ],
      },
      {
        title: "What is refunded",
        blocks: [
          {
            type: "list",
            items: [
              "The price you paid for the item, including GST.",
              "Shipping charges are refunded only if the item arrived damaged, defective, or incorrect, or if we cancelled the order.",
              "If you used a coupon or offer, the refund is the amount you actually paid.",
            ],
          },
        ],
      },
      {
        title: "Questions about a refund",
        blocks: [
          {
            type: "paragraph",
            text: "If you have not received an expected refund, contact us through Enquiries and include your order number.",
          },
        ],
      },
    ],
    related: ["returns", "cancellations", "payments"],
  },
  {
    slug: "cancellations",
    title: "Cancellation Policy",
    shortTitle: "Cancellations",
    description: "The cancellation terms supplied for Atharava Jewels orders.",
    reviewNote:
      "The store's cancellation request channel and notification methods still need approval.",
    sections: [
      {
        title: "Cancellation by you",
        blocks: [
          {
            type: "paragraph",
            text: "You can cancel your order at any time before it is dispatched. Contact us through Enquiries with your order number.",
          },
          {
            type: "paragraph",
            text: "After an order is dispatched, it cannot be cancelled. You can instead request a return within 7 days of delivery under the Return & Exchange Policy.",
          },
          {
            type: "paragraph",
            text: "Personalised or engraved orders cannot be cancelled once production of the personalisation has started.",
          },
        ],
      },
      {
        title: "Cancellation by us",
        blocks: [
          {
            type: "list",
            items: [
              "The item is out of stock or no longer available.",
              "There is an error in the price or product details shown on the website.",
              "We cannot deliver to your address or pin code.",
            ],
          },
          {
            type: "paragraph",
            text: "If we cancel your order, we will notify you and refund the full amount paid to your original payment method, as described in the Refund Policy.",
          },
        ],
      },
    ],
    related: ["returns", "refunds", "shipping-delivery"],
  },
  {
    slug: "shipping-delivery",
    title: "Shipping & Delivery Policy",
    shortTitle: "Shipping & delivery",
    description: "Where Atharava Jewels ships and how delivery issues are handled.",
    reviewNote:
      "Dispatch and delivery estimates, shipping charges, courier partners and support contacts still need approval.",
    sections: [
      {
        title: "Where we ship",
        blocks: [
          {
            type: "paragraph",
            text: "We currently ship only to addresses within India. We do not ship internationally at this time.",
          },
        ],
      },
      {
        title: "Order tracking",
        blocks: [
          {
            type: "paragraph",
            text: "Once your order is dispatched, we will send you the courier name and tracking link through the contact channel used for your order.",
          },
        ],
      },
      {
        title: "Failed delivery",
        blocks: [
          {
            type: "paragraph",
            text: "Please make sure your address, pin code, and phone number are correct. If an order is returned to us because the address was wrong or nobody was available to receive it, we will contact you to reship it. Reshipping charges may apply. If you choose not to reship, we will refund the order amount minus shipping charges.",
          },
        ],
      },
      {
        title: "Damaged or tampered packages",
        blocks: [
          {
            type: "paragraph",
            text: "Please do not accept a package that looks opened, tampered with, or badly damaged. Report it promptly through Enquiries.",
          },
        ],
      },
    ],
    related: ["returns", "refunds", "cancellations"],
  },
  {
    slug: "payments",
    title: "Payments Policy",
    shortTitle: "Payments",
    description: "Accepted payment methods and payment terms supplied for Atharava Jewels.",
    reviewNote:
      "The payment provider, invoice access, EMI options and failed-payment resolution time still need approval.",
    sections: [
      {
        title: "Prepaid orders only",
        blocks: [
          {
            type: "paragraph",
            text: "All orders must be paid in full online at the time of ordering. Cash on Delivery (COD) is not available.",
          },
        ],
      },
      {
        title: "Accepted payment methods",
        blocks: [
          {
            type: "list",
            items: ["UPI", "Credit and debit cards", "Net banking", "Wallets"],
          },
        ],
      },
      {
        title: "Prices and taxes",
        blocks: [
          {
            type: "paragraph",
            text: "All prices on our website are in Indian Rupees (INR) and include GST.",
          },
        ],
      },
      {
        title: "Failed or duplicate payments",
        blocks: [
          {
            type: "paragraph",
            text: "If money is deducted but your order is not confirmed, or if you are charged twice, the amount is usually reversed automatically by your bank or payment partner. If it has not been reversed, contact us through Enquiries with the transaction details.",
          },
        ],
      },
    ],
    related: ["refunds", "cancellations", "shipping-delivery"],
  },
  {
    slug: "silver-authenticity",
    title: "Silver Authenticity & Hallmark Policy",
    shortTitle: "Silver authenticity",
    description: "The supplied authenticity and hallmark terms for 925 sterling silver.",
    reviewNote:
      "The source states that the jewellery is 925 sterling silver and that every order has a certificate, but the live catalogue does not yet contain silver products. Hallmark status and stone descriptions are also awaiting confirmation. These terms remain a review draft.",
    sections: [
      {
        title: "925 sterling silver",
        blocks: [
          {
            type: "paragraph",
            text: "The supplied policy describes jewellery made of 925 sterling silver, which is 92.5% pure silver mixed with other metals for strength.",
          },
          {
            type: "paragraph",
            text: "The source policy says every order comes with a certificate of authenticity. The certificate contents and hallmark status need confirmation before this policy can be final.",
          },
        ],
      },
      {
        title: "Plating",
        blocks: [
          {
            type: "paragraph",
            text: "The supplied policy describes some pieces as plated with rhodium or gold over 925 sterling silver for shine and colour. Where a piece is plated, the product page should say so. Plating is a surface finish; the piece underneath remains 925 sterling silver.",
          },
        ],
      },
      {
        title: "Stones and purity questions",
        blocks: [
          {
            type: "paragraph",
            text: "Stone details and the process for handling a purity concern still need confirmation. Contact the team through Enquiries with your order number if you have a question about a piece.",
          },
        ],
      },
    ],
    related: ["product-care", "returns", "seller-contact"],
  },
  {
    slug: "product-care",
    title: "Product Care Policy",
    shortTitle: "Product care",
    description: "Care and arrival-defect terms supplied for Atharava Jewels products.",
    reviewNote:
      "The source's care recommendations are marked optional and are not included. Confirm the material-specific care guidance before publication.",
    sections: [
      {
        title: "Plating",
        blocks: [
          {
            type: "paragraph",
            text: "The supplied policy states that plating is a surface finish that wears with normal use over time, and that fading, wear, or colour change of plating is not a defect covered by warranty, return, or exchange.",
          },
        ],
      },
      {
        title: "Defects on arrival",
        blocks: [
          {
            type: "paragraph",
            text: "If a product arrives damaged or with a manufacturing defect, contact us within 7 days of delivery under the Return & Exchange Policy. The supplied policy provides a free replacement or full refund for a verified claim.",
          },
        ],
      },
    ],
    related: ["returns", "silver-authenticity"],
  },
  {
    slug: "lifetime-exchange-buyback",
    title: "Lifetime Exchange & Buyback Policy",
    shortTitle: "Lifetime exchange & buyback",
    description: "The eligibility terms supplied for lifetime exchange and buyback.",
    reviewNote:
      "Exchange and buyback percentages, valuation basis, payout timing and several eligibility choices are unresolved. No value or payout promise is shown here.",
    sections: [
      {
        title: "Exchange and buyback",
        blocks: [
          {
            type: "paragraph",
            text: "The supplied policy describes lifetime exchange of eligible products for a new product from the website, and buyback of eligible products.",
          },
          {
            type: "paragraph",
            text: "Exchange value, buyback value and buyback payout timing must be confirmed before customers can rely on this policy.",
          },
        ],
      },
      {
        title: "Eligibility conditions supplied for review",
        blocks: [
          {
            type: "list",
            items: [
              "The product must have been bought from Atharava Jewels, on the website or through an authorised channel.",
              "You must share the original invoice or order number and certificate of authenticity.",
              "The product must not be broken or missing parts or stones. Normal wear, including plating wear, is accepted.",
            ],
          },
        ],
      },
      {
        title: "Starting a request",
        blocks: [
          {
            type: "paragraph",
            text: "Contact the team through Enquiries with your order number and photos of the product. Pickup, return-address and payment arrangements are awaiting confirmation.",
          },
        ],
      },
    ],
    related: ["returns", "refunds", "silver-authenticity"],
  },
  {
    slug: "privacy",
    title: "Privacy Policy",
    shortTitle: "Privacy",
    description: "How the supplied privacy-policy draft describes personal data and its use.",
    reviewNote:
      "The legal entity, privacy contact, registered address, retention details and applicable statutory wording need confirmation and legal review.",
    sections: [
      {
        title: "Data we collect",
        blocks: [
          {
            type: "list",
            items: [
              "Contact details: name, email address, phone number, and delivery and billing addresses.",
              "Order details: the products you buy, order history, and returns.",
              "Payment details: payment status and transaction IDs.",
              "Device and usage data: IP address, browser type, pages visited, and cookies.",
              "Information you send us, such as messages, reviews, or photos for a return claim.",
            ],
          },
        ],
      },
      {
        title: "Why we use your data",
        blocks: [
          {
            type: "list",
            items: [
              "To process, ship, and deliver orders, and handle returns, refunds, exchanges, and buyback.",
              "To send order updates by email, SMS, or WhatsApp.",
              "To respond to questions and complaints.",
              "To prevent fraud and keep the website secure.",
              "To send offers and news only with your agreement. You can unsubscribe at any time.",
              "To meet legal, tax, and accounting requirements.",
            ],
          },
        ],
      },
      {
        title: "Consent and sharing",
        blocks: [
          {
            type: "paragraph",
            text: "The supplied draft says that placing an order is consent to use data for the purposes above. Consent withdrawal details are awaiting confirmation.",
          },
          {
            type: "paragraph",
            text: "The supplied draft says personal data is not sold and is shared as needed with courier and logistics partners, payment gateways, service providers, and government authorities when required by law.",
          },
        ],
      },
      {
        title: "Cookies and retention",
        blocks: [
          {
            type: "paragraph",
            text: "The supplied draft says cookies are used to keep visitors signed in, remember the cart, and understand website usage. Turning off cookies in browser settings may affect some features.",
          },
          {
            type: "paragraph",
            text: "The draft says data is kept only as long as needed for these purposes or as long as the law requires, then deleted or made anonymous. The actual retention periods need confirmation.",
          },
        ],
      },
      {
        title: "Your choices and rights",
        blocks: [
          {
            type: "list",
            items: [
              "Get a summary of personal data held and how it is used.",
              "Ask to correct, complete, or update personal data.",
              "Ask to erase data unless the law requires it to be kept.",
              "Withdraw consent.",
              "Have data grievances addressed.",
              "Nominate another person to exercise these rights in case of death or incapacity.",
            ],
          },
          {
            type: "paragraph",
            text: "Contact and escalation details for privacy requests are awaiting confirmation.",
          },
        ],
      },
      {
        title: "Security and children",
        blocks: [
          {
            type: "paragraph",
            text: "The supplied draft describes reasonable security measures, including HTTPS, and says visitors will be informed of a data breach as required by law. It also says the website is intended for people aged 18 and above and that personal data is not knowingly collected from children without verifiable parent or guardian consent.",
          },
        ],
      },
      {
        title: "Changes and contact",
        blocks: [
          {
            type: "paragraph",
            text: "The latest version should appear on this page with its last-updated date. Privacy contact details and the registered address are awaiting confirmation.",
          },
        ],
      },
    ],
    related: ["terms", "grievance-redressal", "seller-contact"],
  },
  {
    slug: "terms",
    title: "Terms & Conditions",
    shortTitle: "Terms & conditions",
    description: "Terms supplied for using the Atharava Jewels website and placing orders.",
    reviewNote:
      "The legal entity, production URL, jurisdiction city and legal review are still required before these terms can be final.",
    sections: [
      {
        title: "Eligibility and accounts",
        blocks: [
          {
            type: "paragraph",
            text: "You must be at least 18 years old and able to enter into a binding contract under Indian law to place an order. If you are under 18, you may use the website only with the involvement of a parent or guardian.",
          },
          {
            type: "list",
            items: [
              "You are responsible for keeping your login details safe and for activity on your account.",
              "Please give correct and complete details when you sign up and place orders.",
            ],
          },
        ],
      },
      {
        title: "Products, prices and orders",
        blocks: [
          {
            type: "list",
            items: [
              "We try to show products, prices, and details accurately. Colours may look slightly different on different screens.",
              "Prices are in INR and include GST. Prices and offers can change without notice; the price shown when you place your order applies.",
              "If a product is listed at an incorrect price because of an error, we may cancel the order and refund you in full.",
              "An order is confirmed only after full payment is received and an order confirmation is sent.",
            ],
          },
          {
            type: "paragraph",
            text: "Returns, refunds, cancellations, shipping, and payments are governed by the related policies on this website.",
          },
        ],
      },
      {
        title: "Website content and use",
        blocks: [
          {
            type: "paragraph",
            text: "The supplied draft says website content, including the brand name, logo, designs, photos, and text, belongs to the legal entity operating the store. The legal entity is awaiting confirmation.",
          },
          {
            type: "list",
            items: [
              "Do not use the website for an unlawful purpose, fraudulent orders, misuse of offers or coupons, or to harm the website or other users.",
              "Accounts that break these terms may be suspended or closed.",
              "Reviews, photos, or comments you post must be honest and must not be abusive, false, or unlawful.",
            ],
          },
        ],
      },
      {
        title: "Liability, governing law and changes",
        blocks: [
          {
            type: "paragraph",
            text: "The supplied draft limits liability for product or order claims to the amount paid for the product and excludes indirect losses and delays outside the store's control. This clause requires legal review.",
          },
          {
            type: "paragraph",
            text: "The supplied draft says these terms are governed by the laws of India. The city and court-jurisdiction clause are awaiting confirmation. The version on the website when an order is placed is intended to apply to that order.",
          },
        ],
      },
    ],
    related: ["returns", "refunds", "cancellations", "privacy"],
  },
  {
    slug: "grievance-redressal",
    title: "Grievance Redressal Policy",
    shortTitle: "Grievance redressal",
    description: "How to raise an order or website grievance with Atharava Jewels.",
    reviewNote:
      "Grievance Officer identity and contact details must be confirmed and published before this policy is final.",
    sections: [
      {
        title: "Customer support",
        blocks: [
          {
            type: "paragraph",
            text: "For an issue with an order, product, payment, or delivery, contact the team through Enquiries and include your name, order number, and a description of the issue with any relevant photos or documents.",
          },
        ],
      },
      {
        title: "Grievance Officer",
        blocks: [
          {
            type: "paragraph",
            text: "The supplied policy says a Grievance Officer has been appointed, but the name, designation, email, phone, and address still need confirmation.",
          },
        ],
      },
      {
        title: "Acknowledgement and resolution",
        blocks: [
          {
            type: "paragraph",
            text: "The supplied policy states that complaints will be acknowledged within 48 hours and resolved within one month of receipt. These terms are retained for review and require legal approval before publication.",
          },
        ],
      },
    ],
    related: ["privacy", "seller-contact", "terms"],
  },
  {
    slug: "seller-contact",
    title: "Seller & Contact Information",
    shortTitle: "Seller & contact",
    description: "Seller identity and support disclosures for Atharava Jewels.",
    reviewNote:
      "This page cannot be completed until the legal seller, registered address, GSTIN, support contacts and Grievance Officer details are confirmed.",
    sections: [
      {
        title: "Seller details",
        blocks: [
          {
            type: "paragraph",
            text: "The supplied policy identifies the seller fields that must be published: legal entity name, registered address, GSTIN and website URL. Those business details have not been supplied yet.",
          },
        ],
      },
      {
        title: "Customer support and grievance contact",
        blocks: [
          {
            type: "paragraph",
            text: "Support email, phone or WhatsApp number, support hours, and Grievance Officer details are awaiting confirmation. For a general enquiry, use the Enquiries page.",
          },
        ],
      },
    ],
    related: ["grievance-redressal", "privacy", "terms"],
  },
] as const satisfies readonly StorePolicy[];

export function getStorePolicy(slug: string) {
  return storePolicies.find((policy) => policy.slug === slug);
}
