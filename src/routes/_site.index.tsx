import { createFileRoute } from "@tanstack/react-router";
import { HomeView } from "@/components/site/HomeView";
import { mergeHome } from "@/data/home";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  collectionsQuery,
  featuredProductsQuery,
  homeContentQuery,
  lookbookQuery,
} from "@/lib/catalog.queries";

export const Route = createFileRoute("/_site/")({
  head: () => ({
    meta: [
      { title: "Atharava Jewels — Fine Jewellery" },
      {
        name: "description",
        content:
          "Discover Atharava Jewels: a jewellery house rooted in silver, shaped by trust, and growing since 1989.",
      },
      { property: "og:title", content: "Atharava Jewels — Fine Jewellery" },
      {
        property: "og:description",
        content: "A jewellery house rooted in silver and shaped by trust since 1989.",
      },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(collectionsQuery()),
      context.queryClient.ensureQueryData(featuredProductsQuery(4)),
      context.queryClient.ensureQueryData(homeContentQuery()),
      context.queryClient.ensureQueryData(lookbookQuery()),
    ]),
  component: Home,
});

function Home() {
  const { data: collections } = useSuspenseQuery(collectionsQuery());
  const { data: products } = useSuspenseQuery(featuredProductsQuery(4));
  const { data: content } = useSuspenseQuery(homeContentQuery());
  const { data: lookbook } = useSuspenseQuery(lookbookQuery());
  return (
    <HomeView
      home={mergeHome(content)}
      collections={collections}
      products={products}
      lookbook={lookbook}
    />
  );
}
