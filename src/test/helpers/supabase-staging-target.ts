const BLOCKED_PROJECT_REFS = new Set([
  "flumamltbxguvimcairr", // current production project
  "gwtuegmszbuvkzlcfpvy", // legacy project configured in supabase/config.toml
]);

const TEST_VARIABLES = [
  "SUPABASE_TEST_PROJECT_REF",
  "SUPABASE_TEST_URL",
  "SUPABASE_TEST_PUBLISHABLE_KEY",
  "SUPABASE_TEST_SERVICE_ROLE_KEY",
] as const;

type TestEnvironment = Record<string, string | undefined>;

export type StagingSupabaseTarget = {
  projectRef: string;
  url: string;
  publishableKey: string;
  serviceRoleKey: string;
  abuseKeySalt: string;
};

function error(message: string): never {
  // Do not include variable values or credential fragments in errors.
  throw new Error(`Unsafe live Supabase test configuration: ${message}`);
}

function readJwtClaims(value: string): { ref?: unknown; role?: unknown } | null {
  const parts = value.split(".");
  if (parts.length !== 3) return null;

  try {
    const parsed: unknown = JSON.parse(Buffer.from(parts[1]!, "base64url").toString("utf8"));
    if (typeof parsed !== "object" || parsed === null) return null;
    const claims = parsed as Record<string, unknown>;
    return { ref: claims["ref"], role: claims["role"] };
  } catch {
    return null;
  }
}

function verifyCredentialProject(
  variableName: string,
  value: string,
  projectRef: string,
  expectedRole: "anon" | "service_role",
): void {
  if (!value.trim()) error(`${variableName} is required.`);

  // Legacy Supabase JWT keys carry the project ref and role. Check those claims
  // when present. New opaque keys are still bound to the staging URL below and
  // must be copied from that staging project's API settings by the operator.
  if (!value.includes(".")) return;
  const claims = readJwtClaims(value);
  if (!claims || claims.ref !== projectRef || claims.role !== expectedRole) {
    error(`${variableName} does not identify the configured staging project and role.`);
  }
}

/**
 * Return a verified, explicitly configured staging target when the named live
 * test flag is exactly true. Invalid opt-in always throws before any client or
 * network request can be created. With no opt-in, callers should skip live IO.
 */
export function getStagingSupabaseTarget(
  optInFlag: string,
  env: TestEnvironment = process.env,
): StagingSupabaseTarget | null {
  const optIn = env[optInFlag];
  if (!optIn || optIn === "false") return null;
  if (optIn !== "true") error(`${optInFlag} must be exactly true to enable live tests.`);

  const missing = TEST_VARIABLES.filter((name) => !env[name]?.trim());
  if (missing.length) {
    error(`set the dedicated staging variable(s): ${missing.join(", ")}.`);
  }

  const projectRef = env["SUPABASE_TEST_PROJECT_REF"]!;
  if (!/^[a-z0-9]{20}$/.test(projectRef)) {
    error("SUPABASE_TEST_PROJECT_REF must be a 20-character Supabase project ref.");
  }
  if (BLOCKED_PROJECT_REFS.has(projectRef)) {
    error(
      "the configured project ref is a production or legacy project and cannot run live tests.",
    );
  }

  const url = env["SUPABASE_TEST_URL"]!;
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    error("SUPABASE_TEST_URL must be a valid HTTPS Supabase project URL.");
  }
  if (
    parsedUrl.protocol !== "https:" ||
    parsedUrl.hostname !== `${projectRef}.supabase.co` ||
    parsedUrl.pathname !== "/" ||
    parsedUrl.search !== "" ||
    parsedUrl.hash !== "" ||
    parsedUrl.username !== "" ||
    parsedUrl.password !== ""
  ) {
    error("SUPABASE_TEST_URL host must match SUPABASE_TEST_PROJECT_REF exactly.");
  }

  const publishableKey = env["SUPABASE_TEST_PUBLISHABLE_KEY"]!;
  const serviceRoleKey = env["SUPABASE_TEST_SERVICE_ROLE_KEY"]!;
  verifyCredentialProject("SUPABASE_TEST_PUBLISHABLE_KEY", publishableKey, projectRef, "anon");
  verifyCredentialProject(
    "SUPABASE_TEST_SERVICE_ROLE_KEY",
    serviceRoleKey,
    projectRef,
    "service_role",
  );

  return {
    projectRef,
    url: parsedUrl.origin,
    publishableKey,
    serviceRoleKey,
    abuseKeySalt: env["SUPABASE_TEST_ABUSE_KEY_SALT"]?.trim() || serviceRoleKey,
  };
}

/**
 * Temporarily point server helpers at the verified staging target in this test
 * worker. Restore prior process values after the live suite completes.
 */
export function useStagingSupabaseTarget(
  target: StagingSupabaseTarget,
  env: TestEnvironment = process.env,
): () => void {
  const values: Record<string, string> = {
    SUPABASE_URL: target.url,
    SUPABASE_PUBLISHABLE_KEY: target.publishableKey,
    SUPABASE_SERVICE_ROLE_KEY: target.serviceRoleKey,
    ABUSE_KEY_SALT: target.abuseKeySalt,
  };
  const previous = new Map<string, string | undefined>();
  for (const [name, value] of Object.entries(values)) {
    previous.set(name, env[name]);
    env[name] = value;
  }
  return () => {
    for (const [name, value] of previous) {
      if (value === undefined) delete env[name];
      else env[name] = value;
    }
  };
}
