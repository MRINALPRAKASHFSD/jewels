import { createFileRoute } from "@tanstack/react-router";
import { PolicyPageView } from "@/components/site/PolicyPageView";
import { getPolicyNavigation } from "@/data/policy-navigation";
import { Container } from "@/components/site/primitives";

export const Route = createFileRoute("/_site/policies/$slug")({
  head: ({ params }) => {
    const policy = getPolicyNavigation(params.slug);
    if (!policy) {
      return {
        meta: [
          { title: "Policy not found | Atharava Jewels" },
          { name: "robots", content: "noindex, nofollow" },
        ],
      };
    }

    return {
      meta: [
        { title: "Review draft: " + policy.title + " | Atharava Jewels" },
        {
          name: "description",
          content: "This customer policy has not been approved or published.",
        },
        { property: "og:site_name", content: "Atharava Jewels" },
        { property: "og:title", content: "Review draft: " + policy.title + " | Atharava Jewels" },
        {
          property: "og:description",
          content: "This customer policy has not been approved or published.",
        },
        { name: "robots", content: "noindex, nofollow" },
      ],
    };
  },
  component: PolicyPage,
});

function PolicyPage() {
  const { slug } = Route.useParams();
  const policy = getPolicyNavigation(slug);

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
