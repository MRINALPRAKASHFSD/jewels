import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { AccountError, AccountShell } from "@/components/site/AccountShell";
import { supabase } from "@/integrations/supabase/client";
import { loadCustomerSession } from "@/lib/customer/auth";

export const Route = createFileRoute("/_site/account/orders/$orderId")({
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
      { title: "Order details — Atharava Jewels" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: OrderDetailPage,
});

function OrderDetailPage() {
  const { orderId } = Route.useParams();
  const { session } = Route.useRouteContext();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["customer", session.userId, "orders", orderId],
    queryFn: async () => {
      const { data: order, error } = await supabase
        .from("orders")
        .select("id, customer_user_id, amount, currency, status, created_at")
        .eq("id", orderId)
        .eq("customer_user_id", session.userId)
        .maybeSingle();
      if (error) throw error;
      if (!order) return null;
      const [itemsResult, paymentResult] = await Promise.all([
        supabase
          .from("order_items")
          .select("id, order_id, product_id, product_name_snapshot, quantity, unit_price, subtotal")
          .eq("order_id", order.id),
        supabase
          .from("payments")
          .select("status, payment_method")
          .eq("order_id", order.id)
          .maybeSingle(),
      ]);
      if (itemsResult.error || paymentResult.error) throw itemsResult.error ?? paymentResult.error;
      return { order, items: itemsResult.data ?? [], payment: paymentResult.data };
    },
  });

  return (
    <AccountShell
      title="Order details"
      description="Your order information is private to your account."
    >
      {isLoading ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading order…
        </p>
      ) : isError ? (
        <AccountError>We couldn't load this order. Please try again.</AccountError>
      ) : !data ? (
        <div className="space-y-5">
          <AccountError>We couldn't find that order in your account.</AccountError>
          <Link to="/account/orders" className="underline underline-offset-4">
            Back to orders
          </Link>
        </div>
      ) : (
        <div>
          <dl className="grid gap-4 border-b border-border pb-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted-foreground">Order number</dt>
              <dd className="mt-1 font-mono text-sm">{data.order.id}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Placed</dt>
              <dd className="mt-1 text-sm">
                {new Intl.DateTimeFormat("en-IN", { dateStyle: "long" }).format(
                  new Date(data.order.created_at),
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Order status</dt>
              <dd className="mt-1 text-sm capitalize">{data.order.status}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Payment status</dt>
              <dd className="mt-1 text-sm capitalize">{data.payment?.status ?? "Pending"}</dd>
            </div>
            {data.payment?.payment_method && (
              <div>
                <dt className="text-xs text-muted-foreground">Payment method</dt>
                <dd className="mt-1 text-sm">{data.payment.payment_method}</dd>
              </div>
            )}
          </dl>
          <h2 className="mt-6 font-display text-2xl">Items</h2>
          {data.items.length ? (
            <ul className="mt-4 divide-y divide-border">
              {data.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-4 py-4 text-sm">
                  <span>
                    {item.product_name_snapshot}
                    <span className="block text-xs text-muted-foreground">
                      Quantity {item.quantity}
                    </span>
                  </span>
                  <span className="whitespace-nowrap">
                    {new Intl.NumberFormat("en-IN", {
                      style: "currency",
                      currency: data.order.currency || "INR",
                      maximumFractionDigits: 2,
                    }).format(Number(item.subtotal))}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              Item details are not available for this order.
            </p>
          )}
          <div className="mt-4 flex justify-between border-t border-border pt-4 text-sm font-medium">
            <span>Total</span>
            <span>
              {new Intl.NumberFormat("en-IN", {
                style: "currency",
                currency: data.order.currency || "INR",
                maximumFractionDigits: 2,
              }).format(Number(data.order.amount))}
            </span>
          </div>
          <Link
            to="/account/orders"
            className="mt-8 inline-block text-sm underline underline-offset-4"
          >
            Back to orders
          </Link>
        </div>
      )}
    </AccountShell>
  );
}
