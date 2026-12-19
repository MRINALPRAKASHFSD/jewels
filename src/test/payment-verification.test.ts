import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getOrder: vi.fn(),
  getCashfreeOrderStatus: vi.fn(),
  getCashfreePayments: vi.fn(),
  applyEvent: vi.fn(),
  extractMethod: vi.fn(),
}));

vi.mock("../lib/payment/cashfree", () => ({
  getCashfreeOrderStatus: mocks.getCashfreeOrderStatus,
  getCashfreePayments: mocks.getCashfreePayments,
  extractPaymentMethod: mocks.extractMethod,
}));

vi.mock("../lib/payment/orders", () => ({
  getOrderByCashfreeOrderId: mocks.getOrder,
  applyCashfreePaymentEvent: mocks.applyEvent,
}));

import { verifyCashfreePaymentForOrder } from "../lib/payment/verification";

const orderId = "123e4567-e89b-12d3-a456-426614174000";
const localOrder = {
  id: orderId,
  amount: 12500,
  currency: "INR",
  status: "processing",
  merchantOrderId: orderId,
};
const cashfreeOrder = {
  merchantOrderId: orderId,
  providerOrderId: "90010001",
  orderStatus: "PAID",
  orderAmount: 12500,
  orderCurrency: "INR",
};
const paidPayment = {
  cf_payment_id: 123456,
  order_id: orderId,
  payment_status: "SUCCESS",
  payment_amount: 12500,
  payment_currency: "INR",
  payment_method: { upi: {} },
};

describe("Cashfree payment verification with mocked provider and persistence", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getOrder.mockResolvedValue(localOrder);
    mocks.getCashfreeOrderStatus.mockResolvedValue(cashfreeOrder);
    mocks.getCashfreePayments.mockResolvedValue([paidPayment]);
    mocks.applyEvent.mockResolvedValue("applied");
    mocks.extractMethod.mockReturnValue("upi");
  });

  it("marks paid only after provider order and successful transaction match the saved order", async () => {
    await expect(verifyCashfreePaymentForOrder(orderId)).resolves.toEqual({
      status: "paid",
      amount: 12500,
    });
    expect(mocks.getCashfreeOrderStatus).toHaveBeenCalledWith(orderId);
    expect(mocks.getCashfreePayments).toHaveBeenCalledWith(orderId);
    expect(mocks.applyEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId,
        merchantOrderId: orderId,
        orderAmount: 12500,
        orderCurrency: "INR",
        status: "paid",
        paymentAmount: 12500,
        paymentCurrency: "INR",
        gatewayPaymentId: "123456",
      }),
    );
  });

  it("rejects a provider amount or currency mismatch without updating payment state", async () => {
    mocks.getCashfreeOrderStatus.mockResolvedValue({ ...cashfreeOrder, orderAmount: 1 });
    await expect(verifyCashfreePaymentForOrder(orderId)).resolves.toEqual({ status: "error" });
    expect(mocks.applyEvent).not.toHaveBeenCalled();
  });

  it.each([
    ["PENDING", "ACTIVE", "pending"],
    ["FAILED", "ACTIVE", "failed"],
    ["USER_DROPPED", "ACTIVE", "cancelled"],
  ])("persists provider state %s as %s", async (paymentStatus, orderStatus, expected) => {
    mocks.getCashfreeOrderStatus.mockResolvedValue({ ...cashfreeOrder, orderStatus });
    mocks.getCashfreePayments.mockResolvedValue([
      { ...paidPayment, payment_status: paymentStatus, payment_amount: 0 },
    ]);
    await expect(verifyCashfreePaymentForOrder(orderId)).resolves.toEqual({ status: expected });
    expect(mocks.applyEvent).toHaveBeenCalledWith(
      expect.objectContaining({ status: expected, paymentAmount: null, paymentCurrency: null }),
    );
  });

  it("does not downgrade an already-paid local order after a late provider failure", async () => {
    mocks.getOrder.mockResolvedValue({ ...localOrder, status: "paid" });
    await expect(verifyCashfreePaymentForOrder(orderId)).resolves.toEqual({
      status: "paid",
      amount: 12500,
    });
    expect(mocks.getCashfreeOrderStatus).not.toHaveBeenCalled();
    expect(mocks.applyEvent).not.toHaveBeenCalled();
  });

  it("leaves a PAID order pending if transaction details are temporarily unavailable", async () => {
    mocks.getCashfreePayments.mockRejectedValue(new Error("provider unavailable"));
    await expect(verifyCashfreePaymentForOrder(orderId)).resolves.toEqual({ status: "pending" });
    expect(mocks.applyEvent).not.toHaveBeenCalled();
  });

  it("does not show a paid confirmation if the atomic database update rejects the event", async () => {
    mocks.applyEvent.mockResolvedValue("amount_mismatch");
    await expect(verifyCashfreePaymentForOrder(orderId)).resolves.toEqual({ status: "error" });
  });

  it("returns a safe status when Cashfree or the database is unavailable", async () => {
    mocks.getCashfreeOrderStatus.mockRejectedValue(new Error("provider internal details"));
    await expect(verifyCashfreePaymentForOrder(orderId)).resolves.toEqual({ status: "error" });
  });
});
