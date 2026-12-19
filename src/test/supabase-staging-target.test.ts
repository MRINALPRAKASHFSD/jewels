import { describe, expect, it } from "vitest";
import {
  getStagingSupabaseTarget,
  useStagingSupabaseTarget,
} from "@/test/helpers/supabase-staging-target";

const STAGING_REF = "abcdefghijklmnopqrst";

function keyWithClaims(claims: Record<string, unknown>): string {
  return `header.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.signature`;
}

function testEnvironment(projectRef = STAGING_REF): Record<string, string> {
  return {
    RUN_LIVE_DB_TESTS: "true",
    SUPABASE_TEST_PROJECT_REF: projectRef,
    SUPABASE_TEST_URL: `https://${projectRef}.supabase.co`,
    SUPABASE_TEST_PUBLISHABLE_KEY: keyWithClaims({ ref: projectRef, role: "anon" }),
    SUPABASE_TEST_SERVICE_ROLE_KEY: keyWithClaims({ ref: projectRef, role: "service_role" }),
  };
}

describe("staging Supabase test target guard", () => {
  it("does not resolve a target when live tests are not explicitly enabled", () => {
    expect(getStagingSupabaseTarget("RUN_LIVE_DB_TESTS", {})).toBeNull();
  });

  it("accepts a dedicated HTTPS staging target with matching JWT project claims", () => {
    const env = testEnvironment();
    expect(getStagingSupabaseTarget("RUN_LIVE_DB_TESTS", env)).toMatchObject({
      projectRef: STAGING_REF,
      url: `https://${STAGING_REF}.supabase.co`,
    });
  });

  it.each(["flumamltbxguvimcairr", "gwtuegmszbuvkzlcfpvy"])(
    "rejects blocked project ref %s",
    (projectRef) => {
      expect(() =>
        getStagingSupabaseTarget("RUN_LIVE_DB_TESTS", testEnvironment(projectRef)),
      ).toThrow(/production or legacy project/i);
    },
  );

  it("fails closed when opt-in is truthy but not exactly true", () => {
    expect(() => getStagingSupabaseTarget("RUN_LIVE_DB_TESTS", { RUN_LIVE_DB_TESTS: "1" })).toThrow(
      /must be exactly true/i,
    );
  });

  it("fails closed when the target or dedicated test credentials are missing", () => {
    expect(() =>
      getStagingSupabaseTarget("RUN_LIVE_DB_TESTS", { RUN_LIVE_DB_TESTS: "true" }),
    ).toThrow(/dedicated staging variable/i);
  });

  it("never falls back to generic application credentials", () => {
    expect(() =>
      getStagingSupabaseTarget("RUN_LIVE_DB_TESTS", {
        RUN_LIVE_DB_TESTS: "true",
        SUPABASE_URL: "https://flumamltbxguvimcairr.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY: "production-placeholder",
      }),
    ).toThrow(/dedicated staging variable/i);
  });

  it("rejects a URL whose host does not exactly match the project ref", () => {
    const env = testEnvironment();
    env["SUPABASE_TEST_URL"] = "https://production.supabase.co";
    expect(() => getStagingSupabaseTarget("RUN_LIVE_DB_TESTS", env)).toThrow(/host must match/i);
  });

  it("rejects a legacy credential whose embedded ref or role differs", () => {
    const env = testEnvironment();
    env["SUPABASE_TEST_SERVICE_ROLE_KEY"] = keyWithClaims({
      ref: "flumamltbxguvimcairr",
      role: "service_role",
    });
    expect(() => getStagingSupabaseTarget("RUN_LIVE_DB_TESTS", env)).toThrow(
      /does not identify the configured staging project/i,
    );
  });

  it("installs the staging target for server helpers and restores the previous environment", () => {
    const env = testEnvironment();
    const target = getStagingSupabaseTarget("RUN_LIVE_DB_TESTS", env)!;
    const runtimeEnv: Record<string, string | undefined> = {
      SUPABASE_URL: "https://production.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "production-placeholder",
    };
    const restore = useStagingSupabaseTarget(target, runtimeEnv);

    expect(runtimeEnv["SUPABASE_URL"]).toBe(target.url);
    expect(runtimeEnv["SUPABASE_SERVICE_ROLE_KEY"]).toBe(target.serviceRoleKey);
    expect(runtimeEnv["ABUSE_KEY_SALT"]).toBe(target.serviceRoleKey);

    restore();
    expect(runtimeEnv["SUPABASE_URL"]).toBe("https://production.supabase.co");
    expect(runtimeEnv["SUPABASE_SERVICE_ROLE_KEY"]).toBe("production-placeholder");
    expect(runtimeEnv["ABUSE_KEY_SALT"]).toBeUndefined();
  });
});
