import { createCashfreeOrder, getCashfreeEnvironment, type CashfreeEnvironment } from "./cashfree";
import {
  attachCashfreeOrderId,
  createOrder,
  getProductPrice,
  markOrderSetupFailed,
} from "./orders";
import { buildCashfreeReturnUrl, resolveCashfreeReturnOrigin } from "./return-url";
import type { InitiateCheckoutInput } from "./checkout-schema";

export type CheckoutSessionResult = {
  orderId: string;
  paymentSessionId: string;
  amount: number;
  productName: string;
  environment: CashfreeEnvironment;
};

export async function createCheckoutSession(
  input: InitiateCheckoutInput,
  options: { customerUserId?: string | null; requestUrl?: string } = {},
): Promise<CheckoutSessionResult> {
  const product = await getProductPrice(input.productId, input.productSlug);
  let environment: CashfreeEnvironment;
  let origin: string;
  try {
    environment = getCashfreeEnvironment();
    origin = resolveCashfreeReturnOrigin(
      process.env["CASHFREE_RETURN_ORIGIN"],
      options.requestUrl,
      environment,
    );
  } catch (error) {
    console.error(
      "[checkout] Cashfree environment is not configured",
      error instanceof Error ? error.name : "Unknown error",
    );
    throw new Error("Secure checkout is temporarily unavailable. Please try again later.");
  }

  const internalOrderId = await createOrder({
    customerUserId: options.customerUserId ?? null,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    customerPhone: input.customerPhone,
    amount: product.price,
    currency: "INR",
    items: [
      {
        productId: product.id,
        productNameSnapshot: product.name,
        unitPrice: product.price,
        quantity: 1,
      },
    ],
  });

  let providerOrder;
  try {
    providerOrder = await createCashfreeOrder({
      orderId: internalOrderId,
      amount: product.price,
      currency: "INR",
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      customerPhone: input.customerPhone,
      returnUrl: buildCashfreeReturnUrl(origin, internalOrderId, product.id, product.slug),
      notes: { product_id: product.id, product_name: product.name },
    });
  } catch (error) {
    console.error(
      "[checkout] Cashfree order creation failed",
      error instanceof Error ? error.name : "Unknown error",
    );
    await markOrderSetupFailed(internalOrderId);
    throw new Error("Unable to start secure checkout. Please try again.");
  }

  try {
    await attachCashfreeOrderId(internalOrderId, providerOrder.merchantOrderId);
  } catch (error) {
    console.error(
      "[checkout] Cashfree order mapping failed",
      error instanceof Error ? error.name : "Unknown error",
    );
    await markOrderSetupFailed(internalOrderId);
    throw new Error("Unable to start secure checkout. Please contact us before retrying.");
  }

  return {
    orderId: internalOrderId,
    paymentSessionId: providerOrder.paymentSessionId,
    amount: product.price,
    productName: product.name,
    environment: providerOrder.environment,
  };
}
