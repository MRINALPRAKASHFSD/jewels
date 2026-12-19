import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

export const customerRegistrationSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(120, "Name is too long."),
  email: z.string().trim().email("Enter a valid email address.").max(255),
  password: z.string().min(8, "Use at least 8 characters.").max(128, "Password is too long."),
});

export const customerLoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(255),
  password: z.string().min(1, "Enter your password.").max(128),
});

export const customerProfileSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(120, "Name is too long."),
});

export type CustomerSession = {
  userId: string;
  email: string;
  name: string;
};

export async function registerCustomer(
  input: z.infer<typeof customerRegistrationSchema>,
  origin: string,
) {
  return supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: { full_name: input.fullName },
      emailRedirectTo: `${origin}/auth/verify`,
    },
  });
}

export async function signInCustomer(input: z.infer<typeof customerLoginSchema>) {
  return supabase.auth.signInWithPassword(input);
}

export async function requestCustomerPasswordReset(email: string, origin: string) {
  return supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/account/reset-password`,
  });
}

export async function verifyCustomerEmail(
  link:
    | { code: string; tokenHash?: never; type?: never }
    | { code?: never; tokenHash: string; type: "signup" | "email" },
) {
  if (link.code) return supabase.auth.exchangeCodeForSession(link.code);
  if (link.tokenHash && link.type) {
    return supabase.auth.verifyOtp({ token_hash: link.tokenHash, type: link.type });
  }
  throw new Error("Invalid verification link.");
}

export async function resendCustomerVerification(email: string, origin: string) {
  return supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: `${origin}/auth/verify` },
  });
}

export async function updateCustomerPassword(password: string) {
  return supabase.auth.updateUser({ password });
}

export async function signOutCustomer(scope: "local" | "others" = "local") {
  return supabase.auth.signOut({ scope });
}

/** The browser session is only for UX; RLS remains the data access boundary. */
export async function loadCustomerSession(): Promise<CustomerSession | null> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const user = data.user;
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle();
  return {
    userId: user.id,
    email: user.email ?? "",
    name: profile?.full_name?.trim() || user.email?.split("@")[0] || "Customer",
  };
}

export function safeAccountRedirect(target: unknown): string {
  if (typeof target !== "string") return "/account";
  try {
    const url = new URL(target, "https://atharava.invalid");
    if (
      url.origin !== "https://atharava.invalid" ||
      !(url.pathname === "/account" || url.pathname.startsWith("/account/"))
    ) {
      return "/account";
    }
    if (
      ["/account/login", "/account/register", "/account/forgot-password"].includes(url.pathname)
    ) {
      return "/account";
    }
    return `${url.pathname}${url.search}`;
  } catch {
    return "/account";
  }
}
