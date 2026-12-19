import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  exchangeCodeForSession: vi.fn(),
  verifyOtp: vi.fn(),
  resend: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
  getUser: vi.fn(),
}));
const from = vi.hoisted(() => vi.fn());

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth, from },
}));

import {
  customerRegistrationSchema,
  loadCustomerSession,
  registerCustomer,
  requestCustomerPasswordReset,
  safeAccountRedirect,
  signInCustomer,
  signOutCustomer,
  updateCustomerPassword,
  verifyCustomerEmail,
} from "@/lib/customer/auth";

const migration = readFileSync(
  resolve(
    process.cwd(),
    "supabase/migrations/20261219120000_customer_auth_and_order_ownership.sql",
  ),
  "utf8",
);
const checkoutFunction = readFileSync(
  resolve(process.cwd(), "src/lib/payment/payment.functions.ts"),
  "utf8",
);
const orderPersistence = readFileSync(resolve(process.cwd(), "src/lib/payment/orders.ts"), "utf8");
const authMiddleware = readFileSync(
  resolve(process.cwd(), "src/integrations/supabase/auth-middleware.ts"),
  "utf8",
);

describe("customer authentication safeguards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.signUp.mockResolvedValue({
      data: { user: { id: "customer-1" }, session: null },
      error: null,
    });
    auth.signInWithPassword.mockResolvedValue({
      data: { user: { id: "customer-1" } },
      error: null,
    });
    auth.resetPasswordForEmail.mockResolvedValue({ error: null });
    auth.exchangeCodeForSession.mockResolvedValue({ error: null });
    auth.verifyOtp.mockResolvedValue({ error: null });
    auth.resend.mockResolvedValue({ error: null });
    auth.updateUser.mockResolvedValue({ error: null });
    auth.signOut.mockResolvedValue({ error: null });
    auth.getUser.mockResolvedValue({
      data: { user: { id: "customer-1", email: "customer@example.com" } },
      error: null,
    });
  });

  it("accepts normal customer signup fields without assigning any role", () => {
    const result = customerRegistrationSchema.parse({
      fullName: "Asha Customer",
      email: "asha@example.com",
      password: "a-long-enough-password",
      role: "admin",
    });

    expect(result).toEqual({
      fullName: "Asha Customer",
      email: "asha@example.com",
      password: "a-long-enough-password",
    });
  });

  it("registers with verified redirect and only a display-name metadata field", async () => {
    const input = customerRegistrationSchema.parse({
      fullName: "Asha Customer",
      email: "asha@example.com",
      password: "a-long-enough-password",
    });
    await registerCustomer(input, "https://atharava.example");
    expect(auth.signUp).toHaveBeenCalledWith({
      email: "asha@example.com",
      password: "a-long-enough-password",
      options: {
        data: { full_name: "Asha Customer" },
        emailRedirectTo: "https://atharava.example/auth/verify",
      },
    });
    expect(auth.signUp.mock.calls[0]?.[0].options.data).not.toHaveProperty("role");
  });

  it("signs in with validated credentials", async () => {
    await signInCustomer({ email: "customer@example.com", password: "password123" });
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: "customer@example.com",
      password: "password123",
    });
  });

  it("requests password recovery on the customer reset route", async () => {
    await requestCustomerPasswordReset("customer@example.com", "https://atharava.example");
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith("customer@example.com", {
      redirectTo: "https://atharava.example/account/reset-password",
    });
  });

  it("handles both Supabase email verification link formats", async () => {
    await verifyCustomerEmail({ code: "pkce-code" });
    await verifyCustomerEmail({ tokenHash: "one-time-token", type: "signup" });
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith("pkce-code");
    expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: "one-time-token", type: "signup" });
  });

  it("updates passwords and signs out the requested session scope", async () => {
    await updateCustomerPassword("updated-password");
    await signOutCustomer("local");
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "updated-password" });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("restores the signed-in customer from the Auth subject and own profile", async () => {
    const profile = {
      maybeSingle: vi.fn().mockResolvedValue({ data: { full_name: "Asha" }, error: null }),
    };
    const filtered = { eq: vi.fn().mockReturnValue(profile) };
    from.mockReturnValue({ select: vi.fn().mockReturnValue(filtered) });
    await expect(loadCustomerSession()).resolves.toEqual({
      userId: "customer-1",
      email: "customer@example.com",
      name: "Asha",
    });
    expect(filtered.eq).toHaveBeenCalledWith("id", "customer-1");
  });

  it("allows only same-origin account redirects", () => {
    expect(safeAccountRedirect("/account/orders?tab=recent")).toBe("/account/orders?tab=recent");
    expect(safeAccountRedirect("https://example.com/account")).toBe("/account");
    expect(safeAccountRedirect("/account/login")).toBe("/account");
    expect(safeAccountRedirect("/accounting")).toBe("/account");
  });

  it("defines owner-only RLS for order, item and payment rows", () => {
    expect(migration).toMatch(
      /Customers read own orders[\s\S]*?USING \(customer_user_id = auth\.uid\(\)\)/,
    );
    expect(migration).toMatch(
      /Customers read own order items[\s\S]*?o\.customer_user_id = auth\.uid\(\)/,
    );
    expect(migration).toMatch(
      /Customers read own payment status[\s\S]*?o\.customer_user_id = auth\.uid\(\)/,
    );
  });

  it("does not grant browser reads to private payment or order fields", () => {
    const orderGrant =
      migration.match(/GRANT SELECT \(([^)]*)\) ON public\.orders TO authenticated;/)?.[1] ?? "";
    const paymentGrant =
      migration.match(/GRANT SELECT \(([^)]*)\) ON public\.payments TO authenticated;/)?.[1] ?? "";
    expect(orderGrant).not.toMatch(/cf_order_id|notes/);
    expect(paymentGrant).not.toMatch(/gateway_order_id|gateway_payment_id|raw_webhook/);
    expect(migration).toContain("WITH (security_invoker = true)");
    expect(migration).toContain("GRANT UPDATE (full_name) ON public.profiles TO authenticated");
    expect(migration).toContain("REVOKE SELECT (cf_order_id, notes)");
    expect(migration).toContain(
      "REVOKE SELECT (gateway_order_id, gateway_payment_id, raw_webhook)",
    );
    expect(migration).toContain("REVOKE UPDATE (id, created_at, updated_at) ON public.profiles");
    expect(migration).not.toContain("UPDATE (id, email, created_at, updated_at)");
    const adminView =
      migration
        .split("CREATE OR REPLACE VIEW public.admin_orders WITH (security_invoker = true) AS")[1]
        ?.split("$view$")[0] ?? "";
    expect(adminView).toContain("NULL::%s AS cf_order_id");
    expect(adminView).toContain("NULL::%s AS notes");
    expect(adminView).toContain("NULL::%s AS gateway_payment_id");
    expect(adminView).not.toMatch(/\bo\.(cf_order_id|notes)\b|\bp\.gateway_payment_id\b/);
    expect(migration).not.toMatch(/INSERT INTO public\.user_roles/i);
  });

  it("does not assign existing guest orders to accounts", () => {
    expect(migration).toContain("Historical guest orders remain unclaimed");
    expect(migration).not.toMatch(/UPDATE public\.orders[\s\S]*customer_user_id\s*=/i);
  });

  it("preserves guest checkout and accepts order ownership only from verified Auth", () => {
    expect(migration).toContain(
      "customer_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL",
    );
    expect(checkoutFunction).toContain(".middleware([optionalSupabaseAuth])");
    expect(checkoutFunction).toContain("customerUserId: context?.userId ?? null");
    expect(orderPersistence).toContain(
      "...(input.customerUserId ? { customer_user_id: input.customerUserId } : {})",
    );
    expect(authMiddleware).toContain("let userId: string | null = null");
    expect(authMiddleware).toContain("data.user.email_confirmed_at");
  });
});
