/**
 * Server-side order persistence.
 * Payment writes use a service-role-only SQL function so order and payment
 * states transition atomically under a row lock.
 */

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { publicDb } from "@/lib/catalog.server";

export type OrderItemInput = {
  productId: string;
  productNameSnapshot: string;
  unitPrice: number;
  quantity: number;
};

export type CreateOrderInput = {
  customerUserId?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  amount: number;
  currency?: string;
  notes?: string;
  items: OrderItemInput[];
};

export type LocalPaymentOrder = {
  id: string;
  amount: number;
  currency: string;
  status: string;
  merchantOrderId: string;
};

export type PaymentEventStatus = "paid" | "pending" | "failed" | "cancelled";

export async function createOrder(input: CreateOrderInput): Promise<string> {
  const { data: order, error } = await supabaseAdmin
    .from("orders")
    .insert({
      ...(input.customerUserId ? { customer_user_id: input.customerUserId } : {}),
      customer_name: input.customerName,
      customer_email: input.customerEmail,
      customer_phone: input.customerPhone,
      amount: input.amount,
      currency: input.currency ?? "INR",
      status: "pending",
      notes: input.notes ?? null,
    })
    .select("id")
    .single();

  if (error || !order) {
    console.error("[orders] Database order creation failed");
    throw new Error("Unable to create your order. Please try again.");
  }

  if (input.items.length === 0) {
    await removeIncompleteOrder(order.id);
    throw new Error("Unable to create your order. Please try again.");
  }

  const { error: itemsError } = await supabaseAdmin.from("order_items").insert(
    input.items.map((item) => ({
      order_id: order.id,
      product_id: item.productId,
      product_name_snapshot: item.productNameSnapshot,
      unit_price: item.unitPrice,
      quantity: item.quantity,
      subtotal: Number((item.unitPrice * item.quantity).toFixed(2)),
    })),
  );

  if (itemsError) {
    console.error("[orders] Order item creation failed; removing incomplete order");
    await removeIncompleteOrder(order.id);
    throw new Error("Unable to create your order. Please try again.");
  }

  return order.id;
}

async function removeIncompleteOrder(orderId: string): Promise<void> {
  const { error } = await supabaseAdmin.from("orders").delete().eq("id", orderId);
  if (error) {
    console.error("[orders] Incomplete order cleanup failed");
    // Keep it visible to staff as a failed order if deletion is blocked.
    const { error: updateError } = await supabaseAdmin
      .from("orders")
      .update({ status: "failed" })
      .eq("id", orderId)
      .neq("status", "paid");
    if (updateError) console.error("[orders] Failed to mark incomplete order as failed");
  }
}

export async function attachCashfreeOrderId(
  orderId: string,
  merchantOrderId: string,
): Promise<void> {
  const { data, error } = await supabaseAdmin
    .from("orders")
    .update({ cf_order_id: merchantOrderId, status: "processing" })
    .eq("id", orderId)
    .eq("status", "pending")
    .is("cf_order_id", null)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    console.error("[orders] Cashfree order mapping could not be saved");
    throw new Error("Unable to start checkout. Please contact us before retrying.");
  }
}

export async function markOrderSetupFailed(orderId: string): Promise<void> {
  const { error } = await supabaseAdmin
    .from("orders")
    .update({ status: "failed" })
    .eq("id", orderId)
    .neq("status", "paid");
  if (error) console.error("[orders] Failed to update checkout setup status");
}

export async function getOrderByCashfreeOrderId(
  merchantOrderId: string,
): Promise<LocalPaymentOrder | null> {
  const { data, error } = await supabaseAdmin
    .from("orders")
    .select("id, amount, currency, status, cf_order_id")
    .eq("cf_order_id", merchantOrderId)
    .maybeSingle();

  if (error) {
    console.error("[orders] Order lookup failed");
    throw new Error("Unable to verify this order right now.");
  }
  if (!data?.cf_order_id) return null;
  return {
    id: data.id,
    amount: Number(data.amount),
    currency: data.currency,
    status: data.status,
    merchantOrderId: data.cf_order_id,
  };
}

export async function applyCashfreePaymentEvent(input: {
  orderId: string;
  merchantOrderId: string;
  orderAmount: number;
  orderCurrency: string;
  status: PaymentEventStatus;
  paymentAmount?: number | null;
  paymentCurrency?: string | null;
  gatewayPaymentId?: string | null;
  paymentMethod?: string | null;
}): Promise<string> {
  const { data, error } = await supabaseAdmin.rpc("apply_cashfree_payment_event", {
    p_order_id: input.orderId,
    p_cashfree_order_id: input.merchantOrderId,
    p_order_amount: input.orderAmount,
    p_order_currency: input.orderCurrency,
    p_event_status: input.status,
    p_payment_amount: input.paymentAmount ?? null,
    p_payment_currency: input.paymentCurrency ?? null,
    p_gateway_payment_id: input.gatewayPaymentId ?? null,
    p_payment_method: input.paymentMethod ?? null,
  });

  if (error || typeof data !== "string") {
    console.error("[orders] Atomic payment status update failed");
    throw new Error("Unable to update payment status.");
  }
  return data;
}

/** Read purchase information only from a published product in the database. */
export async function getProductPrice(
  productId: string,
  expectedSlug: string,
): Promise<{
  id: string;
  slug: string;
  price: number;
  name: string;
  availability: string;
}> {
  try {
    const db = publicDb();
    const { data, error } = await db
      .from("products")
      .select("id, slug, name, price, price_on_request, availability, status")
      .eq("id", productId)
      .eq("status", "published")
      .maybeSingle();

    if (error || !data) throw new Error("Product lookup failed");
    if (
      data.price_on_request ||
      data.price === null ||
      data.slug !== expectedSlug ||
      (data.availability !== "in-stock" && data.availability !== "made-to-order")
    ) {
      throw new Error("Product is not purchasable");
    }

    const price = Number(data.price);
    if (
      !Number.isFinite(price) ||
      price < 1 ||
      Math.abs(price * 100 - Math.round(price * 100)) > 0.000001
    ) {
      throw new Error("Product has an invalid price");
    }

    return {
      id: data.id,
      slug: data.slug,
      name: data.name,
      price,
      availability: data.availability,
    };
  } catch {
    console.error("[orders] Published product is unavailable for checkout");
    throw new Error("This product is not available for checkout.");
  }
}
