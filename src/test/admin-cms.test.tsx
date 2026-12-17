/* eslint-disable @typescript-eslint/no-explicit-any */
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const createMock = () => {
  type Result = { data?: unknown; error?: unknown; count?: number | null };
  const state = {
    responses: {} as Record<string, Result>,
    operations: [] as Array<{ table: string; action: string; payload?: unknown; args?: unknown[] }>,
    remove: vi.fn(async () => ({ data: [{ name: "asset" }], error: null })),
    upload: vi.fn(async (): Promise<{ data: { path: string } | null; error: Error | null }> => ({
      data: { path: "uploads/admin/file.webp" },
      error: null,
    })),
    rpc: vi.fn(async () => ({ data: null, error: null })),
  };
  const supabase = {
    from: vi.fn((table: string) => {
      let action = "select";
      let payload: unknown;
      const query: Record<string, any> = {};
      for (const method of [
        "select",
        "eq",
        "neq",
        "in",
        "or",
        "like",
        "ilike",
        "limit",
        "order",
        "range",
      ]) {
        query[method] = (...args: unknown[]) => {
          state.operations.push({ table, action, args });
          return query;
        };
      }
      for (const method of ["insert", "update", "upsert"]) {
        query[method] = (value: unknown) => {
          action = method;
          payload = value;
          state.operations.push({ table, action, payload });
          return query;
        };
      }
      query["delete"] = () => {
        action = "delete";
        state.operations.push({ table, action });
        return query;
      };
      const result = () =>
        state.responses[`${table}:${action}`] ??
        state.responses[table] ?? { data: [], error: null, count: 0 };
      query["then"] = (resolve: (value: Result) => unknown, reject: (reason: unknown) => unknown) =>
        Promise.resolve(result()).then(resolve, reject);
      query["single"] = () =>
        Promise.resolve(
          state.responses[`${table}:single`] ?? { data: { id: "new-id" }, error: null },
        );
      query["maybeSingle"] = () => Promise.resolve(result());
      return query;
    }),
    rpc: state.rpc,
    auth: {
      getUser: vi.fn(
        async (): Promise<{
          data: { user: { id: string; email: string } | null };
          error: null;
        }> => ({ data: { user: null }, error: null }),
      ),
    },
    storage: {
      from: vi.fn(() => ({
        remove: state.remove,
        upload: state.upload,
        createSignedUrls: vi.fn(async (paths: string[]) => ({
          data: paths.map((path) => ({ path, signedUrl: `https://assets.test/${path}` })),
          error: null,
        })),
      })),
    },
  };
  return { state, supabase };
};

const mock = createMock();

vi.mock("@/integrations/supabase/client", () => ({ supabase: mock.supabase }));

const {
  deleteMedia,
  emptyCategory,
  emptyProduct,
  emptyCollection,
  pageRange,
  getProduct,
  addEnquiryNote,
  saveCollection,
  saveLookbook,
  searchEnquiries,
  setCollectionStatus,
  setLookbookStatus,
  uploadImage,
  validateImage,
  publishContent,
  ProductSaveRecoveryError,
  reorderLookbook,
  saveContentDraft,
  saveProduct,
  sanitizeEnquirySearch,
  setProductStatus,
  validateCategory,
  validateCollection,
  validatePrice,
  validateProduct,
} = await import("@/lib/admin/cms");
const { ProductForm } = await import("@/components/admin/ProductForm");
const { can } = await import("@/lib/admin/permissions");
const { updateEnquiryStatus } = await import("@/lib/admin/data");

beforeEach(() => {
  mock.state.responses = {};
  mock.state.operations.length = 0;
  mock.state.remove.mockClear();
  mock.state.upload
    .mockReset()
    .mockResolvedValue({ data: { path: "uploads/admin/file.webp" }, error: null });
  mock.state.rpc.mockClear();
  mock.supabase.auth.getUser.mockReset().mockResolvedValue({ data: { user: null }, error: null });
});

const validProduct = () => ({
  ...emptyProduct,
  name: "925 Silver Ring",
  slug: "925-silver-ring",
  category_id: "category-id",
  price: "1250.50",
  metal: "925 Sterling Silver",
});

