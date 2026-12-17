/* eslint-disable @typescript-eslint/no-explicit-any */
// CMS data access + mutations. Browser client acting as the signed-in staff member: RLS is the real gate.
import { supabase } from "@/integrations/supabase/client";

/* ---------------- errors ---------------- */
export function friendly(message: string, error: unknown): never {
  console.error("[cms]", error);
  throw new Error(message);
}
function ok<T>(res: { data: T; error: unknown }, message: string): T {
  if (res.error) friendly(message, res.error);
  return res.data;
}

/* ---------------- storage ---------------- */
export const BUCKETS = ["products", "collections", "lookbook", "homepage", "brand"] as const;
export type Bucket = (typeof BUCKETS)[number];
const BASE = import.meta.env["VITE_SUPABASE_URL"] as string;
const REF_RE = /\/storage\/v1\/object\/(?:public|sign)\/([^/]+)\/([^?]+)/;

/** Stored image references use the object URL form so the public site can sign them. */
export const objectUrl = (bucket: string, path: string) =>
  `${BASE}/storage/v1/object/public/${bucket}/${path}`;
export function parseRef(url: string | null | undefined) {
  const m = url ? REF_RE.exec(url) : null;
  return m ? { bucket: m[1]!, path: decodeURIComponent(m[2]!) } : null;
}

/** Signed preview URLs for stored references (private buckets). */
export async function signRefs(urls: (string | null | undefined)[]) {
  const by = new Map<string, Set<string>>();
  for (const u of urls) {
    const r = parseRef(u);
    if (r) by.set(r.bucket, (by.get(r.bucket) ?? new Set()).add(r.path));
  }
  const out = new Map<string, string>();
  await Promise.all(
    [...by].map(async ([bucket, paths]) => {
      const { data } = await supabase.storage.from(bucket).createSignedUrls([...paths], 3600);
      for (const d of data ?? [])
        if (d.path && d.signedUrl) out.set(objectUrl(bucket, d.path), d.signedUrl);
    }),
  );
  return (u: string | null | undefined) => {
    const r = parseRef(u);
    return r ? out.get(objectUrl(r.bucket, r.path)) : undefined;
  };
}

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_IMAGE_MB = 10;
export type ImageCheck =
  | { ok: true; width: number; height: number; tip?: string | undefined }
  | { ok: false; message: string };

