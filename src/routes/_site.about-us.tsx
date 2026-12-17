import { createFileRoute } from "@tanstack/react-router";
import { AboutUsView } from "@/components/site/AboutUsView";
import { aboutUsCopy } from "@/data/content";
import { canonicalUrl } from "@/lib/site-seo";

export const Route = createFileRoute("/_site/about-us")({
  head: () => {
    const canonical = canonicalUrl("/about-us");
    const organization = {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "Atharava Jewels",
      description:
        "Atharava Jewels deals in silver and gold jewellery. The business began in 1989 as a small shop in Meerut Cantt, Uttar Pradesh, selling silver coins.",
      foundingDate: "1989",
      foundingLocation: {
        "@type": "Place",
        name: "Meerut Cantt",
        address: {
          "@type": "PostalAddress",
          addressLocality: "Meerut Cantt",
          addressRegion: "Uttar Pradesh",
          addressCountry: "IN",
        },
      },
      founder: {
        "@type": "Person",
        name: "Lokesh Babbar",
        honorificPrefix: "Lt.",
      },
      employee: [
        { "@type": "Person", name: "Atharava Babbar", jobTitle: "Co-founder" },
        { "@type": "Person", name: "Retesh Babbar", jobTitle: "Co-founder" },
      ],
      areaServed: { "@type": "Country", name: "India" },
      knowsAbout: ["Silver jewellery", "Gold jewellery"],
    };
    const faq = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: aboutUsCopy.faqs.items.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    };

    return {
      meta: [
        { title: aboutUsCopy.meta.title },
        { name: "description", content: aboutUsCopy.meta.description },
        { property: "og:site_name", content: "Atharava Jewels" },
        { property: "og:title", content: "About Atharava Jewels – Since 1989" },
        { property: "og:description", content: aboutUsCopy.meta.description },
        ...(canonical ? [{ property: "og:url", content: canonical }] : []),
        { name: "twitter:card", content: "summary" },
        { name: "robots", content: "noindex, nofollow" },
      ],
      links: canonical ? [{ rel: "canonical", href: canonical }] : [],
      scripts: [
        { type: "application/ld+json", children: JSON.stringify(organization) },
        { type: "application/ld+json", children: JSON.stringify(faq) },
      ],
    };
  },
  component: AboutUsPage,
});

function AboutUsPage() {
  return <AboutUsView />;
}
