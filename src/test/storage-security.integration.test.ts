/**
 * Live Storage RLS test; never runs unless STORAGE_SECURITY_LIVE=true.
 * Against production, require SUPABASE_PROJECT_REF=flumamltbxguvimcairr explicitly.
 * It creates only temporary confirmed QA accounts and __security_qa__ objects,
 * then removes them. Run with: STORAGE_SECURITY_LIVE=true SUPABASE_PROJECT_REF=flumamltbxguvimcairr
 * node --env-file=.env ./node_modules/vitest/vitest.mjs run src/test/storage-security.integration.test.ts
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { publicDb, resolveUrl, signUrls } from "@/lib/catalog.server";
import type { Database } from "@/integrations/supabase/types";

const BUCKETS = ["products", "collections", "lookbook", "brand", "homepage"] as const;
const EXPECTED_PROJECT_REF = "flumamltbxguvimcairr";
const runLive = process.env["STORAGE_SECURITY_LIVE"] === "true";
const liveDescribe = runLive ? describe : describe.skip;
type Client = SupabaseClient<Database>;
type QaUser = { id: string; client: Client };

liveDescribe("private storage authorization (live Supabase integration)", () => {
  const runId = randomUUID();
  const prefix = `__security_qa__/${runId}`;
  let admin: Client | undefined;
  let anon: Client | undefined;
  let customer: QaUser | undefined;
  let editor: QaUser | undefined;
  let siteAdmin: QaUser | undefined;
  const objectPaths = new Map<string, string[]>();
  const createdUserIds: string[] = [];

  const addPath = (bucket: string, path: string) => {
    const paths = objectPaths.get(bucket) ?? [];
    paths.push(path);
    objectPaths.set(bucket, paths);
  };

  async function createQaUser(role?: "editor" | "admin"): Promise<QaUser> {
    if (!admin) throw new Error("QA service client is not initialized");
    const email = `storage-qa-${runId}-${role ?? "customer"}@example.com`;
    const password = `StorageQA-${randomUUID()}-Aa1!`;
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: "Temporary Storage Security QA" },
    });
    if (error || !data.user) {
      throw new Error(
        `Could not create temporary QA Auth user (${error?.status ?? "?"}/${error?.code ?? "?"})`,
      );
    }
    createdUserIds.push(data.user.id);
    const user = {
      id: data.user.id,
      client: createClient<Database>(
        process.env["SUPABASE_URL"]!,
        process.env["VITE_SUPABASE_PUBLISHABLE_KEY"]!,
        {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
            storageKey: `storage-qa-${runId}-${role ?? "customer"}`,
          },
        },
      ),
    };
    const { error: loginError } = await user.client.auth.signInWithPassword({ email, password });
    if (loginError) throw new Error("Could not sign in temporary QA Auth user");
    if (role) {
      const { error: roleError } = await admin
        .from("user_roles")
        .insert({ user_id: user.id, role });
      if (roleError) throw new Error(`Could not grant temporary ${role} QA role`);
    }
    return user;
  }

  beforeAll(async () => {
    const url = process.env["SUPABASE_URL"];
    const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
    const publishableKey = process.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
    const configuredRef = process.env["SUPABASE_PROJECT_REF"];
    if (!url || !serviceKey || !publishableKey || configuredRef !== EXPECTED_PROJECT_REF) {
      throw new Error(
        "Set the Supabase credentials and explicitly confirm the expected project ref",
      );
    }
    const actualRef = new URL(url).hostname.split(".")[0];
    if (actualRef !== EXPECTED_PROJECT_REF)
      throw new Error("Supabase URL does not match the expected project");

    admin = createClient<Database>(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    anon = createClient<Database>(url, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: buckets, error: bucketError } = await admin.storage.listBuckets();
    if (bucketError) throw new Error("Could not inspect Storage bucket configuration");
    for (const bucketId of BUCKETS) {
      const bucket = buckets?.find((candidate) => candidate.id === bucketId);
      if (!bucket || bucket.public !== false)
        throw new Error(`Bucket ${bucketId} is missing or public`);
    }

    customer = await createQaUser();
    editor = await createQaUser("editor");
    siteAdmin = await createQaUser("admin");
    for (const bucket of BUCKETS) {
      for (const filename of ["seed.txt", "signed.txt"]) {
        const path = `${prefix}/${bucket}/${filename}`;
        addPath(bucket, path);
        const { error } = await admin.storage.from(bucket).upload(path, "private-storage-qa", {
          contentType: "text/plain",
          upsert: false,
        });
        if (error) throw new Error(`Could not create QA object in ${bucket}`);
      }
    }
  }, 60000);

  afterAll(async () => {
    if (!admin) return;
    const failures: string[] = [];
    for (const [bucket, paths] of objectPaths) {
      const { error } = await admin.storage.from(bucket).remove(paths);
      if (error) failures.push(`objects:${bucket}`);
    }
    for (const user of [customer, editor, siteAdmin]) {
      await user?.client.auth.signOut().catch(() => undefined);
    }
    for (const userId of createdUserIds) {
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) failures.push("auth-user");
    }
    if (failures.length) throw new Error(`QA cleanup failed for ${failures.join(", ")}`);
  }, 60000);

  it("keeps all five required buckets private", async () => {
    const { data, error } = await admin!.storage.listBuckets();
    expect(error).toBeNull();
    for (const id of BUCKETS) {
      expect(data?.find((bucket) => bucket.id === id)?.public).toBe(false);
    }
  }, 90000);

  it("denies anonymous and authenticated non-staff downloads", async () => {
    for (const bucket of BUCKETS) {
      const path = `${prefix}/${bucket}/seed.txt`;
      const anonymous = await anon!.storage.from(bucket).download(path);
      const nonStaff = await customer!.client.storage.from(bucket).download(path);
      expect(anonymous.data, `anonymous download from ${bucket}`).toBeNull();
      expect(anonymous.error, `anonymous error from ${bucket}`).not.toBeNull();
      expect(nonStaff.data, `customer download from ${bucket}`).toBeNull();
      expect(nonStaff.error, `customer error from ${bucket}`).not.toBeNull();
    }
    const { data: roles, error } = await admin!
      .from("user_roles")
      .select("role")
      .eq("user_id", customer!.id);
    expect(error).toBeNull();
    expect(roles).toEqual([]);
  }, 90000);

  it("allows editor and admin reads through the staff policy", async () => {
    for (const bucket of BUCKETS) {
      const path = `${prefix}/${bucket}/seed.txt`;
      const editorRead = await editor!.client.storage.from(bucket).download(path);
      const adminRead = await siteAdmin!.client.storage.from(bucket).download(path);
      expect(editorRead.error, `editor read from ${bucket}`).toBeNull();
      expect(editorRead.data, `editor body from ${bucket}`).toBeTruthy();
      expect(adminRead.error, `admin read from ${bucket}`).toBeNull();
      expect(adminRead.data, `admin body from ${bucket}`).toBeTruthy();
    }
  }, 90000);

  it("allows staff uploads in each private bucket", async () => {
    for (const bucket of BUCKETS) {
      for (const [role, user] of [
        ["editor", editor!],
        ["admin", siteAdmin!],
      ] as const) {
        const path = `${prefix}/${bucket}/${role}-upload.txt`;
        addPath(bucket, path);
        const { error } = await user.client.storage.from(bucket).upload(path, `${role}-upload`, {
          contentType: "text/plain",
          upsert: false,
        });
        expect(error, `${role} upload to ${bucket}`).toBeNull();
      }
    }
  }, 90000);

  it("denies editor deletion and allows admin deletion", async () => {
    for (const bucket of BUCKETS) {
      const seedPath = `${prefix}/${bucket}/seed.txt`;
      await editor!.client.storage.from(bucket).remove([seedPath]);
      const retained = await admin!.storage.from(bucket).download(seedPath);
      expect(retained.error, `editor must not delete ${bucket}`).toBeNull();

      const { error: deleteError } = await siteAdmin!.client.storage
        .from(bucket)
        .remove([seedPath]);
      expect(deleteError, `admin delete from ${bucket}`).toBeNull();
      const removed = await admin!.storage.from(bucket).download(seedPath);
      expect(removed.data, `admin deletion of ${bucket}`).toBeNull();
      expect(removed.error, `admin deletion verification for ${bucket}`).not.toBeNull();
    }
  }, 90000);

  it("serves public website media through server-signed URLs while direct URLs stay private", async () => {
    const sourceUrls = BUCKETS.map(
      (bucket) =>
        `${process.env["SUPABASE_URL"]}/storage/v1/object/public/${bucket}/${prefix}/${bucket}/signed.txt`,
    );
    const signed = await signUrls(publicDb(), sourceUrls);
    for (let index = 0; index < BUCKETS.length; index += 1) {
      const bucket = BUCKETS[index]!;
      const mappedUrl = resolveUrl(signed, sourceUrls[index]);
      expect(mappedUrl, `server-signed URL for ${bucket}`).toBeTruthy();
      const signedResponse = await fetch(mappedUrl!);
      expect(signedResponse.ok, `signed GET for ${bucket}`).toBe(true);
      expect(await signedResponse.text()).toBe("private-storage-qa");

      const directResponse = await fetch(sourceUrls[index]!);
      expect(directResponse.ok, `anonymous direct URL for ${bucket}`).toBe(false);
    }
  }, 90000);
});