export async function validateImage(file: File): Promise<ImageCheck> {
  if (!IMAGE_TYPES.includes(file.type))
    return { ok: false, message: `"${file.name}" isn't supported. Use JPEG, PNG or WebP.` };
  if (file.size > MAX_IMAGE_MB * 1024 * 1024)
    return { ok: false, message: `"${file.name}" must be smaller than ${MAX_IMAGE_MB} MB.` };
  const dims = await new Promise<{ w: number; h: number } | null>((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      resolve({ w: img.naturalWidth, h: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve(null);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
  if (!dims) return { ok: false, message: `"${file.name}" couldn't be read as an image.` };
  if (dims.w < 600 || dims.h < 600)
    return {
      ok: false,
      message: `"${file.name}" is too small (${dims.w}×${dims.h}). Use at least 600 px on each side.`,
    };
  if (dims.w > 8000 || dims.h > 8000)
    return {
      ok: false,
      message: `"${file.name}" is too large (${dims.w}×${dims.h}). Keep it under 8000 px.`,
    };
  const tip =
    file.size > 2 * 1024 * 1024
      ? "Tip: images under 2 MB (ideally WebP, about 2000 px wide) load faster."
      : undefined;
  return { ok: true, width: dims.w, height: dims.h, tip };
}

export async function uploadImage(bucket: Bucket, folder: string, file: File) {
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) friendly(`Couldn't upload "${file.name}". Please try again.`, error);
  await logActivity("MEDIA_UPLOADED", "media", `${bucket}/${path}`, {
    bucket,
    name: file.name,
    size: file.size,
  });
  return { path, url: objectUrl(bucket, path) };
}

/** Best-effort client activity for actions with no table trigger (storage). */
export async function logActivity(
  action: string,
  resource: string,
  resourceId: string,
  details: Record<string, unknown> = {},
) {
  const { data } = await supabase.auth.getUser();
  if (!data.user) return;
  const { error } = await supabase.from("audit_logs").insert({
    actor_id: data.user.id,
    actor_email: data.user.email ?? null,
    action,
    resource,
    resource_id: resourceId,
    details: details as never,
  });
  if (error) console.error("[cms] activity", error);
}

/* ---------------- slugs ---------------- */
export function slugify(s: string) {
  return s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export async function slugTaken(
  table: "products" | "collections" | "categories",
  slug: string,
  excludeId?: string,
) {
  let q = supabase.from(table).select("id").eq("slug", slug);
  if (excludeId) q = q.neq("id", excludeId);
  const { data, error } = await q.limit(1);
  if (error) friendly("Couldn't verify whether this slug is available.", error);
  return (data?.length ?? 0) > 0;
}
async function freeSlug(table: "products" | "collections", base: string) {
  for (let i = 1; i < 50; i++) {
    const s = `${base}-copy${i > 1 ? `-${i}` : ""}`;
    if (!(await slugTaken(table, s))) return s;
  }
  return `${base}-${Date.now()}`;
}

/* ---------------- lookups ---------------- */
export async function fetchLookups() {
  const [cats, cols] = await Promise.all([
    supabase.from("categories").select("id, name, slug").order("sort_order"),
    supabase.from("collections").select("id, name, slug, status").order("sort_order"),
  ]);
  return {
    categories: ok(cats, "Couldn't load categories.") ?? [],
    collections: ok(cols, "Couldn't load collections.") ?? [],
  };
}

/* ---------------- products ---------------- */
export type Status = "draft" | "published" | "archived";
export type ProductListParams = {
  q: string;
  material: string;
  status: string;
  category: string;
  collection: string;
  featured: boolean;
  isNew: boolean;
  bestseller: boolean;
  minPrice: string;
  maxPrice: string;
  sort: "updated" | "name" | "price-asc" | "price-desc" | "created";
  page: number;
  pageSize: number;
};
export type ProductRow = {
  id: string;
  slug: string;
  name: string;
  price: number | null;
  price_on_request: boolean;
  status: Status;
  metal: string | null;
  availability: Availability;
  updated_at: string;
  category: string | null;
  collection: string | null;
  thumbnail?: string | undefined;
};

export async function listProducts(p: ProductListParams) {
  let q = supabase
    .from("products")
    .select(
      "id, slug, name, price, price_on_request, status, availability, metal, updated_at, categories(name), collections(name), product_images(storage_path, image_url, sort_order, is_primary)",
      { count: "exact" },
    );
  if (p.status !== "all") q = q.eq("status", p.status);
  if (p.category) q = q.eq("category_id", p.category);
  if (p.collection) q = q.eq("collection_id", p.collection);
  if (p.featured) q = q.eq("is_featured", true);
  if (p.isNew) q = q.eq("is_new", true);
  if (p.bestseller) q = q.eq("is_bestseller", true);
  if (p.material.trim()) q = q.ilike("metal", `%${p.material.trim().replace(/[%_,]/g, " ")}%`);
  if (p.minPrice && !Number.isNaN(Number(p.minPrice))) q = q.gte("price", Number(p.minPrice));
  if (p.maxPrice && !Number.isNaN(Number(p.maxPrice))) q = q.lte("price", Number(p.maxPrice));
  const term = p.q
    .trim()
    .toLowerCase()
    .replace(/[%,()*]/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, 60);
  if (term) {
    const { categories, collections } = await fetchLookups();
    const catIds = categories.filter((c) => c.name.toLowerCase().includes(term)).map((c) => c.id);
    const colIds = collections.filter((c) => c.name.toLowerCase().includes(term)).map((c) => c.id);
    const parts = [
      `name.ilike.%${term}%`,
      `slug.ilike.%${term}%`,
      `metal.ilike.%${term}%`,
      `stone.ilike.%${term}%`,
    ];
    if (catIds.length) parts.push(`category_id.in.(${catIds.join(",")})`);
    if (colIds.length) parts.push(`collection_id.in.(${colIds.join(",")})`);
    q = q.or(parts.join(","));
  }
  const order = {
    updated: ["updated_at", false],
    created: ["created_at", false],
    name: ["name", true],
    "price-asc": ["price", true],
    "price-desc": ["price", false],
  } as const;
  const [col, asc] = order[p.sort];
  q = q.order(col, { ascending: asc, nullsFirst: false }).order("id");
  const from = (p.page - 1) * p.pageSize;
  const res = await q.range(from, from + p.pageSize - 1);
  const rows = (ok(res, "Couldn't load products. Please try again.") ?? []) as unknown as Array<
    Record<string, any>
  >;
  const firstImg = (r: Record<string, any>) =>
    [...(r["product_images"] ?? [])].sort((a: any, b: any) => a.sort_order - b.sort_order)[0]
      ?.image_url as string | undefined;
  const sign = await signRefs(rows.map(firstImg));
  return {
    total: res.count ?? 0,
    rows: rows.map((r): ProductRow => ({
      id: r["id"],
      slug: r["slug"],
      name: r["name"],
      price: r["price"],
      price_on_request: r["price_on_request"],
      status: r["status"],
      metal: r["metal"],
      availability: r["availability"],
      updated_at: r["updated_at"],
      category: r["categories"]?.name ?? null,
      collection: r["collections"]?.name ?? null,
      thumbnail: sign(firstImg(r)),
    })),
  };
}

export type Availability = "in-stock" | "made-to-order" | "sold-out";
export type ProductValues = {
  name: string;
  slug: string;
  description: string;
  category_id: string;
  collection_id: string;
  price: string;
  price_on_request: boolean;
  metal: string;
  stone: string;
  weight: string;
  dimensions: string;
  certification: string;
  care: string;
  shipping: string;
  is_featured: boolean;
  is_new: boolean;
  is_bestseller: boolean;
  status: Status;
  availability: Availability;
};
export const emptyProduct: ProductValues = {
  name: "",
  slug: "",
  description: "",
  category_id: "",
  collection_id: "",
  price: "",
  price_on_request: false,
  metal: "",
  stone: "",
  weight: "",
  dimensions: "",
  certification: "",
  care: "",
  shipping: "",
  is_featured: false,
  is_new: false,
  is_bestseller: false,
  status: "draft",
  availability: "in-stock",
};

/** An image in the editor. `file` = not uploaded yet. The first image is always primary. */
export type EditorImage = {
  key: string;
  id?: string | undefined;
  url?: string | undefined;
  storagePath?: string | undefined;
  file?: File | undefined;
  preview: string;
  alt: string;
};

export async function getProduct(id: string) {
  const row = ok(
    await supabase
      .from("products")
      .select("*, product_images(id, image_url, storage_path, alt_text, sort_order, is_primary)")
      .eq("id", id)
      .maybeSingle(),
    "Couldn't load this product.",
  );
  if (!row) return null;
  const imgs = [...(row.product_images ?? [])].sort(
    (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order,
  );
  const sign = await signRefs(imgs.map((i) => i.image_url));
  const s = (v: string | null) => v ?? "";
  const values: ProductValues = {
    name: row.name,
    slug: row.slug,
    description: s(row.description),
    category_id: s(row.category_id),
    collection_id: s(row.collection_id),
    price: row.price == null ? "" : String(row.price),
    price_on_request: row.price_on_request,
    metal: s(row.metal),
    stone: s(row.stone),
    weight: s(row.weight),
    dimensions: s(row.dimensions),
    certification: s(row.certification),
    care: s(row.care),
    shipping: s(row.shipping),
    is_featured: row.is_featured,
    is_new: row.is_new,
    is_bestseller: row.is_bestseller,
    status: row.status as Status,
    availability: row.availability as Availability,
  };
  const images: EditorImage[] = imgs.map((i) => ({
    key: i.id,
    id: i.id,
    url: i.image_url,
    storagePath: i.storage_path ?? undefined,
    preview: sign(i.image_url) ?? "",
    alt: s(i.alt_text),
  }));
  return { id: row.id, values, images };
}

function productPayload(v: ProductValues) {
  const n = (x: string) => (x.trim() ? x.trim() : null);
  return {
    name: v.name.trim(),
    slug: v.slug.trim(),
    description: n(v.description),
    category_id: v.category_id || null,
    collection_id: v.collection_id || null,
    price: v.price_on_request || !v.price.trim() ? null : Number(v.price),
    price_on_request: v.price_on_request,
    metal: n(v.metal),
    stone: n(v.stone),
    weight: n(v.weight),
    dimensions: n(v.dimensions),
    certification: n(v.certification),
    care: n(v.care),
    shipping: n(v.shipping),
    is_featured: v.is_featured,
    is_new: v.is_new,
    is_bestseller: v.is_bestseller,
    status: v.status,
    availability: v.availability,
  };
}

export function validateProduct(v: ProductValues): Record<string, string> {
  const e: Record<string, string> = {};
  if (!v.name.trim()) e["name"] = "Enter a product name.";
  if (!SLUG_RE.test(v.slug)) e["slug"] = "Use lowercase letters, numbers and hyphens only.";
  if (!v.category_id) e["category_id"] = "Choose a category.";
  if (!v.price_on_request) {
    const priceError = validatePrice(v.price);
    if (priceError) e["price"] = priceError;
  }
  return e;
}

export function validatePrice(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "Enter a price, or mark it as price on request.";
  if (!/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/.test(trimmed))
    return "Enter a valid INR amount with no more than two decimal places.";
  const amount = Number(trimmed);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 9_999_999_999.99)
    return "Enter a price greater than zero within the supported limit.";
  return null;
}

/** A newly inserted product needs a recoverable route when later image work fails. */
export class ProductSaveRecoveryError extends Error {
  constructor(
    readonly productId: string,
    message: string,
  ) {
    super(message);
    this.name = "ProductSaveRecoveryError";
  }
}

/** Create or update a product, then sync its images. Never creates a duplicate on edit. */
export async function saveProduct(
  id: string | null,
  values: ProductValues,
  images: EditorImage[],
  removed: EditorImage[],
) {
  const validation = validateProduct(values);
  if (Object.keys(validation).length)
    throw new Error("Product details are invalid. Correct the highlighted fields and try again.");
  if (await slugTaken("products", values.slug, id ?? undefined))
    throw new Error("This slug is already used by another product.");
  const payload = productPayload(values);
  const isNew = id === null;
  // A product with incomplete image changes must never become public on create.
  if (isNew && values.status === "published") payload.status = "draft";
  let productId = id;
  if (id) {
    ok(
      await supabase.from("products").update(payload).eq("id", id),
      "Couldn't save the product. Please try again.",
    );
  } else {
    const row = ok(
      await supabase.from("products").insert(payload).select("id").single(),
      "Couldn't save the product. Please try again.",
    );
    productId = row!.id;
  }
  let imagesSynced = false;
  try {
    await syncImages(productId!, images, removed);
    imagesSynced = true;
    if (isNew && values.status === "published") {
      const published = ok(
        await supabase
          .from("products")
          .update({ status: "published" })
          .eq("id", productId!)
          .select("id")
          .maybeSingle(),
        "Couldn't publish the product. It remains a draft.",
      );
      if (!published) throw new Error("Couldn't publish the product. It remains a draft.");
    }
  } catch (error) {
    if (isNew) {
      throw new ProductSaveRecoveryError(
        productId!,
        imagesSynced
          ? "The product and images were saved as a draft, but publishing failed. Continue editing the draft and retry."
          : "The product was saved as a draft, but its images could not all be saved. Continue editing the draft and retry the image changes.",
      );
    }
    throw error;
  }
  return productId!;
}

async function syncImages(productId: string, images: EditorImage[], removed: EditorImage[]) {
  // Removed images: unlink, then delete the file only if no other product still uses it.
  for (const r of removed) {
    if (!r.id) continue;
    ok(
      await supabase.from("product_images").delete().eq("id", r.id),
      "Couldn't remove an image. Only administrators can delete images.",
    );
    if (r.storagePath) {
      const references = await findReferences({
        bucket: "products",
        path: r.storagePath,
        url: objectUrl("products", r.storagePath),
      });
      if (references.length === 0 && r.storagePath.startsWith("uploads/")) {
        const { error } = await supabase.storage.from("products").remove([r.storagePath]);
        if (error) friendly("Couldn't delete the unused image file.", error);
        await logActivity("MEDIA_DELETED", "media", `products/${r.storagePath}`, {
          bucket: "products",
        });
      }
    }
  }
  // Clear primary first so the one-primary rule never trips mid-update.
  ok(
    await supabase
      .from("product_images")
      .update({ is_primary: false })
      .eq("product_id", productId)
      .eq("is_primary", true),
    "Couldn't save the images.",
  );
  for (const [i, img] of images.entries()) {
    const fields = { sort_order: i, is_primary: i === 0, alt_text: img.alt.trim() || null };
    if (img.id) {
      ok(
        await supabase.from("product_images").update(fields).eq("id", img.id),
        "Couldn't save the images.",
      );
    } else if (img.file) {
      const up = await uploadImage("products", `uploads/${productId}`, img.file);
      const row = ok(
        await supabase
          .from("product_images")
          .insert({ product_id: productId, image_url: up.url, storage_path: up.path, ...fields })
          .select("id")
          .single(),
        "Couldn't save an uploaded image.",
      );
      img.id = row!.id;
      img.url = up.url;
      img.storagePath = up.path;
      delete img.file;
    }
  }
}

export async function setProductStatus(id: string, status: Status) {
  ok(
    await supabase.from("products").update({ status }).eq("id", id),
    status === "archived"
      ? "Couldn't archive the product. Only administrators can archive."
      : "Couldn't update the product. Please try again.",
  );
}

/** Copies the product as a new draft with a fresh slug; image rows reuse the same stored files. */
export async function duplicateProduct(id: string) {
  const src = ok(
    await supabase
      .from("products")
      .select("*, product_images(image_url, storage_path, alt_text, sort_order, is_primary)")
      .eq("id", id)
      .single(),
    "Couldn't duplicate the product.",
  )!;
  const { id: _i, created_at: _c, updated_at: _u, product_images, ...rest } = src;
  const slug = await freeSlug("products", src.slug);
  const row = ok(
    await supabase
      .from("products")
      .insert({ ...rest, name: `${src.name} (copy)`, slug, status: "draft" })
      .select("id")
      .single(),
    "Couldn't duplicate the product.",
  )!;
  if (product_images?.length) {
    ok(
      await supabase
        .from("product_images")
        .insert(product_images.map((p) => ({ ...p, product_id: row.id }))),
      "The copy was created, but its images couldn't be attached.",
    );
  }
  return row.id;
}

/* ---------------- collections ---------------- */
export type CollectionValues = {
  name: string;
  slug: string;
  description: string;
  tagline: string;
  hero_image_url: string;
  banner_image_url: string;
  is_featured: boolean;
  sort_order: string;
  status: Status;
};
export function validateCollection(v: CollectionValues): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!v.name.trim()) errors["name"] = "Enter a collection name.";
  if (!SLUG_RE.test(v.slug)) errors["slug"] = "Use lowercase letters, numbers and hyphens only.";
  if (
    !/^-?\d+$/.test(v.sort_order) ||
    !Number.isSafeInteger(Number(v.sort_order)) ||
    Number(v.sort_order) < -2147483648 ||
    Number(v.sort_order) > 2147483647
  )
    errors["sort_order"] = "Enter a whole number in the allowed range.";
  return errors;
}
export const emptyCollection: CollectionValues = {
  name: "",
  slug: "",
  description: "",
  tagline: "",
  hero_image_url: "",
  banner_image_url: "",
  is_featured: false,
  sort_order: "0",
  status: "draft",
};

export async function listCollections() {
  const rows =
    ok(
      await supabase
        .from("collections")
        .select(
          "id, slug, name, status, is_featured, sort_order, updated_at, hero_image_url, products(count)",
        )
        .order("sort_order"),
      "Couldn't load collections.",
    ) ?? [];
  const sign = await signRefs(rows.map((r) => r.hero_image_url));
  return rows.map((r) => ({
    ...r,
    image: sign(r.hero_image_url),
    count: (r.products as unknown as { count: number }[])?.[0]?.count ?? 0,
  }));
}

/* ---------------- categories ---------------- */
export type CategoryValues = {
  name: string;
  slug: string;
  description: string;
  image_url: string;
  sort_order: string;
  is_active: boolean;
};

export type CategoryRow = CategoryValues & {
  id: string;
  created_at: string;
  productCount: number;
  preview?: string | undefined;
};

export const emptyCategory: CategoryValues = {
  name: "",
  slug: "",
  description: "",
  image_url: "",
  sort_order: "0",
  is_active: true,
};

export function validateCategory(v: CategoryValues): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!v.name.trim()) errors["name"] = "Enter a category name.";
  if (!SLUG_RE.test(v.slug)) errors["slug"] = "Use lowercase letters, numbers and hyphens only.";
  if (
    !/^-?\d+$/.test(v.sort_order) ||
    !Number.isSafeInteger(Number(v.sort_order)) ||
    Number(v.sort_order) < -2147483648 ||
    Number(v.sort_order) > 2147483647
  )
    errors["sort_order"] = "Enter a whole number in the allowed range.";
  return errors;
}

