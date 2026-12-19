import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  insert: vi.fn(),
  select: vi.fn(),
  single: vi.fn(),
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    rpc: mocks.rpc,
    from: mocks.from,
  },
}));

import {
  checkEnquiryRateLimit,
  computeAbuseKey,
  processEnquirySubmission,
  resolveRequesterIp,
} from "@/lib/enquiry.server";

const originalSalt = process.env["ABUSE_KEY_SALT"];
const originalServiceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
const originalIpHeader = process.env["ENQUIRY_CLIENT_IP_HEADER"];

const validSubmission = {
  name: "Radhika Sen",
  email: "radhika@example.com",
  phone: "+91 98765 43210",
  message: "I would like to enquire about a pendant.",
  source: "contact_form" as const,
  hp: "",
};

function allowRateLimit() {
  mocks.rpc.mockResolvedValue({
    data: { allowed: true, remaining: 4 },
    error: null,
  });
}

function allowInsert(id = "qa-enquiry-id") {
  mocks.single.mockResolvedValue({ data: { id }, error: null });
  mocks.select.mockReturnValue({ single: mocks.single });
  mocks.insert.mockReturnValue({ select: mocks.select });
  mocks.from.mockReturnValue({ insert: mocks.insert });
}

beforeEach(() => {
  vi.clearAllMocks();
  process.env["ABUSE_KEY_SALT"] = "test-only-hmac-secret";
  delete process.env["SUPABASE_SERVICE_ROLE_KEY"];
  delete process.env["ENQUIRY_CLIENT_IP_HEADER"];
});

afterEach(() => {
  if (originalSalt === undefined) delete process.env["ABUSE_KEY_SALT"];
  else process.env["ABUSE_KEY_SALT"] = originalSalt;
  if (originalServiceKey === undefined) delete process.env["SUPABASE_SERVICE_ROLE_KEY"];
  else process.env["SUPABASE_SERVICE_ROLE_KEY"] = originalServiceKey;
  if (originalIpHeader === undefined) delete process.env["ENQUIRY_CLIENT_IP_HEADER"];
  else process.env["ENQUIRY_CLIENT_IP_HEADER"] = originalIpHeader;
});

