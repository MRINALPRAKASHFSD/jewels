import { describe, expect, it, beforeEach } from "vitest";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { initiateCheckoutSchema } from "../lib/payment/checkout-schema";
import { verifyCashfreeWebhook, extractPaymentMethod } from "../lib/payment/cashfree";
import { buildCashfreeReturnUrl, resolveCashfreeReturnOrigin } from "../lib/payment/return-url";
import { cashfreeAmountsMatch, classifyCashfreePaymentStatus } from "../lib/payment/payment-status";

const migrationPath = path.resolve(
  process.cwd(),
  "supabase/migrations/20261219130000_atomic_cashfree_payment_status.sql",
);
const adminOrdersPath = path.resolve(process.cwd(), "src/lib/admin/data.ts");

describe("Cashfree checkout validation", () => {
  it("accepts guest/customer contact fields and normalizes email", () => {
    const result = initiateCheckoutSchema.parse({
      productId: "123e4567-e89b-12d3-a456-426614174000",
      productSlug: "celestial-ring",
      customerName: "  Asha Sharma  ",
      customerEmail: " ASHA@EXAMPLE.COM ",
      customerPhone: "9876543210",
    });
    expect(result.customerName).toBe("Asha Sharma");
    expect(result.customerEmail).toBe("asha@example.com");
    expect(result.productSlug).toBe("celestial-ring");
  });

  it("rejects malformed email, short phone, empty names, and invalid product IDs", () => {
    const result = initiateCheckoutSchema.safeParse({
      productId: "not-a-uuid",
      productSlug: "invalid slug",
      customerName: " ",
      customerEmail: "not-an-email",
      customerPhone: "123",
    });
    expect(result.success).toBe(false);
  });

  it("does not accept client amounts, ownership IDs, or callback origins", () => {
    const result = initiateCheckoutSchema.parse({
      productId: "123e4567-e89b-12d3-a456-426614174000",
      productSlug: "celestial-ring",
      customerName: "Asha Sharma",
      customerEmail: "asha@example.com",
      customerPhone: "9876543210",
      amount: 1,
      currency: "USD",
      customerUserId: "attacker-id",
      returnOrigin: "https://attacker.example",
    });
    expect(result).not.toHaveProperty("amount");
    expect(result).not.toHaveProperty("currency");
    expect(result).not.toHaveProperty("customerUserId");
    expect(result).not.toHaveProperty("returnOrigin");
  });
});

describe("Cashfree return origin", () => {
  it("requires a configured HTTPS origin in production", () => {
    expect(
      resolveCashfreeReturnOrigin("https://shop.example", "https://attacker.example", "production"),
    ).toBe("https://shop.example");
    expect(() =>
      resolveCashfreeReturnOrigin(undefined, "https://attacker.example", "production"),
    ).toThrow();
    expect(() =>
      resolveCashfreeReturnOrigin("http://shop.example", undefined, "production"),
    ).toThrow();
  });

  it("allows only loopback request origins for unconfigured local sandbox", () => {
    expect(
      resolveCashfreeReturnOrigin(undefined, "http://localhost:5173/checkout", "sandbox"),
    ).toBe("http://localhost:5173");
    expect(() =>
      resolveCashfreeReturnOrigin(undefined, "https://attacker.example", "sandbox"),
    ).toThrow();
  });

  it("builds a same-origin callback with encoded retry details", () => {
    const url = new URL(
      buildCashfreeReturnUrl(
        "https://shop.example",
        "123e4567-e89b-12d3-a456-426614174000",
        "123e4567-e89b-12d3-a456-426614174001",
        "silver-ring & rose",
      ),
    );
    expect(url.origin).toBe("https://shop.example");
    expect(url.pathname).toBe("/checkout/return");
    expect(url.searchParams.get("productId")).toBe("123e4567-e89b-12d3-a456-426614174001");
    expect(url.searchParams.get("slug")).toBe("silver-ring & rose");
  });
});

