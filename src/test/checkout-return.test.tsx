import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocked = vi.hoisted(() => ({
  verify: vi.fn(),
  search: {
    order_id: "123e4567-e89b-12d3-a456-426614174000",
    productId: "123e4567-e89b-12d3-a456-426614174001",
    slug: "heritage-ring",
  },
}));

vi.mock("@tanstack/react-router", async () => {
  const ReactModule = await import("react");
  return {
    createFileRoute: () => (options: unknown) => ({ options, useSearch: () => mocked.search }),
    Link: ({
      to,
      search,
      children,
    }: {
      to: string;
      search?: Record<string, string>;
      children: ReactNode;
    }) => {
      const query = search ? `?${new URLSearchParams(search).toString()}` : "";
      return ReactModule.createElement("a", { href: `${to}${query}` }, children);
    },
  };
});

vi.mock("@/lib/payment/payment.functions", () => ({ verifyPaymentStatus: mocked.verify }));

vi.mock("@/components/site/primitives", async () => {
  const ReactModule = await import("react");
  const wrapper = ({ children, className }: { children: ReactNode; className?: string }) =>
    ReactModule.createElement("div", { className }, children);
  const button = ({
    children,
    variant: _variant,
    ...props
  }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: string }) =>
    ReactModule.createElement("button", props, children);
  return { Container: wrapper, Reveal: wrapper, LuxButton: button };
});

import { CheckoutReturnPage } from "@/routes/_site.checkout.return";

describe("checkout return and recovery states", () => {
  beforeEach(() => {
    mocked.search.order_id = "123e4567-e89b-12d3-a456-426614174000";
    mocked.search.productId = "123e4567-e89b-12d3-a456-426614174001";
    mocked.search.slug = "heritage-ring";
    mocked.verify.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("shows a success state only after the server verification response", async () => {
    mocked.verify.mockResolvedValue({ status: "paid", amount: 12500 });
    render(<CheckoutReturnPage />);
    expect(await screen.findByText("Thank you.")).toBeInTheDocument();
    expect(screen.getByText("₹12,500")).toBeInTheDocument();
    expect(mocked.verify).toHaveBeenCalledWith({
      data: { orderId: "123e4567-e89b-12d3-a456-426614174000" },
    });
  });

  it("shows pending and lets the customer ask the server to verify again", async () => {
    mocked.verify.mockResolvedValue({ status: "pending" });
    render(<CheckoutReturnPage />);
    expect(await screen.findByText("Payment pending")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Check payment status again" }));
    await waitFor(() => expect(mocked.verify).toHaveBeenCalledTimes(2));
  });

  it("shows a failed state with a retry link to the original product", async () => {
    mocked.verify.mockResolvedValue({ status: "failed" });
    render(<CheckoutReturnPage />);
    expect(await screen.findByText("Payment was not completed")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Try checkout again" })).toHaveAttribute(
      "href",
      "/checkout?productId=123e4567-e89b-12d3-a456-426614174001&slug=heritage-ring",
    );
  });

  it("shows a distinct cancellation state and safe retry path", async () => {
    mocked.verify.mockResolvedValue({ status: "cancelled" });
    render(<CheckoutReturnPage />);
    expect(await screen.findByText("Payment cancelled")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Try checkout again" })).toBeInTheDocument();
  });

  it("does not say the customer was not charged when verification is unavailable", async () => {
    mocked.verify.mockResolvedValue({ status: "error" });
    render(<CheckoutReturnPage />);
    expect(await screen.findByText("We couldn't confirm payment")).toBeInTheDocument();
    expect(screen.getByText(/contact us before starting another payment/i)).toBeInTheDocument();
  });
});