describe("admin CMS validation and operations", () => {
  it("routes an upload-failed publish to the saved draft and loads it for recovery", async () => {
    mock.state.responses["products:single"] = { data: { id: "saved-draft-42" }, error: null };
    mock.state.responses["products:select"] = {
      data: {
        id: "saved-draft-42",
        name: "925 Silver Ring",
        slug: "925-silver-ring",
        description: null,
        category_id: null,
        collection_id: null,
        price: 1250.5,
        price_on_request: false,
        metal: "925 Sterling Silver",
        stone: null,
        weight: null,
        dimensions: null,
        certification: null,
        care: null,
        shipping: null,
        is_featured: false,
        is_new: false,
        is_bestseller: false,
        status: "draft",
        availability: "in-stock",
        product_images: [
          {
            id: "saved-image-1",
            image_url:
              "https://assets.test/storage/v1/object/public/products/uploads/admin/first.webp",
            storage_path: "uploads/admin/first.webp",
            alt_text: "Ring",
            sort_order: 0,
            is_primary: true,
          },
        ],
      },
      error: null,
    };
    mock.state.upload
      .mockResolvedValueOnce({ data: { path: "uploads/admin/first.webp" }, error: null })
      .mockResolvedValueOnce({ data: null, error: new Error("storage unavailable") });
    const rootRoute = createRootRoute({ component: () => <Outlet /> });
    const adminRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: "/admin",
      beforeLoad: () => ({
        admin: {
          status: "ok" as const,
          userId: "qa-staff",
          email: "qa@example.com",
          name: "QA Staff",
          role: "admin" as const,
        },
      }),
      component: () => <Outlet />,
    });
    const newProductRoute = createRoute({
      getParentRoute: () => adminRoute,
      path: "/products/new",
      component: () => (
        <ProductForm
          id={null}
          initial={{ ...validProduct(), status: "published" }}
          initialImages={[
            {
              key: "new-image-1",
              file: new File(["one"], "first.webp", { type: "image/webp" }),
              preview: "blob:qa-first",
              alt: "Ring",
            },
            {
              key: "new-image-2",
              file: new File(["two"], "second.webp", { type: "image/webp" }),
              preview: "blob:qa-second",
              alt: "Ring",
            },
          ]}
        />
      ),
    });
    const RecoveryEditProductRoute = () => {
      const { id } = editProductRoute.useParams();
      const { data, isLoading } = useQuery({
        queryKey: ["admin", "product-edit", id],
        queryFn: () => getProduct(id),
        retry: false,
      });
      if (isLoading) return <p>Loading saved draft…</p>;
      return data ? (
        <ProductForm id={data.id} initial={data.values} initialImages={data.images} />
      ) : (
        <p>Saved draft unavailable</p>
      );
    };
    const editProductRoute = createRoute({
      getParentRoute: () => adminRoute,
      path: "/products/$id/edit",
      component: RecoveryEditProductRoute,
    });
    const router = createRouter({
      routeTree: rootRoute.addChildren([
        adminRoute.addChildren([newProductRoute, editProductRoute]),
      ]),
      history: createMemoryHistory({ initialEntries: ["/admin/products/new"] }),
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const priorScrollTo = Object.getOwnPropertyDescriptor(globalThis, "scrollTo");
    Object.defineProperty(globalThis, "scrollTo", { configurable: true, value: () => {} });

    try {
      render(
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>,
      );

      fireEvent.click(
        (await screen.findAllByRole("button", { name: "Save & keep published" }))[0]!,
      );

      await waitFor(() => {
        expect(router.state.location.pathname).toBe("/admin/products/saved-draft-42/edit");
        expect(screen.getByDisplayValue("925 Silver Ring")).toBeTruthy();
        expect(screen.getByText("Status: draft")).toBeTruthy();
        expect(screen.getByAltText("Ring")).toBeTruthy();
      });
      expect(mock.state.upload).toHaveBeenCalledTimes(2);
      expect(
        mock.state.operations.find((op) => op.table === "products" && op.action === "insert")
          ?.payload,
      ).toMatchObject({ status: "draft" });
      expect(
        mock.state.operations.some(
          (op) =>
            op.table === "products" &&
            op.action === "update" &&
            (op.payload as { status?: string } | undefined)?.status === "published",
        ),
      ).toBe(false);
    } finally {
      cleanup();
      queryClient.clear();
      if (priorScrollTo) Object.defineProperty(globalThis, "scrollTo", priorScrollTo);
      else delete (globalThis as { scrollTo?: unknown }).scrollTo;
    }
  });

  it("accepts positive INR values up to the schema precision and rejects malformed amounts", () => {
    expect(validatePrice("1250.50")).toBeNull();
    expect(validatePrice("9999999999.99")).toBeNull();
    for (const price of ["", "0", "-1", "1.001", "1e4", "10000000000", "12..2"]) {
      expect(validatePrice(price)).not.toBeNull();
    }
  });

  it("rejects invalid products before any database write", async () => {
    const product = { ...validProduct(), price: "-100" };
    expect(validateProduct(product)["price"]).toBeTruthy();
    await expect(saveProduct(null, product, [], [])).rejects.toThrow("Product details are invalid");
    expect(mock.state.operations.some((operation) => operation.action === "insert")).toBe(false);
  });

  it("creates, edits, publishes and unpublishes through the signed-in Supabase client", async () => {
    mock.state.responses["products:single"] = { data: { id: "created-product" }, error: null };
    await expect(saveProduct(null, validProduct(), [], [])).resolves.toBe("created-product");
    expect(
      mock.state.operations.find(
        (operation) => operation.table === "products" && operation.action === "insert",
      )?.payload,
    ).toMatchObject({ availability: "in-stock", metal: "925 Sterling Silver", price: 1250.5 });

    await saveProduct(
      "existing-product",
      { ...validProduct(), availability: "made-to-order" },
      [],
      [],
    );
    expect(
      mock.state.operations.find(
        (operation) => operation.table === "products" && operation.action === "update",
      )?.payload,
    ).toMatchObject({ availability: "made-to-order" });

    await setProductStatus("existing-product", "published");
    await setProductStatus("existing-product", "draft");
    expect(
      mock.state.operations
        .filter((operation) => operation.table === "products" && operation.action === "update")
        .map((operation) => operation.payload),
    ).toContainEqual({ status: "published" });
  });

  it("keeps new products as drafts until images sync and exposes recovery after an upload failure", async () => {
    mock.state.responses["products:single"] = { data: { id: "created-product" }, error: null };
    mock.state.upload
      .mockResolvedValueOnce({ data: { path: "uploads/admin/first.webp" }, error: null })
      .mockResolvedValueOnce({ data: null, error: new Error("storage unavailable") });
    const images = ["first.webp", "second.webp"].map((name, index) => ({
      key: `new-image-${index}`,
      file: new File(["x"], name, { type: "image/webp" }),
      preview: `blob:qa-${index}`,
      alt: "Ring",
    }));

    const error = await saveProduct(
      null,
      { ...validProduct(), status: "published" },
      images,
      [],
    ).catch((reason) => reason);

    expect(error).toBeInstanceOf(ProductSaveRecoveryError);
    const recovery = error as Error & { productId: string };
    expect(recovery.productId).toBe("created-product");
    expect(recovery.message).toContain("saved as a draft");
    expect(
      mock.state.operations.find((op) => op.table === "products" && op.action === "insert")
        ?.payload,
    ).toMatchObject({ status: "draft" });
    expect(mock.state.upload).toHaveBeenCalledTimes(2);
    expect(
      mock.state.operations.some((op) => op.table === "product_images" && op.action === "insert"),
    ).toBe(true);
    expect(
      mock.state.operations.some(
        (op) =>
          op.table === "products" &&
          op.action === "update" &&
          (op.payload as { status?: string } | undefined)?.status === "published",
      ),
    ).toBe(false);
  });

  it("publishes a new product only after its image sync succeeds", async () => {
    const image = {
      key: "new-image",
      file: new File(["x"], "ring.webp", { type: "image/webp" }),
      preview: "blob:qa",
      alt: "Ring",
    };

    await saveProduct(null, { ...validProduct(), status: "published" }, [image], []);

    expect(
      mock.state.operations.find((op) => op.table === "products" && op.action === "insert")
        ?.payload,
    ).toMatchObject({ status: "draft" });
    expect(
      mock.state.operations.some(
        (op) =>
          op.table === "products" &&
          op.action === "update" &&
          (op.payload as { status?: string } | undefined)?.status === "published",
      ),
    ).toBe(true);
    expect(mock.state.upload).toHaveBeenCalledOnce();
    expect(
      mock.state.operations.some((op) => op.table === "product_images" && op.action === "insert"),
    ).toBe(true);
    expect(
      mock.state.operations.find(
        (op) =>
          op.table === "products" &&
          op.action === "update" &&
          (op.payload as { status?: string } | undefined)?.status === "published",
      ),
    ).toBeDefined();
  });

  it("keeps ordinary edits on their existing error path when image sync fails", async () => {
    mock.state.upload.mockResolvedValue({ data: null, error: new Error("storage unavailable") });
    const image = {
      key: "new-image",
      file: new File(["x"], "ring.webp", { type: "image/webp" }),
      preview: "blob:qa",
      alt: "Ring",
    };

    const error = await saveProduct(
      "existing-product",
      { ...validProduct(), status: "published" },
      [image],
      [],
    ).catch((reason) => reason);

    expect(error).not.toBeInstanceOf(ProductSaveRecoveryError);
    expect((error as Error).message).toContain("Couldn't upload");

    expect(
      mock.state.operations.some((op) => op.action === "insert" && op.table === "products"),
    ).toBe(false);
    expect(
      mock.state.operations.find((op) => op.action === "update" && op.table === "products")
        ?.payload,
    ).toMatchObject({ status: "published" });
  });

  it("keeps a new product as a draft when the final publish update fails", async () => {
    mock.state.responses["products:update"] = {
      data: null,
      error: new Error("permission denied"),
    };

    const error = await saveProduct(null, { ...validProduct(), status: "published" }, [], []).catch(
      (reason) => reason,
    );

    expect(error).toBeInstanceOf(ProductSaveRecoveryError);
    expect((error as Error & { productId: string }).productId).toBe("new-id");
    expect((error as Error).message).toContain("publishing failed");
    expect(
      mock.state.operations.find((op) => op.table === "products" && op.action === "insert")
        ?.payload,
    ).toMatchObject({ status: "draft" });
  });

  it("rejects invalid category and collection slugs and sort orders", () => {
    expect(
      validateCategory({ ...emptyCategory, name: "Rings", slug: "Rings!" })["slug"],
    ).toBeTruthy();
    expect(
      validateCollection({
        ...emptyCollection,
        name: "Celestial",
        slug: "bad slug",
        sort_order: "1.5",
      })["slug"],
    ).toBeTruthy();
    expect(
      validateCollection({
        ...emptyCollection,
        name: "Celestial",
        slug: "celestial",
        sort_order: "1.5",
      })["sort_order"],
    ).toBeTruthy();
    expect(
      validateCategory({
        ...emptyCategory,
        name: "Rings",
        slug: "rings",
        sort_order: "2147483648",
      })["sort_order"],
    ).toBeTruthy();
  });

  it("creates and edits collections and changes publication status through RLS-scoped calls", async () => {
    mock.state.responses["collections:single"] = { data: { id: "collection-id" }, error: null };
    const collection = { ...emptyCollection, name: "Celestial", slug: "celestial" };
    await expect(saveCollection(null, collection, [], [])).resolves.toBe("collection-id");
    await saveCollection("collection-id", { ...collection, description: "Updated copy" }, [], []);
    await setCollectionStatus("collection-id", "published");
    expect(
      mock.state.operations.some(
        (operation) => operation.table === "collections" && operation.action === "insert",
      ),
    ).toBe(true);
    expect(
      mock.state.operations.some(
        (operation) => operation.table === "collections" && operation.action === "update",
      ),
    ).toBe(true);
  });

  it("uses bounded stable enquiry pages and sanitizes filter syntax", () => {
    expect(pageRange(3, 25)).toEqual({ from: 50, to: 74, pageSize: 25 });
    expect(pageRange(-3, 500)).toEqual({ from: 0, to: 99, pageSize: 100 });
    expect(sanitizeEnquirySearch("  ring,(gold)%  ")).toBe("ring gold");
  });

  it("searches enquiries with server-side pagination and supports staff-only notes/status updates", async () => {
    mock.state.responses["enquiries"] = {
      data: [{ id: "enquiry-1", name: "Priya" }],
      count: 31,
      error: null,
    };
    const result = await searchEnquiries("new", "Priya", 2, 25);
    expect(result).toEqual({ rows: [{ id: "enquiry-1", name: "Priya" }], total: 31 });
    expect(mock.state.operations).toContainEqual({
      table: "enquiries",
      action: "select",
      args: [
        "id, name, email, phone, message, source, status, created_at, updated_at, products(name, slug)",
        { count: "exact" },
      ],
    });
    expect(mock.state.operations).toContainEqual({
      table: "enquiries",
      action: "select",
      args: [25, 49],
    });

    mock.supabase.auth.getUser.mockResolvedValue({
      data: { user: { id: "staff-id" } },
      error: null,
    } as never);
    await addEnquiryNote("enquiry-1", "  Call tomorrow  ", "staff@example.test");
    expect(
      mock.state.operations.find(
        (operation) => operation.table === "enquiry_notes" && operation.action === "insert",
      )?.payload,
    ).toMatchObject({
      body: "Call tomorrow",
      author_id: "staff-id",
      author_email: "staff@example.test",
    });
    await updateEnquiryStatus("enquiry-1", "contacted");
    expect(
      mock.state.operations.find(
        (operation) => operation.table === "enquiries" && operation.action === "update",
      )?.payload,
    ).toEqual({ status: "contacted" });
  });

  it("prevents deletion when homepage content still references private media", async () => {
    mock.state.responses["homepage_sections"] = {
      data: [
        {
          section_key: "hero",
          content: {
            image: "https://assets.test/storage/v1/object/public/homepage/uploads/admin/hero.webp",
          },
        },
      ],
      error: null,
    };
    await expect(
      deleteMedia({ bucket: "homepage", path: "uploads/admin/hero.webp" }),
    ).rejects.toThrow("Homepage: hero");
    expect(mock.state.remove).not.toHaveBeenCalled();
  });

  it("fails closed when references cannot be checked", async () => {
    mock.state.responses["homepage_drafts"] = { data: null, error: new Error("permission denied") };
    await expect(deleteMedia({ bucket: "homepage", path: "unused.webp" })).rejects.toThrow(
      "It was not deleted",
    );
    expect(mock.state.remove).not.toHaveBeenCalled();
  });

  it("rejects invalid media and reports a failed storage upload", async () => {
    const wrongType = new File(["x"], "wrong.gif", { type: "image/gif" });
    expect(await validateImage(wrongType)).toMatchObject({ ok: false });
    const oversized = new File([new Uint8Array(10 * 1024 * 1024 + 1)], "large.webp", {
      type: "image/webp",
    });
    expect(await validateImage(oversized)).toMatchObject({
      ok: false,
      message: expect.stringContaining("10 MB"),
    });

    mock.state.upload.mockResolvedValue({ data: null, error: new Error("storage unavailable") });
    await expect(
      uploadImage(
        "products",
        "uploads/admin",
        new File(["x"], "ring.webp", { type: "image/webp" }),
      ),
    ).rejects.toThrow("Couldn't upload");
  });

  it("persists homepage drafts separately and reports failed draft cleanup after publication", async () => {
    await saveContentDraft("hero", { heading: "Draft heading" }, true);
    expect(mock.state.operations).toContainEqual({
      table: "homepage_drafts",
      action: "upsert",
      payload: { section_key: "hero", content: { heading: "Draft heading" }, is_active: true },
    });
    mock.state.responses["homepage_drafts:delete"] = { data: null, error: new Error("network") };
    await expect(publishContent("hero", { heading: "Approved copy" }, true)).resolves.toEqual({
      draftRemoved: false,
    });
    expect(
      mock.state.operations.some(
        (operation) => operation.table === "homepage_sections" && operation.action === "update",
      ),
    ).toBe(true);
  });

  it("saves lookbook order atomically through the staff-scoped database function", async () => {
    await reorderLookbook(["one", "two"]);
    expect(mock.state.rpc).toHaveBeenCalledWith("reorder_lookbook_items", { _ids: ["one", "two"] });
    await saveLookbook(
      null,
      {
        title: "Editorial",
        description: "",
        image_url: "https://assets.test/storage/v1/object/public/lookbook/file.jpg",
        is_featured: false,
        status: "draft",
      },
      0,
    );
    await setLookbookStatus("lookbook-id", "published");
    expect(
      mock.state.operations.some(
        (operation) => operation.table === "lookbook_items" && operation.action === "insert",
      ),
    ).toBe(true);
  });

  it("keeps category writes administrator-only in the UI permission mirror", () => {
    expect(can("admin", "categories", "update")).toBe(true);
    expect(can("editor", "categories", "read")).toBe(true);
    expect(can("editor", "categories", "update")).toBe(false);
    expect(can(null, "categories", "read")).toBe(false);
  });
});