export async function listCategories(): Promise<CategoryRow[]> {
  const rows =
    ok(
      await supabase
        .from("categories")
        .select(
          "id, name, slug, description, image_url, sort_order, is_active, created_at, products(count)",
        )
        .order("sort_order")
        .order("name"),
      "Couldn't load categories.",
    ) ?? [];
  const sign = await signRefs(rows.map((row) => row.image_url));
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description ?? "",
    image_url: row.image_url ?? "",
    sort_order: String(row.sort_order),
    is_active: row.is_active,
    created_at: row.created_at,
    productCount: (row.products as unknown as { count: number }[])?.[0]?.count ?? 0,
    preview: sign(row.image_url) ?? undefined,
  }));
}

export async function saveCategory(id: string | null, values: CategoryValues): Promise<string> {
  if (Object.keys(validateCategory(values)).length)
    throw new Error("Category details are invalid. Correct the highlighted fields and try again.");
  if (await slugTaken("categories", values.slug, id ?? undefined))
    throw new Error("This slug is already used by another category.");
  const payload = {
    name: values.name.trim(),
    slug: values.slug.trim(),
    description: values.description.trim() || null,
    image_url: values.image_url.trim() || null,
    sort_order: Number(values.sort_order),
    is_active: values.is_active,
  };
  if (id) {
    ok(
      await supabase.from("categories").update(payload).eq("id", id),
      "Couldn't save the category. Only administrators can manage categories.",
    );
    await logActivity("CATEGORY_UPDATED", "category", id, { name: payload.name });
    return id;
  }
  const row = ok(
    await supabase.from("categories").insert(payload).select("id").single(),
    "Couldn't create the category. Only administrators can manage categories.",
  );
  await logActivity("CATEGORY_CREATED", "category", row!.id, { name: payload.name });
  return row!.id;
}

