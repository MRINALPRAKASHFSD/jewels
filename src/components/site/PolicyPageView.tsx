import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { policyNavigation, type PolicyNavigationItem } from "@/data/policy-navigation";
import type { PolicySlug } from "@/data/policies";
import { ClientReviewNotice } from "./ClientReviewNotice";
import { Breadcrumb } from "./PageShell";
import { Container, Reveal } from "./primitives";

export function PolicyPageView({ policy }: { policy: PolicyNavigationItem }) {
  const links = policyNavigation.filter((item) =>
    policy.related.some((relatedSlug) => relatedSlug === item.slug),
  );

  return (
    <>
      <section className="pt-32 lg:pt-40">
        <Container>
          <Breadcrumb
            items={[{ label: "Home", to: "/" }, { label: "Policies" }, { label: policy.title }]}
          />
          <div className="mt-10 grid gap-8 border-b border-border pb-12 lg:mt-14 lg:grid-cols-[1.5fr_1fr] lg:items-end lg:pb-16">
            <Reveal>
              <p className="eyebrow mb-5 text-muted-foreground">
                Atharava Jewels · Store policy · Review draft
              </p>
              <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl">{policy.title}</h1>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="max-w-lg text-[0.95rem] leading-relaxed text-muted-foreground">
                This customer policy has not been approved or published.
              </p>
            </Reveal>
          </div>
        </Container>
      </section>

      <ClientReviewNotice title="Review draft — not published">
        The {policy.title} content is withheld while client and legal review is pending. It is not
        final, binding or effective customer policy and does not set terms for an order.
      </ClientReviewNotice>

      <Container className="grid gap-16 py-16 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-24 lg:py-24">
        <article className="max-w-3xl">
          <h2 className="font-display text-2xl sm:text-3xl">Customer terms are unavailable</h2>
          <p className="mt-5 text-sm leading-7 text-muted-foreground">
            This page shows its review status only. The working policy text remains in the project
            for review and is not served here as customer-facing terms.
          </p>
        </article>

        <aside className="h-fit border-t border-border pt-6 lg:sticky lg:top-24">
          <p className="eyebrow mb-5 text-muted-foreground">Related policies</p>
          <ul className="space-y-4 text-sm">
            {links.map((item) => (
              <li key={item.slug}>
                <PolicyLink slug={item.slug} label={item.shortTitle} />
              </li>
            ))}
          </ul>
          <div className="mt-10 border-t border-border pt-6">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Need help with an order? Contact the team through Enquiries.
            </p>
            <Link to="/contact" className="link-underline mt-4 inline-flex text-sm">
              Enquiries <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <Link
            to="/about-us"
            className="link-underline mt-10 inline-flex items-center text-xs uppercase tracking-[0.2em]"
          >
            <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
            About Atharava
          </Link>
        </aside>
      </Container>
    </>
  );
}

export function PolicyLink({ slug, label }: { slug: PolicySlug; label: string }) {
  return (
    <Link
      to="/policies/$slug"
      params={{ slug }}
      className="link-underline text-muted-foreground transition-colors hover:text-foreground"
    >
      {label}
    </Link>
  );
}
