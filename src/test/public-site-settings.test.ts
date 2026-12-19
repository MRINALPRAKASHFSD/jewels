import { describe, expect, it } from "vitest";
import {
  emptyPublicSiteSettings,
  normalizeWhatsAppNumber,
  sanitizePublicSiteSettings,
} from "@/lib/public-site-settings";

describe("public site settings", () => {
  it("does not turn the seeded demo WhatsApp number into a contact link", () => {
    expect(normalizeWhatsAppNumber("910000000000")).toBe("");
    expect(normalizeWhatsAppNumber("0000000000")).toBe("");
    expect(normalizeWhatsAppNumber("+91 98765 43210")).toBe("919876543210");
  });

  it("drops example emails and placeholder social links", () => {
    expect(
      sanitizePublicSiteSettings({
        brandName: "Élan",
        whatsappNumber: "910000000000",
        currency: "USD",
        contactEmail: "hello@elan.example",
        socialLinks: { instagram: "#", facebook: "javascript:alert(1)" },
      }),
    ).toEqual(emptyPublicSiteSettings);
  });

  it("keeps an explicitly configured valid WhatsApp number and secure social URLs", () => {
    expect(
      sanitizePublicSiteSettings({
        whatsappNumber: "+91 98765 43210",
        contactEmail: "hello@atharava.in",
        socialLinks: { instagram: "https://instagram.com/atharava" },
      }),
    ).toEqual({
      ...emptyPublicSiteSettings,
      whatsappNumber: "919876543210",
      contactEmail: "hello@atharava.in",
      socialLinks: { instagram: "https://instagram.com/atharava" },
    });
  });
});
