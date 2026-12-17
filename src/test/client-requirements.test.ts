import { describe, expect, it } from "vitest";
import { aboutUsCopy } from "@/data/content";
import { filterConfig } from "@/data/catalog";
import { storePolicies, type PolicySlug } from "@/data/policies";

describe("client website content", () => {
  it("defines twelve uniquely addressable store policies", () => {
    const slugs = storePolicies.map((policy) => policy.slug);

    expect(slugs).toHaveLength(12);
    expect(new Set(slugs).size).toBe(12);
  });

  it("keeps policy relationships within the published route set", () => {
    const knownSlugs = new Set<PolicySlug>(storePolicies.map((policy) => policy.slug));

    for (const policy of storePolicies) {
      for (const relatedSlug of policy.related) {
        expect(knownSlugs.has(relatedSlug)).toBe(true);
      }
    }
  });

  it("does not expose square-bracket placeholders in public copy", () => {
    const publicPolicyCopy = storePolicies
      .flatMap((policy) => [
        policy.title,
        policy.description,
        policy.reviewNote,
        ...policy.sections.flatMap((section) => [
          section.title,
          ...section.blocks.flatMap((block) =>
            block.type === "paragraph" ? [block.text] : [...block.items],
          ),
        ]),
      ])
      .join(" ");

    expect(publicPolicyCopy).not.toMatch(/\[[A-Z][A-Z0-9 _/%-]*\]/);
    expect(JSON.stringify(aboutUsCopy)).not.toMatch(/\[[A-Z][A-Z0-9 _/%-]*\]/);
  });

  it("supports filtering products entered as 925 sterling silver", () => {
    expect(filterConfig.metal).toContain("925 Sterling Silver");
  });
});
