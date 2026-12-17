import { createFileRoute } from "@tanstack/react-router";
import { PolicyPageView } from "@/components/site/PolicyPageView";
import { getStorePolicy } from "@/data/policies";
import { canonicalUrl } from "@/lib/site-seo";
import { Container } from "@/components/site/primitives";

export const Route = createFileRoute("/_site/policies/$slug")({
  head: ({ params }) => {
    const policy = getStorePolicy(params.slug);
    if (!policy) {
      return {
        meta: [
          { title: "Policy not found | Atharava Jewels" },
          { name: "robots", content: "noindex, nofollow" },
        ],
      };
    }

    const canonical = canonicalUrl("/policies/" + policy.slug);
    return {
      meta: [
        { title: policy.title + " | Atharava Jewels" },
        { name: "description", content: policy.description },
        { property: "og:site_name", content: "Atharava Jewels" },
        { property: "og:title", content: policy.title + " | Atharava Jewels" },
        { property: "og:description", content: policy.description },
        ...(canonical ? [{ property: "og:url", content: canonical }] : []),
        { name: "robots", content: "noindex, nofollow" },
      ],
      links: canonical ? [{ rel: "canonical", href: canonical }] : [],
    };
  },
  component: PolicyPage,
});

function PolicyPage() {
  const { slug } = Route.useParams();
  const policy = getStorePolicy(slug);

  if (!policy) {
    return (
      <Container className="py-32 lg:py-44">
        <p className="eyebrow mb-5 text-muted-foreground">Store policies</p>
        <h1 className="font-display text-5xl sm:text-7xl">Policy not found</h1>
      </Container>
    );
  }

  return <PolicyPageView policy={policy} />;
}
