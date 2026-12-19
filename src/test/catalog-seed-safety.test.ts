import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = path.resolve(
  process.cwd(),
  "supabase/migrations/20261219140000_unpublish_demo_seed_content.sql",
);

describe("demo catalogue seed safeguard migration", () => {
  it("moves matching demo product rows to drafts without changing their data", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");
    const productSeedBlock = sql.split(
      ") AS demo(slug, name, price, metal, stone, certification, seed_date)",
    )[0]!;
    const productSlugRows = [...productSeedBlock.matchAll(/^ {2}\('([a-z0-9-]+)',/gm)].map(
      (match) => match[1],
    );

    expect(productSlugRows).toHaveLength(16);
    expect(sql).toContain("SET status = 'draft'");
    expect(sql).toContain("product.price IS NOT DISTINCT FROM demo.price");
    expect(sql).toContain("product.certification IS NOT DISTINCT FROM demo.certification");
    expect(sql).toContain("product.status = 'published'");
    expect(sql).not.toMatch(/\bDELETE\s+FROM\b/i);
    expect(sql).not.toMatch(/SET\s+is_active\s*=/i);
    expect(sql).not.toMatch(/SET\s+(?:price|metal|stone|certification)\s*=/i);
  });

  it("moves the unchanged demo collections and lookbook objects to drafts", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");

    expect(sql).toContain("SET status = 'draft'");
    expect(sql).toContain("collection.description = demo.description");
    expect(sql).toContain("collection.status = 'published'");
    expect(sql).toContain("('Lookbook I', 'look-1/image.jpg')");
    expect(sql).toContain("('Lookbook II', 'look-2/image.jpg')");
    expect(sql).toContain("('Lookbook III', 'look-3/image.jpg')");
    expect(sql).toContain("lookbook.status = 'published'");
    expect(sql).not.toMatch(/(?:collection|lookbook)\.is_active\b/);
    expect(sql).not.toMatch(/\bDELETE\s+FROM\b/i);
  });
});
