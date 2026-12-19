/** Cashfree webhook endpoint handler. */

import { z } from "zod";
import { extractPaymentMethod, verifyCashfreeWebhook } from "./cashfree";
import { applyCashfreePaymentEvent, getOrderByCashfreeOrderId } from "./orders";
import { cashfreeAmountsMatch, classifyCashfreePaymentStatus } from "./payment-status";

const MAX_WEBHOOK_BYTES = 256 * 1024;

const webhookSchema = z.object({
  type: z.string().min(1).max(100),
  data: z.object({
    order: z.object({
      order_id: z.string().uuid(),
      order_amount: z.number().finite().positive(),
      order_currency: z.string().trim().min(3).max(3),
      order_status: z.string().min(1).max(40),
    }),
    payment: z.object({
      cf_payment_id: z.union([z.string().min(1).max(64), z.number().int().positive()]),
      payment_status: z.string().min(1).max(40),
      payment_amount: z.number().finite().nonnegative(),
      payment_currency: z.string().trim().min(3).max(3),
      payment_method: z.record(z.string(), z.unknown()).optional().default({}),
    }),
  }),
});

function response(body: Record<string, string>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

async function readLimitedBody(request: Request): Promise<string | null> {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_WEBHOOK_BYTES) return null;
  if (!request.body) return "";

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_WEBHOOK_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }

  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(body);
  } catch {
    return null;
  }
}

export async function handleCashfreeWebhook(request: Request): Promise<Response> {
  const signature = request.headers.get("x-webhook-signature");
  const timestamp = request.headers.get("x-webhook-timestamp");
  if (!signature || !timestamp) return response({ error: "Invalid webhook request" }, 400);

  const rawBody = await readLimitedBody(request);
  if (rawBody === null) return response({ error: "Invalid webhook request" }, 413);

  let validSignature = false;
  try {
    validSignature = verifyCashfreeWebhook(rawBody, timestamp, signature);
  } catch {
    console.error("[cashfree-webhook] Signature verification is not configured");
    return response({ error: "Webhook verification unavailable" }, 500);
  }
  if (!validSignature) return response({ error: "Invalid webhook signature" }, 401);

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody) as unknown;
  } catch {
    return response({ error: "Invalid webhook payload" }, 400);
  }
  const validation = webhookSchema.safeParse(parsed);
  if (!validation.success) return response({ error: "Invalid webhook payload" }, 400);
  const payload = validation.data;

  if (!payload.type.startsWith("PAYMENT_")) return response({ status: "ignored" }, 200);

  const paymentEvent = classifyCashfreePaymentStatus(
    payload.data.payment.payment_status,
    payload.data.order.order_status,
  );
  if (!paymentEvent) return response({ status: "ignored" }, 200);

  try {
    const merchantOrderId = payload.data.order.order_id;
    const order = await getOrderByCashfreeOrderId(merchantOrderId);
    if (!order) return response({ status: "ignored" }, 200);

    if (
      !cashfreeAmountsMatch(
        order.amount,
        payload.data.order.order_amount,
        order.currency,
        payload.data.order.order_currency,
      ) ||
      (paymentEvent === "paid" &&
        !cashfreeAmountsMatch(
          order.amount,
          payload.data.payment.payment_amount,
          order.currency,
          payload.data.payment.payment_currency,
        ))
    ) {
      console.error("[cashfree-webhook] Signed payment amounts did not match the saved order");
      return response({ status: "ignored" }, 200);
    }

    const update = await applyCashfreePaymentEvent({
      orderId: order.id,
      merchantOrderId,
      orderAmount: payload.data.order.order_amount,
      orderCurrency: payload.data.order.order_currency,
      status: paymentEvent,
      paymentAmount: paymentEvent === "paid" ? payload.data.payment.payment_amount : null,
      paymentCurrency: paymentEvent === "paid" ? payload.data.payment.payment_currency : null,
      gatewayPaymentId: String(payload.data.payment.cf_payment_id),
      paymentMethod: extractPaymentMethod(payload.data.payment.payment_method),
    });

    if (
      update === "applied" ||
      update === "already_paid" ||
      update === "ignored_terminal" ||
      update === "ignored_terminal_paid"
    ) {
      return response({ status: "success" }, 200);
    }

    console.error("[cashfree-webhook] Payment event was not applied", update);
    return response({ status: "ignored" }, 200);
  } catch (error) {
    console.error(
      "[cashfree-webhook] Payment event processing failed",
      error instanceof Error ? error.name : "Unknown error",
    );
    return response({ error: "Payment event could not be processed" }, 500);
  }
}
