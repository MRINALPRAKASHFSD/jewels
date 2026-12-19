import { createFileRoute, Link, Outlet, redirect, useMatch } from "@tanstack/react-router";
import { ArrowRight, Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { AccountError, AccountShell } from "@/components/site/AccountShell";
import { supabase } from "@/integrations/supabase/client";
import { loadCustomerSession } from "@/lib/customer/auth";

export const Route = createFileRoute("/_site/account/orders")({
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
      { title: "Your orders — Atharava Jewels" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: OrdersPage,
});

type CustomerOrder = {
  id: string;
  amount: number;
  currency: string;
  status: string;
  created_at: string;
  paymentStatus: string | null;
  paymentMethod: string | null;
};

function OrdersPage() {
  const { session } = Route.useRouteContext();
  const detailRoute = useMatch({ from: "/_site/account/orders/$orderId", shouldThrow: false });
  const { data, isLoading, isError } = useQuery({
    queryKey: ["customer", session.userId, "orders"],
    enabled: !detailRoute,
    queryFn: async (): Promise<CustomerOrder[]> => {
      const { data: orders, error } = await supabase
        .from("orders")
        .select("id, customer_user_id, amount, currency, status, created_at")
        .eq("customer_user_id", session.userId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      if (!orders?.length) return [];
      const ids = orders.map((order) => order.id);
      const { data: payments, error: paymentsError } = await supabase
        .from("payments")
        .select("order_id, status, payment_method")
        .in("order_id", ids);
      if (paymentsError) throw paymentsError;
      const paymentByOrder = new Map(
        (payments ?? []).map((payment) => [payment.order_id, payment]),
      );
      return orders.map((order) => {
        const payment = paymentByOrder.get(order.id);
        return {
          id: order.id,
          amount: Number(order.amount),
          currency: order.currency,
          status: order.status,
          created_at: order.created_at,
          paymentStatus: payment?.status ?? null,
          paymentMethod: payment?.payment_method ?? null,
        };
      });
    },
  });

  if (detailRoute) return <Outlet />;

  return (
    <AccountShell
      title="Your orders"
      description="Orders placed while you are signed in appear here. Guest orders are kept separate and are not linked by email address."
    >
      {isLoading ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading orders…
        </p>
      ) : isError ? (
        <AccountError>We couldn't load your orders. Please try again.</AccountError>
      ) : !data?.length ? (
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-muted-foreground">
            No account orders yet. Orders placed as a guest will not be claimed automatically.
          </p>
          <Link
            to="/jewellery"
            className="inline-block border-b border-foreground pb-1 text-xs uppercase tracking-[0.18em]"
          >
            Explore the collection
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {data.map((order) => (
            <li key={order.id} className="py-5 first:pt-0 last:pb-0">
              <Link
                to="/account/orders/$orderId"
                params={{ orderId: order.id }}
                className="group flex flex-wrap items-center justify-between gap-4"
              >
                <span>
                  <span className="block font-medium">
                    Order {order.id.slice(0, 8).toUpperCase()}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(
                      new Date(order.created_at),
                    )}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block">
                    {new Intl.NumberFormat("en-IN", {
                      style: "currency",
                      currency: order.currency || "INR",
                      maximumFractionDigits: 2,
                    }).format(order.amount)}
                  </span>
                  <span className="mt-1 block text-xs capitalize text-muted-foreground">
                    {order.paymentStatus ?? order.status}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-8 text-xs text-muted-foreground">
        <Link to="/account" className="underline underline-offset-4">
          Back to account
        </Link>
      </p>
    </AccountShell>
  );
}