export async function setCategoryVisibility(id: string, is_active: boolean) {
  ok(
    await supabase.from("categories").update({ is_active }).eq("id", id),
    "Couldn't update category visibility. Only administrators can manage categories.",
  );
  await logActivity(is_active ? "CATEGORY_SHOWN" : "CATEGORY_HIDDEN", "category", id, {
    is_active,
  });
}

export async function getCollection(id: string) {
  const r = ok(
    await supabase.from("collections").select("*").eq("id", id).maybeSingle(),
    "Couldn't load this collection.",
  );
  if (!r) return null;
  const members =
    ok(
      await supabase.from("products").select("id").eq("collection_id", id),
      "Couldn't load this collection.",
    ) ?? [];
  const sign = await signRefs([r.hero_image_url, r.banner_image_url]);
  const values: CollectionValues = {
    name: r.name,
    slug: r.slug,
    description: r.description ?? "",
    tagline: r.tagline ?? "",
    hero_image_url: r.hero_image_url ?? "",
    banner_image_url: r.banner_image_url ?? "",
    is_featured: r.is_featured,
    sort_order: String(r.sort_order),
    status: r.status as Status,
  };
  return {
    id: r.id,
    values,
    productIds: members.map((m) => m.id),
    previews: { hero: sign(r.hero_image_url), banner: sign(r.banner_image_url) },
  };
}

