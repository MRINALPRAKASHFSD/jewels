import { createFileRoute } from "@tanstack/react-router";
import { AboutUsView } from "@/components/site/AboutUsView";
import { aboutUsCopy } from "@/data/content";
import { canonicalUrl } from "@/lib/site-seo";

export const Route = createFileRoute("/_site/about-us")({
  head: () => {
    const canonical = canonicalUrl("/about-us");
    return {
      meta: [
        { title: aboutUsCopy.meta.title },
        { name: "description", content: aboutUsCopy.meta.description },
        { property: "og:site_name", content: "Atharava Jewels" },
        { property: "og:title", content: aboutUsCopy.meta.title },
        { property: "og:description", content: aboutUsCopy.meta.description },
        ...(canonical ? [{ property: "og:url", content: canonical }] : []),
        { name: "twitter:card", content: "summary" },
        { name: "robots", content: "noindex, nofollow" },
      ],
      links: canonical ? [{ rel: "canonical", href: canonical }] : [],
    };
  },
  component: AboutUsPage,
});

function AboutUsPage() {
  return <AboutUsView />;
}
