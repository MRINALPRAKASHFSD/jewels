import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  AccountError,
  AccountNotice,
  AccountShell,
  AccountTextLink,
  accountInput,
} from "@/components/site/AccountShell";
import { LuxButton } from "@/components/site/primitives";
import {
  customerRegistrationSchema,
  loadCustomerSession,
  registerCustomer,
} from "@/lib/customer/auth";

export const Route = createFileRoute("/_site/account/register")({
  ssr: false,
  beforeLoad: async () => {
    if (await loadCustomerSession()) throw redirect({ to: "/account", replace: true });
  },
  head: () => ({
    meta: [
      { title: "Create an account — Atharava Jewels" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const parsed = customerRegistrationSchema.safeParse({ fullName, email, password });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check your details.");
    if (password !== confirm) return setError("Your passwords do not match.");
    setBusy(true);
    try {
      const { data, error: authError } = await registerCustomer(
        parsed.data,
        window.location.origin,
      );
      if (authError) {
        // Keep the response the same for a duplicate email and a new account.
        setNotice(true);
        return;
      }
      if (data.session && data.user?.email_confirmed_at) {
        navigate({ to: "/account", replace: true });
        return;
      }
      setNotice(true);
    } catch {
      setError("We couldn't create your account. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountShell
      title="Create your account"
      description="Keep your details close and follow the orders you place with Atharava."
    >
      {notice ? (
        <div className="space-y-5">
          <AccountNotice>
            If signup was accepted, a verification link will arrive by email. If no message arrives,
            try signing in or request a password reset.
          </AccountNotice>
          <Link to="/account/login" className="inline-flex">
            <LuxButton variant="secondary">Return to sign in</LuxButton>
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5" noValidate>
          <label className="block text-xs font-medium">
            Full name
            <input
              type="text"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={accountInput}
            />
          </label>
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
                autoComplete="new-password"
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
            <span className="mt-1 block font-normal text-muted-foreground">
              Use at least 8 characters.
            </span>
          </label>
          <label className="block text-xs font-medium">
            Confirm password
            <input
              type={visible ? "text" : "password"}
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className={accountInput}
            />
          </label>
          {error && <AccountError>{error}</AccountError>}
          <LuxButton type="submit" disabled={busy} className="w-full">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}Create account
          </LuxButton>
        </form>
      )}
      <p className="mt-7 text-center text-sm text-muted-foreground">
        Already registered? <AccountTextLink to="/account/login">Sign in</AccountTextLink>
      </p>
    </AccountShell>
  );
}
