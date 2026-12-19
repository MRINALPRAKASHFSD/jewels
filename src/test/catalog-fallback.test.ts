import { describe, expect, it, vi } from "vitest";
import { allowMockCatalogFallback, catalogFallback } from "@/lib/catalog-fallback";

describe("public catalogue failure behavior", () => {
  it("allows sample content only outside a production build", () => {
    expect(allowMockCatalogFallback(false)).toBe(true);
    expect(allowMockCatalogFallback(true)).toBe(false);
  });

  it("returns a mock value for local development", () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const samples = [{ id: "development-only" }];

    expect(catalogFallback(samples, "products", new Error("offline"), false)).toBe(samples);
  });

  it("fails safely instead of presenting sample products in production", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    expect(() =>
      catalogFallback([{ name: "Sample Gold Ring" }], "products", new Error(), true),
    ).toThrow("This content is temporarily unavailable.");
  });
});
