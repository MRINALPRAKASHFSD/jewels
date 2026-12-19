import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import {
  AccountError,
  AccountNotice,
  AccountShell,
  accountInput,
} from "@/components/site/AccountShell";
import { LuxButton } from "@/components/site/primitives";
import { supabase } from "@/integrations/supabase/client";
import { signOutCustomer, updateCustomerPassword } from "@/lib/customer/auth";

export const Route = createFileRoute("/_site/account/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Choose a new password — Atharava Jewels" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady(true);
    });
    const timer = window.setTimeout(async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      setReady((current) => current ?? !!sessionData.session);
    }, 800);
    return () => {
      data.subscription.unsubscribe();
      window.clearTimeout(timer);
    };
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (password.length < 8 || password.length > 128)
      return setError("Use a password between 8 and 128 characters.");
    if (password !== confirm) return setError("Your passwords do not match.");
    setBusy(true);
    try {
      const { error: updateError } = await updateCustomerPassword(password);
      if (updateError) {
        setError("We couldn't update your password. Please request a new reset link.");
        return;
      }
      await signOutCustomer("others");
      await signOutCustomer("local");
      setComplete(true);
    } catch {
      setError("We couldn't update your password. Please request a new reset link.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountShell
      title="Choose a new password"
      description="For your security, reset links expire after a limited time."
    >
      {ready === null ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Checking your reset link…
        </p>
      ) : complete ? (
        <div className="space-y-5">
          <AccountNotice>Your password has been updated. Sign in again to continue.</AccountNotice>
          <LuxButton
            type="button"
            variant="secondary"
            onClick={() => navigate({ to: "/account/login", replace: true })}
          >
            Go to sign in
          </LuxButton>
        </div>
      ) : !ready ? (
        <div className="space-y-5">
          <AccountError>
            This reset link is invalid or has expired. Request a new one to continue.
          </AccountError>
          <Link to="/account/forgot-password" className="inline-flex">
            <LuxButton variant="secondary">Request a new link</LuxButton>
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5" noValidate>
          <label className="block text-xs font-medium">
            New password
            <input
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={accountInput}
            />
          </label>
          <label className="block text-xs font-medium">
            Confirm password
            <input
              type="password"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className={accountInput}
            />
          </label>
          {error && <AccountError>{error}</AccountError>}
          <LuxButton type="submit" disabled={busy} className="w-full">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}Update password
          </LuxButton>
        </form>
      )}
    </AccountShell>
  );
}
