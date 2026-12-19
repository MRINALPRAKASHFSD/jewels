/** Cashfree return page. The query string is a lookup key, never payment proof. */

import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { useEffect, useState } from "react";
import { Container, LuxButton, Reveal } from "@/components/site/primitives";
import { verifyPaymentStatus } from "@/lib/payment/payment.functions";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";

const searchSchema = z.object({
  order_id: z.string().uuid().optional(),
  productId: z.string().uuid().optional(),
  slug: z.string().max(160).optional(),
});

export const Route = createFileRoute("/_site/checkout/return")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Order Confirmation | Atharava Jewels" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: CheckoutReturnPage,
});

type VerifyState =
  | { phase: "loading" }
  | { phase: "paid"; amount: number }
  | { phase: "pending" }
  | { phase: "failed" }
  | { phase: "cancelled" }
  | { phase: "error" }
  | { phase: "no-order" };

export function CheckoutReturnPage() {
  const { order_id, productId, slug } = Route.useSearch();
  const [state, setState] = useState<VerifyState>({ phase: "loading" });
  const [checkCount, setCheckCount] = useState(0);

  useEffect(() => {
    if (!order_id) {
      setState({ phase: "no-order" });
      return;
    }

    let active = true;
    setState({ phase: "loading" });
    verifyPaymentStatus({ data: { orderId: order_id } })
      .then((result) => {
        if (!active) return;
        if (result.status === "paid") setState({ phase: "paid", amount: result.amount });
        else if (result.status === "pending") setState({ phase: "pending" });
        else if (result.status === "failed") setState({ phase: "failed" });
        else if (result.status === "cancelled") setState({ phase: "cancelled" });
        else setState({ phase: "error" });
      })
      .catch(() => {
        if (active) setState({ phase: "error" });
      });

    return () => {
      active = false;
    };
  }, [order_id, checkCount]);

  const retryLink =
    productId && slug ? (
      <Link to="/checkout" search={{ productId, slug }}>
        <LuxButton variant="primary">Try checkout again</LuxButton>
      </Link>
    ) : (
      <Link to="/jewellery">
        <LuxButton variant="primary">Browse jewellery</LuxButton>
      </Link>
    );

  return (
    <main className="min-h-screen bg-background pt-24 md:pt-32">
      <Container className="max-w-2xl py-24">
        {state.phase === "loading" && (
          <div className="flex flex-col items-center gap-6 py-20">
            <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
            <p className="text-muted-foreground">Verifying your payment securely…</p>
          </div>
        )}

        {state.phase === "paid" && (
          <Reveal className="text-center">
            <CheckCircle2 className="mx-auto mb-6 h-14 w-14 text-green-600" strokeWidth={1.25} />
            <h1 className="font-display text-5xl sm:text-6xl">Thank you.</h1>
            <p className="mx-auto mt-6 max-w-md leading-relaxed text-muted-foreground">
              Your payment of{" "}
              <span className="font-medium text-foreground">
                ₹{state.amount.toLocaleString("en-IN")}
              </span>{" "}
              has been confirmed.
            </p>
            {order_id && (
              <p className="mt-3 text-sm text-muted-foreground">
                Order reference: <span className="font-mono">{order_id}</span>
              </p>
            )}
            <div className="mt-12 flex flex-col justify-center gap-4 sm:flex-row">
              <Link to="/jewellery">
                <LuxButton variant="secondary">Continue browsing</LuxButton>
              </Link>
              <Link to="/">
                <LuxButton variant="tertiary">Return home</LuxButton>
              </Link>
            </div>
          </Reveal>
        )}

        {state.phase === "pending" && (
          <Reveal className="text-center">
            <Loader2 className="mx-auto mb-6 h-14 w-14 text-warning" strokeWidth={1.25} />
            <h1 className="font-display text-4xl">Payment pending</h1>
            <p className="mx-auto mt-6 max-w-md leading-relaxed text-muted-foreground">
              Cashfree has not confirmed the final status yet. Check again in a moment. If your bank
              shows a debit, please wait for confirmation or contact us before paying again.
            </p>
            {order_id && (
              <p className="mt-3 text-sm text-muted-foreground">
                Order reference: <span className="font-mono">{order_id}</span>
              </p>
            )}
            <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
              <LuxButton variant="secondary" onClick={() => setCheckCount((count) => count + 1)}>
                Check payment status again
              </LuxButton>
              <Link to="/contact">
                <LuxButton variant="tertiary">Contact us</LuxButton>
              </Link>
            </div>
          </Reveal>
        )}

        {state.phase === "error" && (
          <Reveal className="text-center">
            <XCircle className="mx-auto mb-6 h-14 w-14 text-destructive" strokeWidth={1.25} />
            <h1 className="font-display text-4xl">We couldn't confirm payment</h1>
            <p className="mx-auto mt-6 max-w-md leading-relaxed text-muted-foreground">
              Please check the payment status again or contact us before starting another payment.
            </p>
            <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
              {order_id && (
                <LuxButton variant="secondary" onClick={() => setCheckCount((count) => count + 1)}>
                  Check again
                </LuxButton>
              )}
              <Link to="/contact">
                <LuxButton variant="tertiary">Contact us</LuxButton>
              </Link>
            </div>
          </Reveal>
        )}

        {(state.phase === "failed" ||
          state.phase === "cancelled" ||
          state.phase === "no-order") && (
          <Reveal className="text-center">
            <XCircle className="mx-auto mb-6 h-14 w-14 text-destructive" strokeWidth={1.25} />
            <h1 className="font-display text-4xl">
              {state.phase === "cancelled"
                ? "Payment cancelled"
                : state.phase === "no-order"
                  ? "Order not found"
                  : "Payment was not completed"}
            </h1>
            <p className="mx-auto mt-6 max-w-md leading-relaxed text-muted-foreground">
              {state.phase === "no-order"
                ? "We couldn't find the order details. Please return to the jewellery catalogue."
                : "The payment was not confirmed. If your account shows a debit, contact us before trying again."}
            </p>
            {order_id && (
              <p className="mt-3 text-sm text-muted-foreground">
                Order reference: <span className="font-mono">{order_id}</span>
              </p>
            )}
            <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
              {retryLink}
              <Link to="/contact">
                <LuxButton variant="secondary">Contact us</LuxButton>
              </Link>
            </div>
          </Reveal>
        )}
      </Container>
    </main>
  );
}
