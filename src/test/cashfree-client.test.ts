import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCashfreeOrder } from "../lib/payment/cashfree";

const ORDER_ID = "123e4567-e89b-12d3-a456-426614174000";

describe("Cashfree server API client", () => {
  beforeEach(() => {
    vi.stubEnv("CASHFREE_APP_ID", "sandbox-app-id");
    vi.stubEnv("CASHFREE_SECRET_KEY", "sandbox-only-secret");
    vi.stubEnv("CASHFREE_ENVIRONMENT", "sandbox");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("creates an idempotent server order using the trusted amount and UTC expiry", async () => {
    vi.stubEnv("CASHFREE_WEBHOOK_URL", "https://shop.example/api/webhook/cashfree");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          cf_order_id: "90010001",
          order_id: ORDER_ID,
          payment_session_id: "test-payment-session",
          order_status: "ACTIVE",
          order_expiry_time: "2026-12-19T12:30:00.000Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await createCashfreeOrder({
      orderId: ORDER_ID,
      amount: 1499.5,
      currency: "INR",
      customerName: "Asha Sharma",
      customerEmail: "asha@example.com",
      customerPhone: "9876543210",
      returnUrl: "https://shop.example/checkout/return?order_id=123",
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = new Headers(init.headers);
    const request = JSON.parse(String(init.body)) as Record<string, unknown>;
    const orderMeta = request["order_meta"] as Record<string, unknown>;
    expect(url).toBe("https://sandbox.cashfree.com/pg/orders");
    expect(headers.get("x-api-version")).toBe("2026-01-01");
    expect(headers.get("x-idempotency-key")).toBe(ORDER_ID);
    expect(headers.get("x-client-secret")).toBe("sandbox-only-secret");
    expect(request["order_id"]).toBe(ORDER_ID);
    expect(request["order_amount"]).toBe(1499.5);
    expect(request["order_currency"]).toBe("INR");
    expect(orderMeta["notify_url"]).toBe("https://shop.example/api/webhook/cashfree");
    expect(String(request["order_expiry_time"])).toMatch(/Z$/);
    expect(result).toMatchObject({
      merchantOrderId: ORDER_ID,
      providerOrderId: "90010001",
      paymentSessionId: "test-payment-session",
      environment: "sandbox",
    });
  });

  it("rejects Cashfree prices below one rupee or with sub-paise precision", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const base = {
      orderId: ORDER_ID,
      currency: "INR",
      customerName: "Asha Sharma",
      customerEmail: "asha@example.com",
      customerPhone: "9876543210",
      returnUrl: "https://shop.example/checkout/return",
    };
    await expect(createCashfreeOrder({ ...base, amount: 0.5 })).rejects.toThrow(
      "Invalid Cashfree order amount",
    );
    await expect(createCashfreeOrder({ ...base, amount: 1.001 })).rejects.toThrow(
      "Invalid Cashfree order amount",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails closed for production if the webhook endpoint is not configured", async () => {
    vi.stubEnv("CASHFREE_ENVIRONMENT", "production");
    vi.stubEnv("CASHFREE_WEBHOOK_URL", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      createCashfreeOrder({
        orderId: ORDER_ID,
        amount: 10,
        currency: "INR",
        customerName: "Asha Sharma",
        customerEmail: "asha@example.com",
        customerPhone: "9876543210",
        returnUrl: "https://shop.example/checkout/return",
      }),
    ).rejects.toThrow("CASHFREE_WEBHOOK_URL is required");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not forward provider error bodies to application error messages", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ message: "provider secret details" }), { status: 401 }),
        ),
    );
    await expect(
      createCashfreeOrder({
        orderId: ORDER_ID,
        amount: 10,
        currency: "INR",
        customerName: "Asha Sharma",
        customerEmail: "asha@example.com",
        customerPhone: "9876543210",
        returnUrl: "https://shop.example/checkout/return",
      }),
    ).rejects.toThrow("HTTP 401");
    await expect(
      createCashfreeOrder({
        orderId: ORDER_ID,
        amount: 10,
        currency: "INR",
        customerName: "Asha Sharma",
        customerEmail: "asha@example.com",
        customerPhone: "9876543210",
        returnUrl: "https://shop.example/checkout/return",
      }),
    ).rejects.not.toThrow("provider secret details");
  });
});
