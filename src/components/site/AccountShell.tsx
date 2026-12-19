import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Container, Reveal } from "@/components/site/primitives";

export const accountInput =
  "mt-2 w-full border border-border bg-transparent px-4 py-3 text-sm outline-none transition-colors focus:border-foreground";

export function AccountShell({
  eyebrow = "ATHARAVA ACCOUNT",
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <main className="min-h-[75vh] bg-background pt-28 md:pt-36">
      <Container className="max-w-3xl pb-24">
        <Reveal className="mx-auto max-w-xl">
          <p className="eyebrow text-muted-foreground">{eyebrow}</p>
          <h1 className="mt-5 font-display text-4xl sm:text-5xl">{title}</h1>
          {description && (
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          )}
          <div className="mt-9 border border-border p-6 sm:p-9">{children}</div>
        </Reveal>
      </Container>
    </main>
  );
}

export function AccountTextLink({
  to,
  children,
}: {
  to: "/account/login" | "/account/register" | "/account/forgot-password";
  children: ReactNode;
}) {
  return (
    <Link to={to} className="underline underline-offset-4 hover:text-muted-foreground">
      {children}
    </Link>
  );
}

export function AccountError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-sm text-destructive">
      {children}
    </p>
  );
}

export function AccountNotice({ children }: { children: ReactNode }) {
  return (
    <p
      role="status"
      className="border border-border bg-secondary/40 px-4 py-3 text-sm leading-relaxed"
    >
      {children}
    </p>
  );
}
