import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Loader2, LogOut, Package, UserRound } from "lucide-react";
import { useState } from "react";
import { AccountError, AccountShell } from "@/components/site/AccountShell";
import { LuxButton } from "@/components/site/primitives";
import { loadCustomerSession, signOutCustomer } from "@/lib/customer/auth";
import { useQueryClient } from "@tanstack/react-query";

export const Route = createFileRoute("/_site/account/")({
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
      { title: "My account — Atharava Jewels" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AccountHomePage,
});

function AccountHomePage() {
  const { session } = Route.useRouteContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function signOut() {
    setBusy(true);
    const { error: authError } = await signOutCustomer("local");
    if (authError) {
      setError(true);
      setBusy(false);
      return;
    }
    queryClient.clear();
    await navigate({ to: "/account/login", replace: true });
  }

  return (
    <AccountShell
      eyebrow="MY ATHARAVA"
      title={`Welcome, ${session.name}`}
      description={session.email}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          to="/account/orders"
          className="group flex items-start justify-between border border-border p-5 transition-colors hover:bg-secondary/50"
        >
          <span>
            <Package className="mb-5 h-5 w-5" strokeWidth={1.4} />
            <span className="block font-display text-2xl">My orders</span>
            <span className="mt-2 block text-sm text-muted-foreground">
              View orders placed while signed in.
            </span>
          </span>
          <ArrowRight className="mt-1 h-4 w-4 transition-transform group-hover:translate-x-1" />
        </Link>
        <Link
          to="/account/profile"
          className="group flex items-start justify-between border border-border p-5 transition-colors hover:bg-secondary/50"
        >
          <span>
            <UserRound className="mb-5 h-5 w-5" strokeWidth={1.4} />
            <span className="block font-display text-2xl">Profile</span>
            <span className="mt-2 block text-sm text-muted-foreground">
              Update the name shown on your account.
            </span>
          </span>
          <ArrowRight className="mt-1 h-4 w-4 transition-transform group-hover:translate-x-1" />
        </Link>
      </div>
      {error && <AccountError>We couldn't sign you out. Please try again.</AccountError>}
      <div className="mt-7 flex justify-end">
        <LuxButton variant="tertiary" type="button" disabled={busy} onClick={signOut}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          <LogOut className="h-4 w-4" />
          Sign out
        </LuxButton>
      </div>
    </AccountShell>
  );
}
