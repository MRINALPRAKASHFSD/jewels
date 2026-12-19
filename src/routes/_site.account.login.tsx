import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import {
  AccountError,
  AccountShell,
  AccountTextLink,
  accountInput,
} from "@/components/site/AccountShell";
import { LuxButton } from "@/components/site/primitives";
import {
  customerLoginSchema,
  loadCustomerSession,
  safeAccountRedirect,
  signInCustomer,
} from "@/lib/customer/auth";

const searchSchema = z.object({ redirect: z.string().optional() });

export const Route = createFileRoute("/_site/account/login")({
  ssr: false,
  validateSearch: searchSchema,
  beforeLoad: async ({ search }) => {
    if (await loadCustomerSession())
      throw redirect({ href: safeAccountRedirect(search.redirect), replace: true });
  },
  head: () => ({
    meta: [
      { title: "Sign in — Atharava Jewels" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { redirect: returnTo } = Route.useSearch();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const parsed = customerLoginSchema.safeParse({ email, password });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check your details.");
    setBusy(true);
    try {
      const { error: authError } = await signInCustomer(parsed.data);
      if (authError) {
        setError("We couldn't sign you in. Check your details and verify your email address.");
        return;
      }
      navigate({ href: safeAccountRedirect(returnTo), replace: true });
    } catch {
      setError("We couldn't sign you in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountShell
      title="Welcome back"
      description="Sign in to view your Atharava account and orders."
    >
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <label className="block text-xs font-medium">
          Email address
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={accountInput}
          />
        </label>
        <label className="block text-xs font-medium">
          Password
          <span className="relative block">
            <input
              type={visible ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${accountInput} pr-12`}
            />
            <button
              type="button"
              onClick={() => setVisible((current) => !current)}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-muted-foreground"
              aria-label={visible ? "Hide password" : "Show password"}
            >
              {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </span>
        </label>
        {error && <AccountError>{error}</AccountError>}
        <div className="flex justify-end text-xs">
          <AccountTextLink to="/account/forgot-password">Forgot password?</AccountTextLink>
        </div>
        <LuxButton type="submit" disabled={busy} className="w-full">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}Sign in
        </LuxButton>
      </form>
      <p className="mt-7 text-center text-sm text-muted-foreground">
        New to Atharava? <AccountTextLink to="/account/register">Create an account</AccountTextLink>
      </p>
    </AccountShell>
  );
}
