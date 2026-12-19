import { createFileRoute, Link } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import {
  AccountError,
  AccountShell,
  AccountNotice,
  accountInput,
} from "@/components/site/AccountShell";
import { LuxButton } from "@/components/site/primitives";
import { supabase } from "@/integrations/supabase/client";
import { resendCustomerVerification, verifyCustomerEmail } from "@/lib/customer/auth";

const searchSchema = z.object({
  code: z.string().optional(),
  token_hash: z.string().optional(),
  type: z.enum(["signup", "email"]).optional(),
});

export const Route = createFileRoute("/_site/auth/verify")({
  ssr: false,
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Verify your email — Atharava Jewels" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: VerifyEmailPage,
});

function VerifyEmailPage() {
  const { code, token_hash, type } = Route.useSearch();
  const verificationResult = useRef<Promise<boolean> | null>(null);
  const [state, setState] = useState<"checking" | "verified" | "error">("checking");
  const [email, setEmail] = useState("");
  const [resendState, setResendState] = useState<"idle" | "busy" | "sent" | "error">("idle");

  useEffect(() => {
    let active = true;
    if (!verificationResult.current) {
      verificationResult.current = (async () => {
        try {
          let error: { message: string } | null = null;
          if (code) {
            ({ error } = await verifyCustomerEmail({ code }));
          } else if (token_hash && type) {
            ({ error } = await verifyCustomerEmail({ tokenHash: token_hash, type }));
          } else {
            const { data } = await supabase.auth.getUser();
            if (data.user?.email_confirmed_at) {
              return true;
            }
            return false;
          }
          return !error;
        } catch {
          return false;
        } finally {
          if (code || token_hash) {
            window.history.replaceState(
              window.history.state,
              document.title,
              window.location.pathname,
            );
          }
        }
      })();
    }
    void verificationResult.current.then((verified) => {
      if (active) setState(verified ? "verified" : "error");
    });
    return () => {
      active = false;
    };
  }, [code, token_hash, type]);

  async function resend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedEmail = z.string().trim().email().max(255).safeParse(email);
    if (!parsedEmail.success) {
      setResendState("error");
      return;
    }
    setResendState("busy");
    try {
      await resendCustomerVerification(parsedEmail.data, window.location.origin);
      setResendState("sent");
    } catch {
      setResendState("error");
    }
  }

  return (
    <AccountShell
      title="Verify your email"
      description="Email verification helps protect access to your Atharava account."
    >
      {state === "checking" ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Checking your link…
        </p>
      ) : state === "verified" ? (
        <div className="space-y-5">
          <AccountNotice>Your email is verified. You can continue to your account.</AccountNotice>
          <Link to="/account" className="inline-flex">
            <LuxButton>Continue to account</LuxButton>
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          <AccountError>
            This verification link is invalid or has expired. You can request another link below.
          </AccountError>
          <form onSubmit={resend} className="space-y-4">
            <label className="block text-xs font-medium">
              Email address
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className={accountInput}
              />
            </label>
            {resendState === "sent" && (
              <AccountNotice>
                If a pending account exists for this email, a new verification link is on its way.
              </AccountNotice>
            )}
            {resendState === "error" && (
              <AccountError>
                We couldn't send a verification link. Check the email address and try again.
              </AccountError>
            )}
            <LuxButton type="submit" variant="secondary" disabled={resendState === "busy"}>
              {resendState === "busy" && <Loader2 className="h-4 w-4 animate-spin" />}Resend
              verification email
            </LuxButton>
          </form>
          <Link to="/account/login" className="inline-block text-sm underline underline-offset-4">
            Go to sign in
          </Link>
        </div>
      )}
    </AccountShell>
  );
}
