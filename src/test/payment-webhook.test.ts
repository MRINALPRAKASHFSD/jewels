import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  verifySignature: vi.fn(),
  getOrder: vi.fn(),
  applyEvent: vi.fn(),
  extractMethod: vi.fn(),
}));

vi.mock("../lib/payment/cashfree", () => ({
  verifyCashfreeWebhook: mocks.verifySignature,
  extractPaymentMethod: mocks.extractMethod,
}));

vi.mock("../lib/payment/orders", () => ({
  getOrderByCashfreeOrderId: mocks.getOrder,
  applyCashfreePaymentEvent: mocks.applyEvent,
}));

import { handleCashfreeWebhook } from "../lib/payment/webhook";

const ORDER_ID = "123e4567-e89b-12d3-a456-426614174000";
const localOrder = {
  id: ORDER_ID,
  amount: 1000,
  currency: "INR",
  status: "processing",
  merchantOrderId: ORDER_ID,
};

function makeWebhook(overrides: Record<string, unknown> = {}) {
  return {
    type: "PAYMENT_SUCCESS_WEBHOOK",
    data: {
      order: {
        order_id: ORDER_ID,
        order_amount: 1000,
        order_currency: "INR",
        order_status: "PAID",
      },
      payment: {
        cf_payment_id: 123456,
        payment_status: "SUCCESS",
        payment_amount: 1000,
        payment_currency: "INR",
        payment_method: { upi: { channel: "collect" } },
      },
    },
    ...overrides,
  };
}

function signedRequest(payload: unknown): Request {
  return new Request("https://shop.example/api/webhook/cashfree", {
    method: "POST",
    headers: {
      "x-webhook-signature": "valid-signature",
      "x-webhook-timestamp": "1730000000000",
      "content-type": "application/json",
    },
    body: JSON.stringify(payload),
  });
}

describe("Cashfree webhook handler with mocked provider verification and persistence", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.verifySignature.mockReturnValue(true);
    mocks.getOrder.mockResolvedValue(localOrder);
    mocks.applyEvent.mockResolvedValue("applied");
    mocks.extractMethod.mockReturnValue("upi");
  });

  it("applies verified successful events without trusting browser state", async () => {
    const response = await handleCashfreeWebhook(signedRequest(makeWebhook()));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "success" });
    expect(mocks.applyEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: ORDER_ID,
        merchantOrderId: ORDER_ID,
        orderAmount: 1000,
        orderCurrency: "INR",
        status: "paid",
        paymentAmount: 1000,
        paymentCurrency: "INR",
        gatewayPaymentId: "123456",
        paymentMethod: "upi",
      }),
    );
  });

  it("handles duplicate delivery by repeating the same order-level upsert", async () => {
    const event = signedRequest(makeWebhook());
    const duplicate = signedRequest(makeWebhook());
    await handleCashfreeWebhook(event);
    await handleCashfreeWebhook(duplicate);
    expect(mocks.applyEvent).toHaveBeenCalledTimes(2);
    expect(mocks.applyEvent.mock.calls[0]?.[0]).toEqual(mocks.applyEvent.mock.calls[1]?.[0]);
  });

  it.each([
    ["FAILED", "ACTIVE", "failed"],
    ["PENDING", "ACTIVE", "pending"],
    ["USER_DROPPED", "ACTIVE", "cancelled"],
  ])(
    "routes %s provider state through atomic persistence",
    async (paymentStatus, orderStatus, expected) => {
      const event = makeWebhook({
        type: `PAYMENT_${paymentStatus}_WEBHOOK`,
        data: {
          order: {
            order_id: ORDER_ID,
            order_amount: 1000,
            order_currency: "INR",
            order_status: orderStatus,
          },
          payment: {
            cf_payment_id: 123456,
            payment_status: paymentStatus,
            payment_amount: 0,
            payment_currency: "INR",
            payment_method: {},
          },
        },
      });
      await handleCashfreeWebhook(signedRequest(event));
      expect(mocks.applyEvent).toHaveBeenCalledWith(
        expect.objectContaining({ status: expected, paymentAmount: null, paymentCurrency: null }),
      );
    },
  );

  it("ignores a signed order amount or currency mismatch", async () => {
    const event = makeWebhook({
      data: {
        order: {
          order_id: ORDER_ID,
          order_amount: 1,
          order_currency: "USD",
          order_status: "PAID",
        },
        payment: {
          cf_payment_id: 123456,
          payment_status: "SUCCESS",
          payment_amount: 1,
          payment_currency: "USD",
          payment_method: {},
        },
      },
    });
    const response = await handleCashfreeWebhook(signedRequest(event));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ignored" });
    expect(mocks.applyEvent).not.toHaveBeenCalled();
  });

  it("rejects invalid signatures and malformed signed payloads", async () => {
    mocks.verifySignature.mockReturnValue(false);
    const invalidSignature = await handleCashfreeWebhook(signedRequest(makeWebhook()));
    expect(invalidSignature.status).toBe(401);

    mocks.verifySignature.mockReturnValue(true);
    const malformed = await handleCashfreeWebhook(
      signedRequest({ type: "PAYMENT_SUCCESS_WEBHOOK" }),
    );
    expect(malformed.status).toBe(400);
    expect(mocks.applyEvent).not.toHaveBeenCalled();
  });

  it("returns a generic server error when persistence fails", async () => {
    mocks.applyEvent.mockRejectedValue(new Error("SQL internal table and constraint details"));
    const response = await handleCashfreeWebhook(signedRequest(makeWebhook()));
    expect(response.status).toBe(500);
    const body = await response.text();
    expect(body).toContain("Payment event could not be processed");
    expect(body).not.toContain("SQL internal");
    expect(body).not.toContain("constraint details");
  });

  it("rejects oversized payloads before JSON parsing", async () => {
    const request = new Request("https://shop.example/api/webhook/cashfree", {
      method: "POST",
      headers: {
        "x-webhook-signature": "valid-signature",
        "x-webhook-timestamp": "1730000000000",
        "content-length": "300000",
      },
      body: "{}",
    });
    const response = await handleCashfreeWebhook(request);
    expect(response.status).toBe(413);
    expect(mocks.verifySignature).not.toHaveBeenCalled();
  });
});
