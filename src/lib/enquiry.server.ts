/**
 * Server-side enquiry submission and anti-abuse validation.
 *
 * Enforces rate limiting, honeypot detection, input sanitization,
 * and database insertion using service-role supabaseAdmin.
 *
 * Copyright © 2026 Mrinal Prakash. All rights reserved.
 */
import { z } from "zod";
import crypto from "node:crypto";
import { isIP } from "node:net";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const ENQUIRY_SOURCES = ["whatsapp", "contact_form", "appointment", "product_page"] as const;
export type EnquirySource = (typeof ENQUIRY_SOURCES)[number];
const MAX_ENQUIRY_PAYLOAD_BYTES = 4096;
const TRUSTED_IP_HEADERS = ["cf-connecting-ip", "x-real-ip", "x-forwarded-for"] as const;

const phoneSchema = z
  .string()
  .trim()
  .max(30, "Phone number cannot exceed 30 characters.")
  .regex(/^[\d\s+().-]*$/, "Please enter a valid phone number.")
  .refine(
    (value) => {
      const digitCount = value.replace(/\D/g, "").length;
      return value.length === 0 || (digitCount >= 7 && digitCount <= 15);
    },
    {
      message: "Please enter a valid phone number.",
    },
  );

export const enquiryInputSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Please enter your name.")
      .max(120, "Name cannot exceed 120 characters."),
    email: z
      .string()
      .trim()
      .email("Please provide a valid email address.")
      .max(255, "Email cannot exceed 255 characters.")
      .optional()
      .or(z.literal("")),
    phone: phoneSchema.optional().or(z.literal("")),
    message: z
      .string()
      .trim()
      .max(2000, "Message cannot exceed 2,000 characters.")
      .optional()
      .or(z.literal("")),
    productId: z
      .string()
      .uuid("Invalid product identifier.")
      .optional()
      .nullable()
      .or(z.literal("")),
    source: z.enum(ENQUIRY_SOURCES).default("contact_form"),
    // Honeypot field: must be empty for legitimate users
    hp: z.string().optional().default(""),
  })
  .strict()
  .refine(
    (data) => (data.email && data.email.length > 0) || (data.phone && data.phone.length > 0),
    {
      message:
        "Please provide either an email address or a phone number so our atelier can contact you.",
      path: ["email"],
    },
  );

export type EnquiryInput = z.infer<typeof enquiryInputSchema>;

export type EnquirySubmissionResult =
  { ok: true; id: string; message: string } | { ok: false; error: string; retryAfter?: number };

/**
 * Derives a privacy-conscious keyed hash from the trusted client IP.
 * Raw IP addresses are NEVER persisted into the database.
 */
export function computeAbuseKey(ip: string): string {
  const secret = process.env["ABUSE_KEY_SALT"] || process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!secret) throw new Error("Enquiry abuse protection is not configured.");
  return crypto.createHmac("sha256", secret).update(ip.trim().toLowerCase()).digest("hex");
}

/**
 * Accept only one valid client IP from a configured reverse-proxy header.
 * The ingress must overwrite the selected header; comma-separated forwarded
 * chains are rejected because their first value can be supplied by a client.
 */
export function resolveRequesterIp(headers: Headers): string | null {
  const configuredHeader = process.env["ENQUIRY_CLIENT_IP_HEADER"]?.trim().toLowerCase();
  if (!configuredHeader && process.env["NODE_ENV"] === "production") return null;
  const header = configuredHeader || "cf-connecting-ip";
  if (!TRUSTED_IP_HEADERS.includes(header as (typeof TRUSTED_IP_HEADERS)[number])) return null;

  const value = headers.get(header)?.trim();
  if (!value || value.includes(",") || isIP(value) === 0) return null;
  return value;
}

/**
 * Persistent, database-backed rate limit and cooldown check.
 * Max 5 submissions per 15 minutes (900 seconds) + 15 seconds cooldown between consecutive submissions.
 */
export async function checkEnquiryRateLimit(
  abuseKey: string,
  options: { maxRequests?: number; windowSeconds?: number; cooldownSeconds?: number } = {},
): Promise<{
  allowed: boolean;
  reason?: "cooldown" | "rate_limit" | "unavailable";
  retryAfter?: number;
}> {
  const { maxRequests = 5, windowSeconds = 900, cooldownSeconds = 15 } = options;

  let data;
  let error;
  try {
    ({ data, error } = await supabaseAdmin.rpc("check_and_record_enquiry_rate_limit", {
      p_abuse_key: abuseKey,
      p_max_requests: maxRequests,
      p_window_seconds: windowSeconds,
      p_cooldown_seconds: cooldownSeconds,
    }));
  } catch {
    console.error("[enquiry.server] Rate limit evaluation failed.");
    return { allowed: false, reason: "unavailable", retryAfter: 60 };
  }

  if (error) {
    console.error("[enquiry.server] Rate limit evaluation failed.", { code: error.code });
    // If the database rate-limit procedure encounters an unexpected error,
    // fail securely rather than allowing an unmonitored flood.
    return {
      allowed: false,
      reason: "unavailable",
      retryAfter: 60,
    };
  }

  const res = data as {
    allowed: boolean;
    reason?: "cooldown" | "rate_limit" | "unavailable";
    retry_after?: number;
  };
  const result: {
    allowed: boolean;
    reason?: "cooldown" | "rate_limit" | "unavailable";
    retryAfter?: number;
  } = {
    allowed: !!res?.allowed,
  };
  if (res?.reason !== undefined) result.reason = res.reason;
  if (res?.retry_after !== undefined) result.retryAfter = res.retry_after;
  return result;
}

