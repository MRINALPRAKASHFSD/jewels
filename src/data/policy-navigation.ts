import type { PolicySlug } from "./policies";

/** Public policy navigation only. Keep unapproved policy copy out of storefront bundles. */
export type PolicyNavigationItem = {
  slug: PolicySlug;
  title: string;
  shortTitle: string;
  related: readonly PolicySlug[];
};

export const policyNavigation = [
  {
    slug: "returns",
    title: "Return & Exchange Policy",
    shortTitle: "Returns & exchanges",
    related: ["refunds", "cancellations", "lifetime-exchange-buyback"],
  },
  {
    slug: "refunds",
    title: "Refund Policy",
    shortTitle: "Refunds",
    related: ["returns", "cancellations", "payments"],
  },
  {
    slug: "cancellations",
    title: "Cancellation Policy",
    shortTitle: "Cancellations",
    related: ["returns", "refunds", "shipping-delivery"],
  },
  {
    slug: "shipping-delivery",
    title: "Shipping & Delivery Policy",
    shortTitle: "Shipping & delivery",
    related: ["returns", "refunds", "cancellations"],
  },
  {
    slug: "payments",
    title: "Payments Policy",
    shortTitle: "Payments",
    related: ["refunds", "cancellations", "shipping-delivery"],
  },
  {
    slug: "silver-authenticity",
    title: "Silver Authenticity & Hallmark Policy",
    shortTitle: "Silver authenticity",
    related: ["product-care", "returns", "seller-contact"],
  },
  {
    slug: "product-care",
    title: "Product Care Policy",
    shortTitle: "Product care",
    related: ["returns", "silver-authenticity"],
  },
  {
    slug: "lifetime-exchange-buyback",
    title: "Lifetime Exchange & Buyback Policy",
    shortTitle: "Lifetime exchange & buyback",
    related: ["returns", "refunds", "silver-authenticity"],
  },
  {
    slug: "privacy",
    title: "Privacy Policy",
    shortTitle: "Privacy",
    related: ["terms", "grievance-redressal", "seller-contact"],
  },
  {
    slug: "terms",
    title: "Terms & Conditions",
    shortTitle: "Terms & conditions",
    related: ["returns", "refunds", "cancellations", "privacy"],
  },
  {
    slug: "grievance-redressal",
    title: "Grievance Redressal Policy",
    shortTitle: "Grievance redressal",
    related: ["privacy", "seller-contact", "terms"],
  },
  {
    slug: "seller-contact",
    title: "Seller & Contact Information",
    shortTitle: "Seller & contact",
    related: ["grievance-redressal", "privacy", "terms"],
  },
] as const satisfies readonly PolicyNavigationItem[];

export function getPolicyNavigation(slug: string) {
  return policyNavigation.find((policy) => policy.slug === slug);
}
