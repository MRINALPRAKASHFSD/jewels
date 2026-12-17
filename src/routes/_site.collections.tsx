import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageShell";
import { CollectionCard } from "@/components/site/cards";
import { Container, Reveal } from "@/components/site/primitives";
import { useSuspenseQuery } from "@tanstack/react-query";
import { collectionsQuery } from "@/lib/catalog.queries";
export const Route = createFileRoute("/_site/collections")({
  head: () => ({
    meta: [
      { title: "Collections — Atharava Jewels" },
      {
        name: "description",
        content: "Discover the Atharava Jewels collections.",
      },
      { property: "og:title", content: "Collections — Atharava Jewels" },
      {
        property: "og:description",
        content: "Discover the Atharava Jewels collections.",
      },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(collectionsQuery()),
  component: Page,
});

function Page() {
  const { data: collections } = useSuspenseQuery(collectionsQuery());
  return (
    <PageHeader
      eyebrow="Collections"
      title="Collections"
      intro="Discover the Atharava Jewels collections."
    >
      <Container className="grid gap-12 py-20 md:grid-cols-3 md:gap-8 lg:py-28">
        {collections.map((c, i) => (
          <Reveal key={c.id} delay={i * 0.1}>
            <CollectionCard collection={c} />
          </Reveal>
        ))}
      </Container>
    </PageHeader>
  );
}
