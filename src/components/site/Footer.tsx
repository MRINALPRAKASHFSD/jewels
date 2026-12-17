import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Container } from "./primitives";
import { storePolicies } from "@/data/policies";

const cols: {
  title: string;
  links: {
    label: string;
    to?: "/jewellery" | "/collections" | "/lookbook" | "/about-us" | "/craftsmanship" | "/contact";
  }[];
}[] = [
  {
    title: "Explore",
    links: [
      { label: "Jewellery", to: "/jewellery" },
      { label: "Collections", to: "/collections" },
      { label: "Lookbook", to: "/lookbook" },
    ],
  },
  {
    title: "The House",
    links: [
      { label: "Our Story", to: "/about-us" },
      { label: "Craftsmanship", to: "/craftsmanship" },
      { label: "Contact", to: "/contact" },
    ],
  },
  {
    title: "Client Services",
    links: [
      { label: "Enquiries", to: "/contact" },
      { label: "Care Guide" },
      { label: "Shipping" },
      { label: "Returns" },
    ],
  },
  {
    title: "Follow",
    links: [{ label: "Instagram" }, { label: "Pinterest" }, { label: "Facebook" }],
  },
];

export function Footer() {
  return (
    <footer className="surface-dark">
      <Container className="pb-10 pt-24 lg:pt-32">
        <div className="grid gap-16 lg:grid-cols-[1.1fr_2fr] lg:gap-24">
          <div>
            <p className="wordmark text-3xl">Atharava</p>
            <p className="font-display mt-6 max-w-xs text-2xl leading-snug text-foreground/85">
              Jewellery designed to become part of your story.
            </p>
            <form className="mt-12 max-w-sm" onSubmit={(e) => e.preventDefault()}>
              <label htmlFor="newsletter" className="eyebrow text-muted-foreground">
                Receive stories from Atharava
              </label>
              <div className="mt-4 flex items-center border-b border-foreground/30 focus-within:border-foreground">
                <input
                  id="newsletter"
                  type="email"
                  required
                  placeholder="Email address"
                  className="h-12 min-w-0 flex-1 bg-transparent text-sm placeholder:text-muted-foreground focus:outline-none"
                />
                <button
                  type="submit"
                  className="eyebrow flex h-12 items-center gap-2 pl-4 transition-opacity hover:opacity-70"
                >
                  Subscribe <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.25} />
                </button>
              </div>
            </form>
          </div>
          <div className="grid grid-cols-2 gap-x-8 gap-y-12 sm:grid-cols-4">
            {cols.map((c) => (
              <div key={c.title}>
                <p className="eyebrow mb-6 text-muted-foreground">{c.title}</p>
                <ul className="space-y-3 text-sm">
                  {c.links.map((l) => (
                    <li key={l.label}>
                      {l.to ? (
                        <Link to={l.to} className="link-underline">
                          {l.label}
                        </Link>
                      ) : (
                        <a href="#" className="link-underline">
                          {l.label}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-16 border-t border-border pt-10">
          <p className="eyebrow mb-6 text-muted-foreground">Store policies</p>
          <ul className="grid grid-cols-2 gap-x-8 gap-y-4 text-sm sm:grid-cols-3 lg:grid-cols-6">
            {storePolicies.map((policy) => (
              <li key={policy.slug}>
                <Link
                  to="/policies/$slug"
                  params={{ slug: policy.slug }}
                  className="link-underline text-muted-foreground"
                >
                  {policy.shortTitle}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-24 flex flex-col gap-4 border-t border-border pt-8 eyebrow text-muted-foreground sm:flex-row sm:justify-between">
          <span>© 2026 Atharava Jewels</span>
          <div className="flex gap-8">
            <Link to="/policies/$slug" params={{ slug: "privacy" }} className="link-underline">
              Privacy
            </Link>
            <Link to="/policies/$slug" params={{ slug: "terms" }} className="link-underline">
              Terms
            </Link>
          </div>
        </div>
      </Container>
    </footer>
  );
}