export async function saveCollection(
  id: string | null,
  v: CollectionValues,
  productIds: string[],
  initialIds: string[],
) {
  if (Object.keys(validateCollection(v)).length)
    throw new Error(
      "Collection details are invalid. Correct the highlighted fields and try again.",
    );
  if (await slugTaken("collections", v.slug, id ?? undefined))
    throw new Error("This slug is already used by another collection.");
  const payload = {
    name: v.name.trim(),
    slug: v.slug.trim(),
    description: v.description.trim() || null,
    tagline: v.tagline.trim() || null,
    hero_image_url: v.hero_image_url || null,
    banner_image_url: v.banner_image_url || null,
    is_featured: v.is_featured,
    sort_order: Number(v.sort_order) || 0,
    status: v.status,
  };
  let cid = id;
  if (id)
    ok(
      await supabase.from("collections").update(payload).eq("id", id),
      "Couldn't save the collection. Please try again.",
    );
  else
    cid = ok(
      await supabase.from("collections").insert(payload).select("id").single(),
      "Couldn't create the collection. Only administrators can create collections.",
    )!.id;
  const add = productIds.filter((p) => !initialIds.includes(p));
  const drop = initialIds.filter((p) => !productIds.includes(p));
  if (add.length)
    ok(
      await supabase.from("products").update({ collection_id: cid }).in("id", add),
      "Couldn't assign the products.",
    );
  if (drop.length)
    ok(
      await supabase
        .from("products")
        .update({ collection_id: null })
        .in("id", drop)
        .eq("collection_id", cid!),
      "Couldn't update the products.",
    );
  return cid!;
}