/**
 * Main server-side handler for public enquiry submissions.
 */
export async function processEnquirySubmission(
  rawInput: unknown,
  explicitIp?: string,
): Promise<EnquirySubmissionResult> {
  // Server functions receive deserialized values, so bound both the shape and
  // serialized size before schema validation to reject malformed payloads.
  let payloadSize: number;
  try {
    const serialized = JSON.stringify(rawInput);
    if (typeof serialized !== "string") return { ok: false, error: "Invalid submission." };
    payloadSize = Buffer.byteLength(serialized, "utf8");
  } catch {
    return { ok: false, error: "Invalid submission." };
  }
  if (payloadSize > MAX_ENQUIRY_PAYLOAD_BYTES) {
    return { ok: false, error: "Invalid submission." };
  }

  // 1. Validate fields with Zod
  const parseResult = enquiryInputSchema.safeParse(rawInput);
  if (!parseResult.success) {
    const firstError = parseResult.error.errors[0]?.message || "Invalid submission parameters.";
    return { ok: false, error: firstError };
  }

  const data = parseResult.data;

  // 2. Honeypot check: reject if filled
  if (data.hp && data.hp.trim().length > 0) {
    return { ok: false, error: "Invalid submission." };
  }

  // 3. Resolve requester IP
  let ip = explicitIp;
  if (!ip) {
    try {
      const { getRequest } = await import("@tanstack/react-start/server");
      const req = getRequest();
      ip = req ? (resolveRequesterIp(req.headers) ?? undefined) : undefined;
      if (!ip && process.env["NODE_ENV"] !== "production") ip = "127.0.0.1";
    } catch {
      ip = undefined;
    }
  }
  if (!ip || isIP(ip.trim()) === 0) {
    console.error("[enquiry.server] No trusted client IP was available.");
    return {
      ok: false,
      error:
        "We could not process your enquiry right now. Please try again or contact us directly on WhatsApp.",
    };
  }

  // 4. Compute an IP-only abuse key so changing contact fields cannot bypass limits.
  let abuseKey: string;
  try {
    abuseKey = computeAbuseKey(ip);
  } catch {
    console.error("[enquiry.server] Abuse protection secret is not configured.");
    return {
      ok: false,
      error:
        "We could not process your enquiry right now. Please try again or contact us directly on WhatsApp.",
    };
  }

  // 5. Evaluate persistent rate limiting
  const rateLimitResult = await checkEnquiryRateLimit(abuseKey);
  if (!rateLimitResult.allowed) {
    const retryErr: { ok: false; error: string; retryAfter?: number } = {
      ok: false,
      error:
        rateLimitResult.reason === "cooldown" || rateLimitResult.reason === "rate_limit"
          ? "You have submitted too many enquiries recently. Please wait a few minutes before trying again."
          : "We could not process your enquiry right now. Please try again or contact us directly on WhatsApp.",
    };
    if (rateLimitResult.retryAfter !== undefined) retryErr.retryAfter = rateLimitResult.retryAfter;
    return retryErr;
  }

  // 6. Insert enquiry into public.enquiries via supabaseAdmin (service role)
  const insertPayload = {
    name: data.name,
    email: data.email ? data.email : null,
    phone: data.phone ? data.phone : null,
    message: data.message ? data.message : null,
    product_id: data.productId ? data.productId : null,
    source: data.source,
    status: "new" as const,
  };

  let inserted;
  let insertError;
  try {
    ({ data: inserted, error: insertError } = await supabaseAdmin
      .from("enquiries")
      .insert(insertPayload)
      .select("id")
      .single());
  } catch {
    console.error("[enquiry.server] Insert failed.");
    return {
      ok: false,
      error:
        "We could not process your enquiry right now. Please try again or contact us directly on WhatsApp.",
    };
  }

  if (insertError || !inserted) {
    console.error("[enquiry.server] Insert failed.", { code: insertError?.code ?? "unknown" });
    return {
      ok: false,
      error:
        "We could not process your enquiry right now. Please try again or contact us directly on WhatsApp.",
    };
  }

  return {
    ok: true,
    id: inserted.id,
    message: "Thank you. Your enquiry has been received. Our atelier will be in touch shortly.",
  };
}
