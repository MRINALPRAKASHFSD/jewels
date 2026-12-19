export type PublicSiteSettings = {
  brandName: "Atharava Jewels";
  whatsappNumber: string;
  currency: "INR";
  contactEmail: string;
  socialLinks: Record<string, string>;
};

export const emptyPublicSiteSettings: PublicSiteSettings = {
  brandName: "Atharava Jewels",
  whatsappNumber: "",
  currency: "INR",
  contactEmail: "",
  socialLinks: {},
};

export function normalizeWhatsAppNumber(value: unknown): string {
  if (typeof value !== "string") return "";
  const digits = value.replace(/\D/g, "");
  if (
    digits.length < 10 ||
    digits.length > 15 ||
    digits === "910000000000" ||
    /^(\d)\1+$/.test(digits)
  ) {
    return "";
  }
  return digits;
}

function safeEmail(value: unknown): string {
  if (typeof value !== "string") return "";
  const email = value.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !/\.(example|invalid)$/i.test(email)
    ? email
    : "";
}

function safeSocialLinks(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).flatMap(([name, href]) => {
      if (typeof href !== "string") return [];
      try {
        const url = new URL(href);
        return url.protocol === "https:" ? [[name, url.toString()]] : [];
      } catch {
        return [];
      }
    }),
  );
}

/** Drop seeded demo contacts and placeholder social URLs before serving settings publicly. */
export function sanitizePublicSiteSettings(values: Record<string, unknown>): PublicSiteSettings {
  return {
    brandName: "Atharava Jewels",
    whatsappNumber: normalizeWhatsAppNumber(values["whatsappNumber"]),
    currency: "INR",
    contactEmail: safeEmail(values["contactEmail"]),
    socialLinks: safeSocialLinks(values["socialLinks"]),
  };
}
