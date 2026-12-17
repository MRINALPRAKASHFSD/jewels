import { Link } from "@tanstack/react-router";
import { ArrowRight, Coins, Gem } from "lucide-react";
import { aboutUsCopy } from "@/data/content";
import { policyNavigation } from "@/data/policy-navigation";
import { ClientReviewNotice } from "./ClientReviewNotice";
import { PolicyLink } from "./PolicyPageView";
import { Container, Reveal, SectionHeading, luxButton } from "./primitives";

const aboutNavigation = [
  { href: "#history", label: "Our history" },
  { href: "#people", label: "Our people" },
  { href: "#collections", label: "Collections" },
  { href: "#faqs", label: "FAQs" },
  { href: "#policies", label: "Policies" },
  { href: "#contact", label: "Contact" },
];

export function AboutUsView() {
  return (
    <>
      <section className="pt-32 lg:pt-40">
        <Container>
          <p className="eyebrow mb-6 text-muted-foreground">{aboutUsCopy.hero.eyebrow}</p>
          <div className="grid gap-10 border-b border-border pb-12 lg:grid-cols-[1.4fr_0.6fr] lg:items-end lg:pb-16">
            <Reveal>
              <h1 className="max-w-4xl font-display text-5xl leading-[1.04] sm:text-7xl lg:text-8xl">
                {aboutUsCopy.hero.title}
              </h1>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
                {aboutUsCopy.hero.intro}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="#history" className={luxButton({ variant: "primary" })}>
                  Read our story
                </a>
                <a href="#collections" className={luxButton({ variant: "secondary" })}>
                  Explore collections
                </a>
              </div>
            </Reveal>
          </div>
          <nav aria-label="About page sections" className="-mx-5 overflow-x-auto sm:mx-0">
            <ul className="no-scrollbar flex min-w-max gap-7 border-b border-border px-5 py-5 sm:px-0">
              {aboutNavigation.map((item) => (
                <li key={item.href}>
                  <a href={item.href} className="link-underline eyebrow text-muted-foreground">
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </Container>
      </section>

      <ClientReviewNotice>
        Client review draft. Confirm the supplied 1989 Meerut Cantt history, Lt. Lokesh Babbar
        attribution, and Mr. Atharava Babbar and Mr. Retesh Babbar names and co-founder roles before
        publication. Confirm the current assortment against approved catalogue records and confirm
        India delivery coverage with the client; 925 silver items must be added through Admin before
        this page describes them as available.
      </ClientReviewNotice>

      <section aria-label="Atharava Jewels at a glance" className="py-0">
        <Container className="grid grid-cols-1 divide-y divide-border border-b border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <Fact value="1989" label="The year our story began" />
          <Fact
            value="925 Sterling Silver"
            label="Catalogue filter ready; add approved items through Admin"
          />
          <Fact value="Meerut Cantt" label="Uttar Pradesh, India: where it all started" />
        </Container>
      </section>

      <section id="history" className="scroll-mt-24 py-20 lg:py-32">
        <Container className="grid gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:gap-20">
          <Reveal>
            <p className="eyebrow mb-5 text-muted-foreground">{aboutUsCopy.history.eyebrow}</p>
            <h2 className="font-display text-4xl sm:text-5xl lg:text-6xl">
              {aboutUsCopy.history.title}
            </h2>
            <p className="mt-7 text-base leading-relaxed text-foreground">
              {aboutUsCopy.history.opening}
            </p>
            <p className="mt-5 text-sm leading-7 text-muted-foreground">
              {aboutUsCopy.history.body}
            </p>
            <p className="mt-5 text-sm leading-7 text-muted-foreground">
              {aboutUsCopy.history.close}
            </p>
            <ol
              aria-label="Our journey"
              className="mt-10 space-y-7 border-l border-champagne/40 pl-6"
            >
              {aboutUsCopy.history.timeline.map((item) => (
                <li key={item.year} className="relative">
                  <span className="absolute -left-[1.93rem] top-1 h-3 w-3 rounded-full border border-champagne bg-background" />
                  <p className="font-display text-2xl">{item.year}</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
                </li>
              ))}
            </ol>
          </Reveal>
          <div className="grid grid-cols-2 items-start gap-4 sm:gap-6">
            <article className="flex aspect-[4/5] flex-col justify-between border border-border bg-secondary/60 p-5 sm:p-8">
              <Coins className="h-10 w-10 text-champagne" strokeWidth={1} aria-hidden="true" />
              <div>
                <p className="eyebrow mb-3 text-muted-foreground">Where it began</p>
                <p className="font-display text-4xl sm:text-5xl">1989</p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Silver coins in Meerut Cantt.
                </p>
              </div>
            </article>
            <article className="surface-dark flex aspect-[4/5] flex-col justify-between p-5 sm:p-8">
              <Gem className="h-10 w-10 text-champagne" strokeWidth={1} aria-hidden="true" />
              <div>
                <p className="eyebrow mb-3 text-champagne">Current range · confirm</p>
                <p className="font-display text-3xl sm:text-4xl">Catalogue review</p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Verify assortment and delivery claims against approved records.
                </p>
              </div>
            </article>
          </div>
        </Container>
      </section>

      <section aria-label="Our philosophy" className="bg-secondary/60 py-16 lg:py-24">
        <Container>
          <div className="mx-auto max-w-4xl text-center">
            <Gem
              className="mx-auto mb-7 h-10 w-10 text-champagne"
              strokeWidth={1}
              aria-hidden="true"
            />
            <blockquote className="font-display text-3xl italic leading-snug sm:text-5xl">
              {aboutUsCopy.history.quote}
            </blockquote>
          </div>
        </Container>
      </section>

      <section id="people" className="scroll-mt-24 py-20 lg:py-32">
        <Container>
          <SectionHeading
            eyebrow={aboutUsCopy.people.eyebrow}
            title={aboutUsCopy.people.title}
            intro={aboutUsCopy.people.intro}
          />
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <PersonCard
              name={aboutUsCopy.people.founder.name}
              role={aboutUsCopy.people.founder.role}
              bio={aboutUsCopy.people.founder.bio}
            />
            {aboutUsCopy.people.coFounders.map((person) => (
              <PersonCard key={person.name} name={person.name} role={person.role} />
            ))}
          </div>
        </Container>
      </section>

      <section id="collections" className="scroll-mt-24 bg-secondary/50 py-20 lg:py-32">
        <Container>
          <div className="grid gap-8 lg:grid-cols-2 lg:items-end">
            <SectionHeading
              eyebrow={aboutUsCopy.collections.eyebrow}
              title={aboutUsCopy.collections.title}
            />
            <p className="max-w-xl text-sm leading-7 text-muted-foreground">
              {aboutUsCopy.collections.intro}
            </p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            <CollectionCard
              title="Silver Jewellery"
              detail="925 sterling silver"
              to="/jewellery"
              metal={["925 Sterling Silver"]}
            />
            <CollectionCard
              title="Gold Jewellery"
              detail="Gold and precious stones"
              to="/jewellery"
              metal={["18K Gold", "22K Gold", "Rose Gold", "White Gold"]}
            />
          </div>
          <div className="mt-20">
            <SectionHeading
              align="center"
              eyebrow="Our values"
              title={aboutUsCopy.collections.valuesTitle}
            />
            <div className="mt-10 grid gap-8 border-t border-border pt-8 md:grid-cols-3 md:gap-0">
              {aboutUsCopy.collections.values.map((value, index) => (
                <div
                  key={value.title}
                  className="border-t border-border pt-6 md:border-l md:border-t-0 md:pl-8 md:first:border-l-0 md:first:pl-0 md:last:pr-0"
                >
                  <p className="eyebrow mb-4 text-champagne">0{index + 1}</p>
                  <h3 className="font-display text-2xl">{value.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-muted-foreground">{value.body}</p>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </section>

      <section className="surface-dark py-20 lg:py-28">
        <Container className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="eyebrow mb-5 text-champagne">Shop the collections</p>
            <h2 className="font-display text-4xl sm:text-5xl">Find a Piece That Speaks to You</h2>
            <p className="mt-5 max-w-xl text-sm leading-7 text-muted-foreground">
              Browse published jewellery. The supplied copy includes a 925 silver range; product
              availability depends on approved listings added through Admin.
            </p>
          </div>
          <div className="lg:justify-self-end">
            <Link to="/jewellery" className={luxButton({ variant: "ghostLight" })}>
              Browse jewellery <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </Container>
      </section>

      <section id="faqs" className="scroll-mt-24 py-20 lg:py-32">
        <Container className="grid gap-12 lg:grid-cols-[0.75fr_1.25fr] lg:gap-20">
          <SectionHeading
            eyebrow={aboutUsCopy.faqs.eyebrow}
            title={aboutUsCopy.faqs.title}
            intro={aboutUsCopy.faqs.intro}
          />
          <div className="border-t border-border">
            {aboutUsCopy.faqs.items.map((item) => {
              const policySlug = "policy" in item ? item.policy : undefined;
              const policy = policySlug
                ? policyNavigation.find((entry) => entry.slug === policySlug)
                : undefined;
              return (
                <details key={item.question} className="group border-b border-border">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 font-display text-xl marker:hidden sm:text-2xl">
                    {item.question}
                    <span
                      aria-hidden="true"
                      className="font-sans text-2xl font-light text-champagne transition-transform group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <div className="max-w-2xl pb-6 text-sm leading-7 text-muted-foreground">
                    <p>{item.answer}</p>
                    {policy && <PolicyLink slug={policy.slug} label={policy.title} />}
                  </div>
                </details>
              );
            })}
          </div>
        </Container>
      </section>

      <section id="policies" className="scroll-mt-24 bg-secondary/50 py-20 lg:py-28">
        <Container>
          <SectionHeading eyebrow="Policy drafts" title="Awaiting client approval." />
          <ul className="mt-8 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            {policyNavigation.map((policy) => (
              <li key={policy.slug} className="border-t border-border py-4">
                <PolicyLink slug={policy.slug} label={policy.title} />
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section id="contact" className="scroll-mt-24 py-20 lg:py-28">
        <Container className="grid gap-8 sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <p className="eyebrow mb-5 text-muted-foreground">{aboutUsCopy.contact.heading}</p>
            <h2 className="font-display text-4xl sm:text-5xl">We’re here to help.</h2>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground">
              {aboutUsCopy.contact.body}
            </p>
          </div>
          <Link to="/contact" className={luxButton({ variant: "primary" })}>
            Contact Atharava <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Container>
      </section>
    </>
  );
}

function Fact({ value, label }: { value: string; label: string }) {
  return (
    <div className="px-4 py-8 text-center first:pl-0 last:pr-0 sm:py-10">
      <p className="font-display text-3xl text-champagne sm:text-4xl">{value}</p>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">{label}</p>
    </div>
  );
}

function PersonCard({ name, role, bio }: { name: string; role: string; bio?: string }) {
  return (
    <article className="flex min-h-56 flex-col justify-center border border-border p-7 sm:p-9">
      <div>
        <p className="eyebrow mb-3 text-champagne">{role}</p>
        <h3 className="font-display text-2xl">{name}</h3>
        {bio && <p className="mt-3 text-sm leading-7 text-muted-foreground">{bio}</p>}
      </div>
    </article>
  );
}

function CollectionCard({
  title,
  detail,
  to,
  metal,
}: {
  title: string;
  detail: string;
  to: "/jewellery";
  metal: string[];
}) {
  return (
    <Link
      to={to}
      search={{ metal }}
      className="group flex min-h-52 flex-col justify-between border border-border bg-background p-7 transition-colors hover:border-champagne/60 sm:p-9"
    >
      <div>
        <Gem className="h-8 w-8 text-champagne" strokeWidth={1} aria-hidden="true" />
        <p className="mt-5 eyebrow text-muted-foreground">{detail}</p>
        <h3 className="font-display text-3xl">{title}</h3>
      </div>
      <span className="mt-8 inline-flex items-center gap-2 eyebrow text-muted-foreground">
        Shop collection
        <ArrowRight
          className="h-4 w-4 transition-transform group-hover:translate-x-1"
          aria-hidden="true"
        />
      </span>
    </Link>
  );
}
