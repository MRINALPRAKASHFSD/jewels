import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_site/about")({
  beforeLoad: () => {
    throw redirect({ to: "/about-us" });
  },
});