describe("public enquiry abuse protection", () => {
  it("accepts a valid enquiry and stores only server-controlled status", async () => {
    allowRateLimit();
    allowInsert();

    const result = await processEnquirySubmission(validSubmission, "192.0.2.10");

    expect(result.ok).toBe(true);
    expect(mocks.rpc).toHaveBeenCalledWith(
      "check_and_record_enquiry_rate_limit",
      expect.objectContaining({ p_abuse_key: expect.stringMatching(/^[a-f0-9]{64}$/) }),
    );
    expect(mocks.insert).toHaveBeenCalledWith(
      expect.objectContaining({ status: "new", source: "contact_form" }),
    );
  });

  it("rejects malformed email without calling the database", async () => {
    const result = await processEnquirySubmission(
      { ...validSubmission, email: "not-an-email" },
      "192.0.2.10",
    );

    expect(result).toMatchObject({ ok: false });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("rejects missing required fields without calling the database", async () => {
    const result = await processEnquirySubmission({ email: "radhika@example.com" }, "192.0.2.10");

    expect(result).toMatchObject({ ok: false });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("rejects oversized and unexpected payloads", async () => {
    const oversized = await processEnquirySubmission(
      { ...validSubmission, message: "x".repeat(5000) },
      "192.0.2.10",
    );
    const unexpected = await processEnquirySubmission(
      { ...validSubmission, status: "contacted" },
      "192.0.2.10",
    );

    expect(oversized).toMatchObject({ ok: false, error: "Invalid submission." });
    expect(unexpected).toMatchObject({ ok: false });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("rejects malformed phone numbers", async () => {
    const result = await processEnquirySubmission(
      { ...validSubmission, phone: "----()" },
      "192.0.2.10",
    );

    expect(result).toMatchObject({ ok: false });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("rejects filled honeypot submissions before rate limiting", async () => {
    const result = await processEnquirySubmission(
      { ...validSubmission, hp: "https://spam.example" },
      "192.0.2.10",
    );

    expect(result).toMatchObject({ ok: false, error: "Invalid submission." });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("uses the same keyed rate-limit identifier when contact fields change", async () => {
    allowInsert("first-enquiry-id");
    mocks.rpc
      .mockResolvedValueOnce({ data: { allowed: true }, error: null })
      .mockResolvedValueOnce({
        data: { allowed: false, reason: "cooldown", retry_after: 15 },
        error: null,
      });

    const first = await processEnquirySubmission(validSubmission, "192.0.2.20");
    const second = await processEnquirySubmission(
      { ...validSubmission, email: "different@example.com" },
      "192.0.2.20",
    );

    expect(first.ok).toBe(true);
    expect(second).toMatchObject({ ok: false, retryAfter: 15 });
    expect(mocks.rpc.mock.calls[0]?.[1]).toEqual(mocks.rpc.mock.calls[1]?.[1]);
    expect(mocks.insert).toHaveBeenCalledTimes(1);
  });

  it("fails closed with a safe error when the rate-limit database call fails", async () => {
    mocks.rpc.mockRejectedValue(new Error("secret database details"));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await processEnquirySubmission(validSubmission, "192.0.2.30");

    expect(result).toMatchObject({ ok: false });
    expect(JSON.stringify(result)).not.toContain("secret database details");
    expect(mocks.insert).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it("returns a safe error when enquiry persistence fails", async () => {
    allowRateLimit();
    mocks.single.mockRejectedValue(new Error("secret database details"));
    mocks.select.mockReturnValue({ single: mocks.single });
    mocks.insert.mockReturnValue({ select: mocks.select });
    mocks.from.mockReturnValue({ insert: mocks.insert });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await processEnquirySubmission(validSubmission, "192.0.2.31");

    expect(result).toMatchObject({ ok: false });
    expect(JSON.stringify(result)).not.toContain("secret database details");
    errorSpy.mockRestore();
  });

  it("does not expose a Supabase insert error returned as data", async () => {
    allowRateLimit();
    mocks.single.mockResolvedValue({
      data: null,
      error: { code: "XX000", message: "private database detail" },
    });
    mocks.select.mockReturnValue({ single: mocks.single });
    mocks.insert.mockReturnValue({ select: mocks.select });
    mocks.from.mockReturnValue({ insert: mocks.insert });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await processEnquirySubmission(validSubmission, "192.0.2.32");

    expect(result).toMatchObject({ ok: false });
    expect(JSON.stringify(result)).not.toContain("private database detail");
    errorSpy.mockRestore();
  });

  it("rejects requests without one valid IP from the configured trusted proxy header", () => {
    expect(resolveRequesterIp(new Headers({ "cf-connecting-ip": "203.0.113.4" }))).toBe(
      "203.0.113.4",
    );
    expect(
      resolveRequesterIp(new Headers({ "cf-connecting-ip": "203.0.113.4, 198.51.100.1" })),
    ).toBe(null);
    expect(resolveRequesterIp(new Headers({ "x-forwarded-for": "203.0.113.4" }))).toBe(null);

    process.env["ENQUIRY_CLIENT_IP_HEADER"] = "x-real-ip";
    expect(resolveRequesterIp(new Headers({ "x-real-ip": "198.51.100.8" }))).toBe("198.51.100.8");
  });

  it("requires an explicit trusted proxy header in production", () => {
    const originalNodeEnv = process.env["NODE_ENV"];
    try {
      process.env["NODE_ENV"] = "production";
      delete process.env["ENQUIRY_CLIENT_IP_HEADER"];
      expect(resolveRequesterIp(new Headers({ "cf-connecting-ip": "203.0.113.4" }))).toBe(null);

      process.env["ENQUIRY_CLIENT_IP_HEADER"] = "cf-connecting-ip";
      expect(resolveRequesterIp(new Headers({ "cf-connecting-ip": "203.0.113.4" }))).toBe(
        "203.0.113.4",
      );
    } finally {
      if (originalNodeEnv === undefined) delete process.env["NODE_ENV"];
      else process.env["NODE_ENV"] = originalNodeEnv;
    }
  });

  it("uses a secret-keyed HMAC instead of a reusable public salt", () => {
    const first = computeAbuseKey("192.0.2.40");
    process.env["ABUSE_KEY_SALT"] = "another-test-only-secret";
    const second = computeAbuseKey("192.0.2.40");

    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(second).not.toBe(first);
  });

  it("returns a safe denial when an RPC response reports a rate-limit error", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "XX000", message: "private" } });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await checkEnquiryRateLimit(computeAbuseKey("192.0.2.41"));

    expect(result).toMatchObject({ allowed: false, reason: "unavailable" });
    errorSpy.mockRestore();
  });
});
