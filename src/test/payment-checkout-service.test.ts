import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCashfreeEnvironment: vi.fn(),
  createCashfreeOrder: vi.fn(),
  getProductPrice: vi.fn(),
  createOrder: vi.fn(),
  attachCashfreeOrderId: vi.fn(),
  markOrderSetupFailed: vi.fn(),
}));

vi.mock("../lib/payment/cashfree", () => ({
  getCashfreeEnvironment: mocks.getCashfreeEnvironment,
  createCashfreeOrder: mocks.createCashfreeOrder,
}));

vi.mock("../lib/payment/orders", () => ({
  getProductPrice: mocks.getProductPrice,
  createOrder: mocks.createOrder,
  attachCashfreeOrderId: mocks.attachCashfreeOrderId,
  markOrderSetupFailed: mocks.markOrderSetupFailed,
}));

import { createCheckoutSession } from "../lib/payment/checkout-service";

const orderId = "123e4567-e89b-12d3-a456-426614174000";
const productId = "123e4567-e89b-12d3-a456-426614174001";

const input = {
  productId,
  productSlug: "heritage-ring",
  customerName: "Asha Sharma",
  customerEmail: "asha@example.com",
  customerPhone: "9876543210",
};

describe("checkout session orchestration with mocked persistence and Cashfree", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("CASHFREE_RETURN_ORIGIN", "https://shop.example");
    mocks.getCashfreeEnvironment.mockReturnValue("sandbox");
    mocks.getProductPrice.mockResolvedValue({
      id: productId,
      slug: "heritage-ring",
      name: "Heritage Ring",
      price: 12500,
      availability: "in-stock",
    });
    mocks.createOrder.mockResolvedValue(orderId);
    mocks.createCashfreeOrder.mockResolvedValue({
      merchantOrderId: orderId,
      providerOrderId: "90010001",
      paymentSessionId: "sandbox-session",
      orderStatus: "ACTIVE",
      expiresAt: "2026-12-19T12:30:00Z",
      environment: "sandbox",
    });
    mocks.attachCashfreeOrderId.mockResolvedValue(undefined);
    mocks.markOrderSetupFailed.mockResolvedValue(undefined);
  });

  it("creates the order and provider session from the canonical database price", async () => {
    const result = await createCheckoutSession({ ...input, amount: 1 } as typeof input, {
      customerUserId: "verified-user-id",
      requestUrl: "https://attacker.example/pay",
    });

    expect(mocks.createOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        customerUserId: "verified-user-id",
        amount: 12500,
        currency: "INR",
        items: [expect.objectContaining({ unitPrice: 12500, quantity: 1 })],
      }),
    );
    expect(mocks.getProductPrice).toHaveBeenCalledWith(productId, "heritage-ring");
    expect(mocks.createCashfreeOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId,
        amount: 12500,
        currency: "INR",
        returnUrl: expect.stringContaining("https://shop.example/checkout/return"),
      }),
    );
    expect(mocks.attachCashfreeOrderId).toHaveBeenCalledWith(orderId, orderId);
    expect(result).toMatchObject({
      orderId,
      paymentSessionId: "sandbox-session",
      amount: 12500,
      environment: "sandbox",
    });
  });

  it("keeps guest checkout ownerless when no verified customer subject is present", async () => {
    await createCheckoutSession(input, { requestUrl: "http://localhost:5173/checkout" });
    expect(mocks.createOrder).toHaveBeenCalledWith(
      expect.objectContaining({ customerUserId: null }),
    );
  });

  it("does not create a Cashfree order when canonical product lookup fails", async () => {
    mocks.getProductPrice.mockRejectedValue(new Error("unavailable"));
    await expect(
      createCheckoutSession(input, { requestUrl: "http://localhost:5173" }),
    ).rejects.toThrow("unavailable");
    expect(mocks.createOrder).not.toHaveBeenCalled();
    expect(mocks.createCashfreeOrder).not.toHaveBeenCalled();
  });

  it("marks the local order failed and returns a safe error if Cashfree creation fails", async () => {
    mocks.createCashfreeOrder.mockRejectedValue(new Error("provider auth details"));
    await expect(
      createCheckoutSession(input, { requestUrl: "http://localhost:5173" }),
    ).rejects.toThrow("Unable to start secure checkout. Please try again.");
    expect(mocks.markOrderSetupFailed).toHaveBeenCalledWith(orderId);
    expect(mocks.attachCashfreeOrderId).not.toHaveBeenCalled();
  });

  it("does not return a payment session if the provider order mapping fails", async () => {
    mocks.attachCashfreeOrderId.mockRejectedValue(new Error("database details"));
    await expect(
      createCheckoutSession(input, { requestUrl: "http://localhost:5173" }),
    ).rejects.toThrow("Please contact us before retrying.");
    expect(mocks.markOrderSetupFailed).toHaveBeenCalledWith(orderId);
  });
});
