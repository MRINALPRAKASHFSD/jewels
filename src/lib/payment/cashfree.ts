/**
 * Cashfree Payments API client.
 *
 * Server-only: CASHFREE_SECRET_KEY must never be imported into browser code.
 */

import crypto from "node:crypto";

const API_VERSION = "2026-01-01";
const PLACEHOLDER_PREFIXES = ["your_", "YOUR_", "<", "REPLACE"];

export type CashfreeEnvironment = "sandbox" | "production";

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value || PLACEHOLDER_PREFIXES.some((prefix) => value.startsWith(prefix))) {
    throw new Error(`Missing or invalid ${name} configuration`);
  }
  return value;
}

export function getCashfreeEnvironment(): CashfreeEnvironment {
  const value = (process.env["CASHFREE_ENVIRONMENT"] ?? "sandbox").toLowerCase();
  if (value !== "sandbox" && value !== "production") {
    throw new Error("Invalid Cashfree environment configuration");
  }
  return value;
}

function getConfig() {
  const mode = getCashfreeEnvironment();
  return {
    appId: requiredEnv("CASHFREE_APP_ID"),
    secretKey: requiredEnv("CASHFREE_SECRET_KEY"),
    baseUrl:
      mode === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg",
    mode,
  };
}

function getWebhookUrl(mode: CashfreeEnvironment): string | undefined {
  const value = process.env["CASHFREE_WEBHOOK_URL"]?.trim();
  if (!value) {
    if (mode === "production")
      throw new Error("CASHFREE_WEBHOOK_URL is required for production payments");
    return undefined;
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Invalid CASHFREE_WEBHOOK_URL configuration");
  }
  if (
    url.protocol !== "https:" ||
    url.pathname !== "/api/webhook/cashfree" ||
    url.search ||
    url.hash ||
    url.username ||
    url.password
  ) {
    throw new Error("CASHFREE_WEBHOOK_URL must be the public HTTPS Cashfree webhook endpoint");
  }
  return url.toString();
}

export type CashfreeOrderInput = {
  orderId: string;
  amount: number;
  currency: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  returnUrl: string;
  notes?: Record<string, string>;
};

export type CashfreeOrderResponse = {
  merchantOrderId: string;
  providerOrderId: string;
  paymentSessionId: string;
  orderStatus: string;
  expiresAt: string;
  environment: CashfreeEnvironment;
};

export type CashfreeOrderStatus = {
  merchantOrderId: string;
  providerOrderId: string;
  orderStatus: string;
  orderAmount: number;
  orderCurrency: string;
};

export type CashfreePayment = {
  cf_payment_id: string | number;
  order_id: string;
  payment_status: string;
  payment_amount: number;
  payment_currency: string;
  payment_method: Record<string, unknown>;
  payment_group?: string;
  bank_reference?: string | null;
};

type FetchOptions = {
  body?: unknown;
  idempotencyKey?: string;
};