export async function setCollectionStatus(id: string, status: Status) {
  ok(
    await supabase.from("collections").update({ status }).eq("id", id),
    status === "archived"
      ? "Couldn't archive the collection. Only administrators can archive."
      : "Couldn't update the collection.",
  );
}

export async function productPicker() {
  return (
    ok(
      await supabase
        .from("products")
        .select("id, name, status, collection_id")
        .neq("status", "archived")
        .order("name"),
      "Couldn't load products.",
    ) ?? []
  );
}

/* ---------------- lookbook ---------------- */
export async function listLookbook() {
  const rows =
    ok(
      await supabase.from("lookbook_items").select("*").order("sort_order"),
      "Couldn't load the lookbook.",
    ) ?? [];
  const sign = await signRefs(rows.map((r) => r.image_url));
  return rows.map((r) => ({ ...r, preview: sign(r.image_url) }));
}
export type LookbookValues = {
  title: string;
  description: string;
  image_url: string;
  is_featured: boolean;
  status: Status;
};
export async function saveLookbook(id: string | null, v: LookbookValues, sortOrder: number) {
  const payload = {
    title: v.title.trim() || null,
    description: v.description.trim() || null,
    image_url: v.image_url,
    is_featured: v.is_featured,
    status: v.status,
  };
  if (id)
    ok(
      await supabase.from("lookbook_items").update(payload).eq("id", id),
      "Couldn't save the lookbook item.",
    );
  else
    ok(
      await supabase.from("lookbook_items").insert({ ...payload, sort_order: sortOrder }),
      "Couldn't add the lookbook item.",
    );
}
export async function setLookbookStatus(id: string, status: Status) {
  ok(
    await supabase.from("lookbook_items").update({ status }).eq("id", id),
    status === "archived"
      ? "Couldn't archive. Only administrators can archive."
      : "Couldn't update the lookbook item.",
  );
}
export async function reorderLookbook(ids: string[]) {
  ok(await supabase.rpc("reorder_lookbook_items", { _ids: ids }), "Couldn't save the new order.");
}

export async function deleteLookbookItem(id: string) {
  ok(
    await supabase.from("lookbook_items").delete().eq("id", id),
    "Couldn't delete this lookbook item. Only administrators can delete items.",
  );
  await logActivity("LOOKBOOK_DELETED", "lookbook", id);
}

/* ---------------- media library ---------------- */
export type MediaFile = {
  bucket: Bucket;
  path: string;
  name: string;
  size: number;
  type: string;
  created: string;
  url: string;
};

async function listFolder(bucket: Bucket, prefix: string, depth: number): Promise<MediaFile[]> {
  const { data, error } = await supabase.storage
    .from(bucket)
    .list(prefix, { limit: 1000, sortBy: { column: "created_at", order: "desc" } });
  if (error) friendly("Couldn't load the media library.", error);
  const out: MediaFile[] = [];
  for (const f of data ?? []) {
    const path = prefix ? `${prefix}/${f.name}` : f.name;
    if (!f.id) {
      if (depth < 3) out.push(...(await listFolder(bucket, path, depth + 1)));
      continue;
    }
    if (f.name.startsWith(".")) continue;
    const meta = (f.metadata ?? {}) as { size?: number; mimetype?: string };
    out.push({
      bucket,
      path,
      name: f.name,
      size: meta.size ?? 0,
      type: meta.mimetype ?? "",
      created: f.created_at ?? "",
      url: objectUrl(bucket, path),
    });
  }
  return out;
}