describe("Cashfree status validation", () => {
  it("compares amounts to paise and currencies without accepting mismatches", () => {
    expect(cashfreeAmountsMatch(1250.5, 1250.5, "INR", "inr")).toBe(true);
    expect(cashfreeAmountsMatch(1250.5, 1, "INR", "INR")).toBe(false);
    expect(cashfreeAmountsMatch(1250.5, 1250.5, "INR", "USD")).toBe(false);
    expect(cashfreeAmountsMatch(Number.NaN, 1250.5, "INR", "INR")).toBe(false);
  });

  it("classifies paid, pending, failed and cancelled provider states safely", () => {
    expect(classifyCashfreePaymentStatus("SUCCESS", "PAID")).toBe("paid");
    expect(classifyCashfreePaymentStatus("PENDING", "ACTIVE")).toBe("pending");
    expect(classifyCashfreePaymentStatus("FAILED", "ACTIVE")).toBe("failed");
    expect(classifyCashfreePaymentStatus("USER_DROPPED", "ACTIVE")).toBe("cancelled");
    expect(classifyCashfreePaymentStatus("FAILED", "PAID")).toBe("pending");
    expect(classifyCashfreePaymentStatus("FUTURE_UNKNOWN", "ACTIVE")).toBe("pending");
    expect(classifyCashfreePaymentStatus("FUTURE_UNKNOWN", "UNKNOWN")).toBeNull();
  });

  it("extracts payment method without retaining provider payment details", () => {
    expect(extractPaymentMethod({ upi: { vpa: "private@upi" } })).toBe("upi");
    expect(extractPaymentMethod({ card: { number: "masked" } })).toBe("card");
    expect(extractPaymentMethod({})).toBe("unknown");
  });
});

describe("Cashfree webhook signature verification", () => {
  const secretKey = "test-only-cashfree-secret";

  beforeEach(() => {
    process.env["CASHFREE_APP_ID"] = "test-app-id";
    process.env["CASHFREE_SECRET_KEY"] = secretKey;
    process.env["CASHFREE_ENVIRONMENT"] = "sandbox";
  });

  it("accepts only a signature over the exact original request body", () => {
    const timestamp = "1729579200";
    const rawBody = '{ "type":"PAYMENT_SUCCESS_WEBHOOK" }';
    const signature = crypto
      .createHmac("sha256", secretKey)
      .update(timestamp + rawBody)
      .digest("base64");

    expect(verifyCashfreeWebhook(rawBody, timestamp, signature)).toBe(true);
    expect(verifyCashfreeWebhook(rawBody.replace(/\s/g, ""), timestamp, signature)).toBe(false);
    expect(verifyCashfreeWebhook(rawBody, timestamp, "malformed")).toBe(false);
  });
});

describe("Payment migration and Admin regression contracts", () => {
  it("locks each order, validates amounts, preserves paid state, and limits RPC execution", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");
    expect(sql).toContain("FOR UPDATE");
    expect(sql).toContain("round(current_order.amount::numeric, 2)");
    expect(sql).toContain("ignored_terminal_paid");
    expect(sql).toContain("ON CONFLICT (order_id) DO UPDATE");
    expect(sql).toContain("SECURITY DEFINER");
    expect(sql).toContain("FROM PUBLIC, anon, authenticated");
    expect(sql).toContain("TO service_role");
    expect(sql).toContain("requires a unique payments(order_id) key");
    expect(sql).not.toMatch(/CREATE\s+TABLE/i);
  });

  it("keeps Admin order status and payment status reads on the existing protected view", () => {
    const source = fs.readFileSync(adminOrdersPath, "utf8");
    expect(source).toContain('.from("admin_orders")');
    expect(source).toContain("order_status");
    expect(source).toContain("payment_status");
    expect(source).toContain("payment_method");
    expect(source).not.toMatch(/gateway_payment_id|raw_webhook/);
  });
});

describe("Cashfree client bundle secret check", () => {
  it("keeps Cashfree and Supabase service credentials out of the client bundle", () => {
    const clientDir = path.resolve(process.cwd(), "dist/client");
    if (!fs.existsSync(clientDir)) return;

    const files = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const fullPath = path.join(dir, entry.name);
        return entry.isDirectory()
          ? files(fullPath)
          : entry.name.endsWith(".js") || entry.name.endsWith(".map")
            ? [fullPath]
            : [];
      });

    expect(files(clientDir).length).toBeGreaterThan(0);
    for (const file of files(clientDir)) {
      const content = fs.readFileSync(file, "utf8");
      expect(content).not.toContain("CASHFREE_SECRET_KEY");
      expect(content).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
      expect(content).not.toContain("x-client-secret");
    }
  });
});
