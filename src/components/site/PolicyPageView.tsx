import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { storePolicies, type PolicySlug, type StorePolicy } from "@/data/policies";
import { ClientReviewNotice } from "./ClientReviewNotice";
import { Breadcrumb } from "./PageShell";
import { Container, Reveal } from "./primitives";

export function PolicyPageView({ policy }: { policy: StorePolicy }) {
  const links = storePolicies.filter((item) =>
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
              <p className="eyebrow mb-5 text-muted-foreground">Atharava Jewels · Store policy</p>
              <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl">{policy.title}</h1>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="max-w-lg text-[0.95rem] leading-relaxed text-muted-foreground">
                {policy.description}
              </p>
            </Reveal>
          </div>
        </Container>
      </section>

      <ClientReviewNotice>{policy.reviewNote}</ClientReviewNotice>

      <Container className="grid gap-16 py-16 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-24 lg:py-24">
        <article className="max-w-3xl">
          <p className="mb-12 text-sm leading-relaxed text-muted-foreground">
            This page is a review draft. Only terms supplied in the client documents are shown;
            unresolved business details and optional suggestions are omitted.
          </p>
          <div className="space-y-12">
            {policy.sections.map((section) => (
              <section key={section.title} aria-labelledby={"policy-" + section.title}>
                <h2 id={"policy-" + section.title} className="font-display text-2xl sm:text-3xl">
                  {section.title}
                </h2>
                <div className="mt-5 space-y-4 text-sm leading-7 text-muted-foreground">
                  {section.blocks.map((block, index) =>
                    block.type === "paragraph" ? (
                      <p key={section.title + "-" + index}>{block.text}</p>
                    ) : (
                      <ul key={section.title + "-" + index} className="list-disc space-y-2 pl-5">
                        {block.items.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    ),
                  )}
                </div>
              </section>
            ))}
          </div>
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