export async function listMedia(bucket: Bucket | "all") {
  const buckets = bucket === "all" ? [...BUCKETS] : [bucket];
  const files = (await Promise.all(buckets.map((b) => listFolder(b, "", 0))))
    .flat()
    .sort((a, b) => b.created.localeCompare(a.created));
  const sign = await signRefs(files.map((f) => f.url));
  return files.map((f) => ({ ...f, preview: sign(f.url) }));
}

/** Where an asset is used, so deletion can warn first. */
export async function findReferences(f: { bucket: string; path: string; url: string }) {
  const refs: string[] = [];
  const [imagesByPath, imagesByUrl, categories, collections, lookbook, home, drafts, settings] =
    await Promise.all([
      supabase.from("product_images").select("products(name)").eq("storage_path", f.path),
      supabase.from("product_images").select("products(name)").eq("image_url", f.url),
      supabase.from("categories").select("name, image_url"),
      supabase.from("collections").select("name, hero_image_url, banner_image_url"),
      supabase.from("lookbook_items").select("title, image_url"),
      supabase
        .from("homepage_sections")
        .select("section_key, content, image_url, secondary_image_url"),
      supabase.from("homepage_drafts").select("section_key, content"),
      supabase.from("site_settings").select("key, value"),
    ]);
  const failed = [
    imagesByPath,
    imagesByUrl,
    categories,
    collections,
    lookbook,
    home,
    drafts,
    settings,
  ].find((result) => result.error);
  if (failed?.error)
    friendly("Couldn't verify where this image is used. It was not deleted.", failed.error);

  if (f.bucket === "products") {
    for (const row of [...(imagesByPath.data ?? []), ...(imagesByUrl.data ?? [])] as any[])
      refs.push(`Product: ${row.products?.name ?? "unknown"}`);
  }
  if (f.bucket === "collections") {
    for (const row of categories.data ?? [])
      if (matchesMediaRef(row.image_url, f.bucket, f.path)) refs.push(`Category: ${row.name}`);
    for (const row of collections.data ?? [])
      if (
        matchesMediaRef(row.hero_image_url, f.bucket, f.path) ||
        matchesMediaRef(row.banner_image_url, f.bucket, f.path)
      )
        refs.push(`Collection: ${row.name}`);
  }
  if (f.bucket === "lookbook")
    for (const row of lookbook.data ?? [])
      if (matchesMediaRef(row.image_url, f.bucket, f.path))
        refs.push(`Lookbook: ${row.title || "untitled"}`);
  for (const row of home.data ?? [])
    if (
      matchesMediaRef(row.image_url, f.bucket, f.path) ||
      matchesMediaRef(row.secondary_image_url, f.bucket, f.path) ||
      containsMediaRef(row.content, f.bucket, f.path)
    )
      refs.push(`Homepage: ${row.section_key}`);
  for (const row of drafts.data ?? [])
    if (containsMediaRef(row.content, f.bucket, f.path))
      refs.push(`Homepage draft: ${row.section_key}`);
  for (const row of settings.data ?? [])
    if (containsMediaRef(row.value, f.bucket, f.path)) refs.push(`Site setting: ${row.key}`);
  return refs;
}

