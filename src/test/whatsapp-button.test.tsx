import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ whatsappNumber: "" }));

vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-query")>();
  return {
    ...actual,
    useQuery: () => ({ data: { whatsappNumber: state.whatsappNumber } }),
  };
});

import { WhatsAppButton } from "@/components/site/WhatsAppButton";

describe("WhatsApp CTA", () => {
  afterEach(() => {
    cleanup();
    state.whatsappNumber = "";
  });

  it("renders no dead link when there is no configured contact number", () => {
    render(<WhatsAppButton />);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("links only to the configured WhatsApp recipient", () => {
    state.whatsappNumber = "919876543210";
    render(<WhatsAppButton productName="Silver Ring" />);

    expect(screen.getByRole("link", { name: "Enquire on WhatsApp" })).toHaveAttribute(
      "href",
      expect.stringContaining("https://wa.me/919876543210"),
    );
    expect(screen.getByRole("link").getAttribute("href")).toContain("Silver%20Ring");
  });
});
