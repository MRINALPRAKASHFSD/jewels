import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  AccountError,
  AccountNotice,
  AccountShell,
  accountInput,
} from "@/components/site/AccountShell";
import { LuxButton } from "@/components/site/primitives";
import { supabase } from "@/integrations/supabase/client";
import { customerProfileSchema, loadCustomerSession } from "@/lib/customer/auth";

export const Route = createFileRoute("/_site/account/profile")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const session = await loadCustomerSession();
    if (!session)
      throw redirect({
        href: `/account/login?redirect=${encodeURIComponent(location.href)}`,
        replace: true,
      });
    return { session };
  },
  head: () => ({
    meta: [
      { title: "Your profile — Atharava Jewels" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { session } = Route.useRouteContext();
  const [name, setName] = useState(session.name);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    setError(null);
    const parsed = customerProfileSchema.safeParse({ fullName: name });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check your name.");
    setBusy(true);
    try {
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ full_name: parsed.data.fullName })
        .eq("id", session.userId);
      if (updateError) setError("We couldn't save your profile. Please try again.");
      else setSaved(true);
    } catch {
      setError("We couldn't save your profile. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountShell
      title="Your profile"
      description="Your email address is managed securely by Supabase Auth. Contact support if it needs to change."
    >
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <label className="block text-xs font-medium">
          Full name
          <input
            type="text"
            autoComplete="name"
            required
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={accountInput}
          />
        </label>
        <label className="block text-xs font-medium">
          Email address
          <input
            type="email"
            autoComplete="email"
            value={session.email}
            readOnly
            className={`${accountInput} cursor-not-allowed opacity-70`}
          />
        </label>
        {error && <AccountError>{error}</AccountError>}
        {saved && <AccountNotice>Your profile has been updated.</AccountNotice>}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link to="/account" className="text-sm underline underline-offset-4">
            Back to account
          </Link>
          <LuxButton type="submit" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}Save profile
          </LuxButton>
        </div>
      </form>
    </AccountShell>
  );
}