export function matchesMediaRef(value: string | null | undefined, bucket: string, path: string) {
  const ref = parseRef(value);
  if (ref?.bucket === bucket && ref.path === path) return true;
  const legacyPath = value?.split(/[?#]/, 1)[0]?.replace(/^\/+/, "");
  return legacyPath === path || legacyPath === `${bucket}/${path}`;
}

function containsMediaRef(value: unknown, bucket: string, path: string): boolean {
  if (typeof value === "string") return matchesMediaRef(value, bucket, path);
  if (Array.isArray(value)) return value.some((entry) => containsMediaRef(entry, bucket, path));
  if (value && typeof value === "object")
    return Object.values(value).some((entry) => containsMediaRef(entry, bucket, path));
  return false;
}

export async function deleteMedia(f: { bucket: Bucket; path: string }) {
  const url = objectUrl(f.bucket, f.path);
  const references = await findReferences({ ...f, url });
  if (references.length)
    throw new Error(`This image is still in use and was not deleted: ${references.join(", ")}`);
  const { data, error } = await supabase.storage.from(f.bucket).remove([f.path]);
  if (error || !data?.length)
    friendly(
      "Couldn't delete this file. Only administrators can delete media.",
      error ?? "no rows",
    );
  await logActivity("MEDIA_DELETED", "media", `${f.bucket}/${f.path}`, { bucket: f.bucket });
}

/* ---------------- homepage content ---------------- */
export async function getContentSections() {
  const [pub, drafts] = await Promise.all([
    supabase
      .from("homepage_sections")
      .select("section_key, content, is_active, updated_at")
      .order("sort_order"),
    supabase.from("homepage_drafts").select("section_key, content, is_active, updated_at"),
  ]);
  const p = ok(pub, "Couldn't load homepage content.") ?? [];
  const d = new Map(
    (ok(drafts, "Couldn't load homepage drafts.") ?? []).map((x) => [x.section_key, x]),
  );
  return p.map((s) => ({
    key: s.section_key,
    published: {
      content: (s.content ?? {}) as Record<string, string>,
      active: s.is_active,
      updatedAt: s.updated_at,
    },
    draft: d.has(s.section_key)
      ? {
          content: d.get(s.section_key)!.content as Record<string, string>,
          active: d.get(s.section_key)!.is_active,
          updatedAt: d.get(s.section_key)!.updated_at,
        }
      : null,
  }));
}
export async function saveContentDraft(
  key: string,
  content: Record<string, string>,
  active: boolean,
) {
  ok(
    await supabase.from("homepage_drafts").upsert({ section_key: key, content, is_active: active }),
    "Couldn't save the draft. Please try again.",
  );
}
export async function publishContent(
  key: string,
  content: Record<string, string>,
  active: boolean,
) {
  ok(
    await supabase
      .from("homepage_sections")
      .update({ content, is_active: active })
      .eq("section_key", key),
    "Couldn't publish the changes. Please try again.",
  );
  const cleanup = await supabase.from("homepage_drafts").delete().eq("section_key", key);
  if (cleanup.error) {
    console.error("[cms] published content but could not clear draft", cleanup.error);
    return { draftRemoved: false };
  }
  return { draftRemoved: true };
}
export async function discardContentDraft(key: string) {
  ok(
    await supabase.from("homepage_drafts").delete().eq("section_key", key),
    "Couldn't discard the draft.",
  );
}

/* ---------------- enquiries ---------------- */
export function sanitizeEnquirySearch(term: string) {
  return term
    .trim()
    .replace(/[^\p{L}\p{N}@+._\-\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

export function pageRange(page: number, pageSize: number) {
  const safePage = Math.max(1, Math.floor(page));
  const safePageSize = Math.min(100, Math.max(1, Math.floor(pageSize)));
  const from = (safePage - 1) * safePageSize;
  return { from, to: from + safePageSize - 1, pageSize: safePageSize };
}

export async function searchEnquiries(
  status: string | undefined,
  term: string,
  page = 1,
  pageSize = 25,
) {
  const range = pageRange(page, pageSize);
  let q = supabase
    .from("enquiries")
    .select(
      "id, name, email, phone, message, source, status, created_at, updated_at, products(name, slug)",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .order("id")
    .range(range.from, range.to);
  if (status) q = q.eq("status", status);
  const t = sanitizeEnquirySearch(term);
  if (t) {
    const { data: prods } = await supabase
      .from("products")
      .select("id")
      .ilike("name", `%${t}%`)
      .limit(50);
    const parts = [
      `name.ilike.%${t}%`,
      `email.ilike.%${t}%`,
      `phone.ilike.%${t}%`,
      `message.ilike.%${t}%`,
    ];
    if (prods?.length) parts.push(`product_id.in.(${prods.map((p) => p.id).join(",")})`);
    q = q.or(parts.join(","));
  }
  const result = await q;
  const rows = (ok(result, "Couldn't load enquiries.") ?? []) as any[];
  return { rows, total: result.count ?? 0 };
}
export async function enquiryTimeline(id: string) {
  const [notes, activity] = await Promise.all([
    supabase
      .from("enquiry_notes")
      .select("id, body, author_email, created_at")
      .eq("enquiry_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("audit_logs")
      .select("id, actor_email, details, created_at")
      .eq("resource", "enquiry")
      .eq("resource_id", id)
      .order("created_at", { ascending: false }),
  ]);
  return {
    notes: ok(notes, "Couldn't load notes.") ?? [],
    activity: (ok(activity, "Couldn't load activity.") ?? []) as Array<{
      id: string;
      actor_email: string | null;
      details: any;
      created_at: string;
    }>,
  };
}
export async function addEnquiryNote(id: string, body: string, email: string) {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user) {
    friendly(
      "You must be signed in to add an internal note.",
      error ?? new Error("No authenticated user"),
    );
  }
  ok(
    await supabase
      .from("enquiry_notes")
      .insert({ enquiry_id: id, body: body.trim(), author_email: email, author_id: data.user.id }),
    "Couldn't save the note.",
  );
}

/* ---------------- recent activity (admins) ---------------- */
export async function recentActivity(limit = 8) {
  return (
    ok(
      await supabase
        .from("audit_logs")
        .select("id, actor_email, action, resource, details, created_at")
        .order("created_at", { ascending: false })
        .limit(limit),
      "Couldn't load activity.",
    ) ?? []
  );
}

export async function recentCatalogueChanges(limit = 6) {
  return (
    ok(
      await supabase
        .from("products")
        .select("id, name, slug, status, updated_at")
        .order("updated_at", { ascending: false })
        .limit(limit),
      "Couldn't load recent catalogue changes.",
    ) ?? []
  );
}