async function cfFetch<T>(
  path: string,
  method: "GET" | "POST",
  options: FetchOptions = {},
): Promise<T> {
  const config = getConfig();
  const response = await fetch(`${config.baseUrl}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      "x-api-version": API_VERSION,
      "x-client-id": config.appId,
      "x-client-secret": config.secretKey,
      ...(options.idempotencyKey ? { "x-idempotency-key": options.idempotencyKey } : {}),
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    // Provider bodies can contain request details. Keep them out of logs and
    // public server-function errors; the status is sufficient for diagnosis.
    throw new Error(`Cashfree API request failed with HTTP ${response.status}`);
  }

  return (await response.json()) as T;
}

export async function createCashfreeOrder(
  input: CashfreeOrderInput,
): Promise<CashfreeOrderResponse> {
  const amountCents = Math.round(input.amount * 100);
  if (
    !Number.isFinite(input.amount) ||
    input.amount < 1 ||
    Math.abs(input.amount * 100 - amountCents) > 0.000001
  ) {
    throw new Error("Invalid Cashfree order amount");
  }

  const webhookUrl = getWebhookUrl(getCashfreeEnvironment());
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  const data = await cfFetch<{
    cf_order_id?: string | number;
    order_id?: string;
    payment_session_id?: string;
    order_status?: string;
    order_expiry_time?: string;
  }>("/orders", "POST", {
    idempotencyKey: input.orderId,
    body: {
      order_id: input.orderId,
      order_amount: Number(input.amount.toFixed(2)),
      order_currency: input.currency,
      order_expiry_time: expiresAt,
      customer_details: {
        customer_id: `guest_${input.orderId}`,
        customer_name: input.customerName,
        customer_email: input.customerEmail,
        customer_phone: input.customerPhone,
      },
      order_meta: {
        return_url: input.returnUrl,
        ...(webhookUrl ? { notify_url: webhookUrl } : {}),
      },
      ...(input.notes ? { order_tags: input.notes } : {}),
    },
  });

  if (
    !data.order_id ||
    data.order_id !== input.orderId ||
    !data.cf_order_id ||
    !data.payment_session_id ||
    !data.order_status ||
    !data.order_expiry_time
  ) {
    throw new Error("Cashfree returned an invalid order response");
  }

  return {
    merchantOrderId: data.order_id,
    providerOrderId: String(data.cf_order_id),
    paymentSessionId: data.payment_session_id,
    orderStatus: data.order_status,
    expiresAt: data.order_expiry_time,
    environment: getCashfreeEnvironment(),
  };
}

export async function getCashfreeOrderStatus(
  merchantOrderId: string,
): Promise<CashfreeOrderStatus> {
  const data = await cfFetch<{
    cf_order_id?: string | number;
    order_id?: string;
    order_status?: string;
    order_amount?: number;
    order_currency?: string;
  }>(`/orders/${encodeURIComponent(merchantOrderId)}`, "GET");

  if (
    data.order_id !== merchantOrderId ||
    !data.cf_order_id ||
    !data.order_status ||
    typeof data.order_amount !== "number" ||
    !data.order_currency
  ) {
    throw new Error("Cashfree returned an invalid order status");
  }

  return {
    merchantOrderId: data.order_id,
    providerOrderId: String(data.cf_order_id),
    orderStatus: data.order_status,
    orderAmount: data.order_amount,
    orderCurrency: data.order_currency,
  };
}

export async function getCashfreePayments(merchantOrderId: string): Promise<CashfreePayment[]> {
  const data = await cfFetch<CashfreePayment[]>(
    `/orders/${encodeURIComponent(merchantOrderId)}/payments`,
    "GET",
  );
  if (!Array.isArray(data)) throw new Error("Cashfree returned an invalid payments response");
  return data;
}

/** Verify Cashfree's HMAC over the timestamp and the exact, unparsed body. */
export function verifyCashfreeWebhook(
  rawBody: string,
  timestamp: string,
  signature: string,
): boolean {
  if (
    !timestamp ||
    timestamp.length > 64 ||
    !signature ||
    signature.length > 256 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(signature)
  ) {
    return false;
  }
  const { secretKey } = getConfig();
  const expected = crypto
    .createHmac("sha256", secretKey)
    .update(timestamp + rawBody)
    .digest();
  let supplied: Buffer;
  try {
    supplied = Buffer.from(signature, "base64");
  } catch {
    return false;
  }
  return (
    supplied.length === expected.length &&
    supplied.toString("base64").replace(/=+$/, "") === signature.replace(/=+$/, "") &&
    crypto.timingSafeEqual(expected, supplied)
  );
}

export function extractPaymentMethod(
  paymentMethod: Record<string, unknown> | null | undefined,
): string {
  if (!paymentMethod || typeof paymentMethod !== "object") return "unknown";
  const key = Object.keys(paymentMethod)[0] ?? "unknown";
  const map: Record<string, string> = {
    upi: "upi",
    card: "card",
    netbanking: "netbanking",
    app: "wallet",
    cardless_emi: "cardless_emi",
    paylater: "paylater",
    emi: "emi",
  };
  return map[key] ?? key;
}
