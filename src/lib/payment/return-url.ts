import type { CashfreeEnvironment } from "./cashfree";

function isLoopback(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

function parseOrigin(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Invalid CASHFREE_RETURN_ORIGIN configuration");
  }

  if (
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    (url.protocol !== "https:" && !(url.protocol === "http:" && isLoopback(url.hostname)))
  ) {
    throw new Error("CASHFREE_RETURN_ORIGIN must be an HTTPS origin without a path");
  }
  return url;
}

export function resolveCashfreeReturnOrigin(
  configuredOrigin: string | undefined,
  requestUrl: string | undefined,
  environment: CashfreeEnvironment,
): string {
  if (configuredOrigin) {
    const origin = parseOrigin(configuredOrigin.trim());
    if (environment === "production" && origin.protocol !== "https:") {
      throw new Error("Production CASHFREE_RETURN_ORIGIN must use HTTPS");
    }
    return origin.origin;
  }

  // Production and deployed previews must configure a canonical origin rather
  // than trusting a caller-controlled Host or forwarded-host header.
  if (environment === "production" || !requestUrl) {
    throw new Error("CASHFREE_RETURN_ORIGIN is required for this environment");
  }

  let request: URL;
  try {
    request = new URL(requestUrl);
  } catch {
    throw new Error("Invalid checkout request URL");
  }
  if (!isLoopback(request.hostname) || request.username || request.password) {
    throw new Error("Configure CASHFREE_RETURN_ORIGIN for non-local checkout hosts");
  }
  return request.origin;
}

export function buildCashfreeReturnUrl(
  origin: string,
  orderId: string,
  productId: string,
  productSlug: string,
): string {
  const url = new URL("/checkout/return", origin);
  url.searchParams.set("order_id", orderId);
  url.searchParams.set("productId", productId);
  url.searchParams.set("slug", productSlug);
  return url.toString();
}
