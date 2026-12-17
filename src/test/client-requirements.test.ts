import { describe, expect, it } from "vitest";
import { aboutUsCopy } from "@/data/content";
import { filterByMetal, filterConfig } from "@/data/catalog";
import { policyDrafts, type PolicySlug } from "@/data/policies";
import { policyNavigation } from "@/data/policy-navigation";

describe("client website content", () => {
  it("retains twelve uniquely addressable policy drafts in the repository", () => {
    const slugs = policyDrafts.map((policy) => policy.slug);

    expect(slugs).toHaveLength(12);
    expect(new Set(slugs).size).toBe(12);
  });

  it("keeps the approved navigation limited to the twelve review-draft routes", () => {
    const draftSlugs = new Set<PolicySlug>(policyDrafts.map((policy) => policy.slug));
    const navigationSlugs = new Set<PolicySlug>(policyNavigation.map((policy) => policy.slug));

    expect(navigationSlugs).toEqual(draftSlugs);
    expect(policyNavigation.every((policy) => !("sections" in policy))).toBe(true);

    for (const policy of policyNavigation) {
      for (const relatedSlug of policy.related) {
        expect(draftSlugs.has(relatedSlug)).toBe(true);
      }
    }
  });

  it("does not expose square-bracket placeholders in supplied review copy", () => {
    const policyReviewCopy = policyDrafts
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

    expect(policyReviewCopy).not.toMatch(/\[[A-Z][A-Z0-9 _/%-]*\]/);
    expect(JSON.stringify(aboutUsCopy)).not.toMatch(/\[[A-Z][A-Z0-9 _/%-]*\]/);
  });

  it("supports filtering products entered as 925 sterling silver", () => {
    expect(filterConfig.metal).toContain("925 Sterling Silver");
    const testRecords = [{ metal: "925 Sterling Silver" }, { metal: "18K Gold" }];

    expect(filterByMetal(testRecords, ["925 Sterling Silver"])).toEqual([testRecords[0]]);
  });
});
