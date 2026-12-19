import {
  extractPaymentMethod,
  getCashfreeOrderStatus,
  getCashfreePayments,
  type CashfreePayment,
} from "./cashfree";
import { applyCashfreePaymentEvent, getOrderByCashfreeOrderId } from "./orders";
import { cashfreeAmountsMatch, classifyCashfreePaymentStatus } from "./payment-status";

export type PaymentVerificationResult =
  { status: "paid"; amount: number } | { status: "pending" | "failed" | "cancelled" | "error" };

/** Verify redirect status with Cashfree, then persist through the locked RPC. */
export async function verifyCashfreePaymentForOrder(
  merchantOrderId: string,
): Promise<PaymentVerificationResult> {
  try {
    const order = await getOrderByCashfreeOrderId(merchantOrderId);
    if (!order) return { status: "error" };
    if (order.status === "paid") return { status: "paid", amount: order.amount };

    const cashfreeOrder = await getCashfreeOrderStatus(order.merchantOrderId);
    if (
      cashfreeOrder.merchantOrderId !== order.merchantOrderId ||
      !cashfreeAmountsMatch(
        order.amount,
        cashfreeOrder.orderAmount,
        order.currency,
        cashfreeOrder.orderCurrency,
      )
    ) {
      console.error("[checkout] Cashfree order details did not match the saved order");
      return { status: "error" };
    }

    let payments: CashfreePayment[];
    try {
      payments = await getCashfreePayments(order.merchantOrderId);
    } catch {
      // A failed/slow payment list must not turn a PAID order into a failure.
      if (cashfreeOrder.orderStatus.toUpperCase() === "PAID") {
        return { status: "pending" };
      }
      payments = [];
    }

    const successfulPayment = payments.find(
      (payment) => payment.payment_status.toUpperCase() === "SUCCESS",
    );
    if (successfulPayment) {
      if (
        successfulPayment.order_id !== order.merchantOrderId ||
        !cashfreeAmountsMatch(
          order.amount,
          successfulPayment.payment_amount,
          order.currency,
          successfulPayment.payment_currency,
        )
      ) {
        console.error(
          "[checkout] Cashfree payment amount or currency did not match the saved order",
        );
        return { status: "error" };
      }

      const update = await applyCashfreePaymentEvent({
        orderId: order.id,
        merchantOrderId: order.merchantOrderId,
        orderAmount: cashfreeOrder.orderAmount,
        orderCurrency: cashfreeOrder.orderCurrency,
        status: "paid",
        paymentAmount: successfulPayment.payment_amount,
        paymentCurrency: successfulPayment.payment_currency,
        gatewayPaymentId: String(successfulPayment.cf_payment_id),
        paymentMethod: extractPaymentMethod(successfulPayment.payment_method),
      });
      if (update === "applied" || update === "already_paid") {
        return { status: "paid", amount: order.amount };
      }
      if (update === "ignored_terminal_paid") return { status: "paid", amount: order.amount };
      console.error("[checkout] Cashfree success could not be applied", update);
      return { status: "error" };
    }

    const latestPayment = payments.at(-1);
    const status = classifyCashfreePaymentStatus(
      latestPayment?.payment_status,
      cashfreeOrder.orderStatus,
    );
    if (!status) return { status: "pending" };
    if (status === "paid") return { status: "error" };

    const update = await applyCashfreePaymentEvent({
      orderId: order.id,
      merchantOrderId: order.merchantOrderId,
      orderAmount: cashfreeOrder.orderAmount,
      orderCurrency: cashfreeOrder.orderCurrency,
      status,
      paymentAmount: null,
      paymentCurrency: null,
      gatewayPaymentId: latestPayment ? String(latestPayment.cf_payment_id) : null,
      paymentMethod: latestPayment ? extractPaymentMethod(latestPayment.payment_method) : null,
    });

    if (update === "already_paid" || update === "ignored_terminal_paid") {
      return { status: "paid", amount: order.amount };
    }
    if (update !== "applied" && update !== "ignored_terminal") {
      console.error("[checkout] Cashfree status could not be applied", update);
      return { status: "error" };
    }
    return { status };
  } catch (error) {
    console.error(
      "[checkout] Payment verification failed",
      error instanceof Error ? error.name : "Unknown error",
    );
    return { status: "error" };
  }
}
