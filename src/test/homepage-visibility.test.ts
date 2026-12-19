import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { mergeHome } from "@/data/home";

describe("homepage section visibility", () => {
  it("keeps an Admin-hidden section hidden when the public row is returned", () => {
    const home = mergeHome({
      craftsmanship: { active: false, content: { heading: "Hidden section" } },
    });

    expect(home["craftsmanship"]?.active).toBe(false);
  });

  it("keeps default sections available when there is no CMS row", () => {
    const home = mergeHome({});

    expect(home["hero"]?.active).toBe(true);
    expect(home["craftsmanship"]?.active).toBe(true);
  });

  it("allows public reads of section visibility without exposing staff drafts", () => {
    const migration = readFileSync(
      "supabase/migrations/20261219141000_homepage_visibility_flag.sql",
      "utf8",
    );

    expect(migration).toContain('DROP POLICY IF EXISTS "Visible homepage sections"');
    expect(migration).toContain("FOR SELECT TO anon, authenticated");
    expect(migration).toContain("USING (true)");
    expect(migration).not.toContain("ON public.homepage_drafts");
    expect(migration).not.toMatch(/\b(?:INSERT|UPDATE|DELETE)\s+ON\s+public\.homepage_sections/i);
  });
});
