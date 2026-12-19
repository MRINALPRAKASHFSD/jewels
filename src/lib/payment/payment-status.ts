export type PaymentEventStatus = "paid" | "pending" | "failed" | "cancelled";

function moneyInCents(value: number): number | null {
  if (!Number.isFinite(value)) return null;
  const cents = Math.round(value * 100);
  return Math.abs(value * 100 - cents) < 0.000001 ? cents : null;
}

export function cashfreeAmountsMatch(
  expectedAmount: number,
  actualAmount: number,
  expectedCurrency: string,
  actualCurrency: string,
): boolean {
  const expectedCents = moneyInCents(expectedAmount);
  const actualCents = moneyInCents(actualAmount);
  return (
    expectedCents !== null &&
    actualCents !== null &&
    expectedCents === actualCents &&
    expectedCurrency.trim().toUpperCase() === actualCurrency.trim().toUpperCase()
  );
}

export function classifyCashfreePaymentStatus(
  paymentStatus: string | undefined,
  orderStatus: string,
): PaymentEventStatus | null {
  const payment = paymentStatus?.toUpperCase();
  const order = orderStatus.toUpperCase();
  if (payment === "SUCCESS") return "paid";
  if (order === "PAID") return "pending";
  if (payment === "FAILED" || order === "EXPIRED") return "failed";
  if (
    payment === "CANCELLED" ||
    payment === "USER_DROPPED" ||
    payment === "VOID" ||
    order === "TERMINATED"
  ) {
    return "cancelled";
  }
  if (payment === "PENDING" || payment === "NOT_ATTEMPTED" || order === "ACTIVE") return "pending";
  return null;
}
