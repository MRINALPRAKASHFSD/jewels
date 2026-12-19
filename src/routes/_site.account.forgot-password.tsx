import { createFileRoute, Link } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  AccountError,
  AccountNotice,
  AccountShell,
  AccountTextLink,
  accountInput,
} from "@/components/site/AccountShell";
import { LuxButton } from "@/components/site/primitives";
import { z } from "zod";
import { requestCustomerPasswordReset } from "@/lib/customer/auth";

export const Route = createFileRoute("/_site/account/forgot-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Reset your password — Atharava Jewels" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const parsed = z
      .string()
      .trim()
      .email("Enter a valid email address.")
      .max(255)
      .safeParse(email);
    if (!parsed.success)
      return setError(parsed.error.issues[0]?.message ?? "Enter a valid email address.");
    setBusy(true);
    try {
      const { error: authError } = await requestCustomerPasswordReset(
        parsed.data,
        window.location.origin,
      );
      if (authError) {
        // Do not expose whether an address is registered.
        setNotice(true);
        return;
      }
      setNotice(true);
    } catch {
      setError("We couldn't submit your request. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountShell
      title="Reset your password"
      description="Enter the email connected to your account and we’ll send a reset link if one is available."
    >
      {notice ? (
        <div className="space-y-5">
          <AccountNotice>
            If an account exists for this email, a password reset link is on its way.
          </AccountNotice>
          <Link to="/account/login" className="inline-flex">
            <LuxButton variant="secondary">Return to sign in</LuxButton>
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5" noValidate>
          <label className="block text-xs font-medium">
            Email address
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={accountInput}
            />
          </label>
          {error && <AccountError>{error}</AccountError>}
          <LuxButton type="submit" className="w-full" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}Send reset link
          </LuxButton>
        </form>
      )}
      <p className="mt-7 text-center text-sm text-muted-foreground">
        <AccountTextLink to="/account/login">Back to sign in</AccountTextLink>
      </p>
    </AccountShell>
  );
}
