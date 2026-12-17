import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  AdminPageHeader,
  AdminState,
  DataTable,
  Panel,
  StatusBadge,
  adminBtn,
  adminBtnGhost,
} from "@/components/admin/AdminUI";
import { Confirm, Field, ImageField, inputCls } from "@/components/admin/cms-ui";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  emptyCategory,
  listCategories,
  saveCategory,
  setCategoryVisibility,
  slugTaken,
  slugify,
  SLUG_RE,
  validateCategory,
  type CategoryRow,
  type CategoryValues,
} from "@/lib/admin/cms";
import { can } from "@/lib/admin/permissions";
import { RequireAccess, useAdminUser } from "@/lib/admin/use-admin";

export const Route = createFileRoute("/admin/categories")({
  head: () => ({
    meta: [
      { title: "Categories — Atharava Admin" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: () => (
    <RequireAccess resource="categories">
      <CategoriesPage />
    </RequireAccess>
  ),
});

function CategoriesPage() {
  const user = useAdminUser();
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ["admin", "categories-cms"], queryFn: listCategories });
  const [editor, setEditor] = useState<{ id: string | null; values: CategoryValues } | null>(null);
  const [slugEdited, setSlugEdited] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState("");
  const [pending, setPending] = useState<CategoryRow | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const editable = can(user.role, "categories", "update");

  const close = () => {
    if (busy) return;
    if (dirty && !window.confirm("You have unsaved category changes. Leave without saving?"))
      return;
    setEditor(null);
    setErrors({});
    setDirty(false);
  };

  const save = async () => {
    if (!editor) return;
    const nextErrors = validateCategory(editor.values);
    if (!nextErrors["slug"] && !SLUG_RE.test(editor.values.slug))
      nextErrors["slug"] = "Use lowercase letters, numbers and hyphens only.";
    else if (
      !nextErrors["slug"] &&
      (await slugTaken("categories", editor.values.slug, editor.id ?? undefined))
    )
      nextErrors["slug"] = "This slug is already used by another category.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setBusy(true);
    try {
      await saveCategory(editor.id, editor.values);
      await qc.invalidateQueries({ queryKey: ["admin", "categories-cms"] });
      await qc.invalidateQueries({ queryKey: ["admin", "lookups"] });
      toast.success(editor.id ? "Category saved." : "Category created.");
      setDirty(false);
      setEditor(null);
      setErrors({});
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const visibility = async () => {
    if (!pending) return;
    try {
      await setCategoryVisibility(pending.id, !pending.is_active);
      toast.success(pending.is_active ? "Category hidden." : "Category shown.");
      await qc.invalidateQueries({ queryKey: ["admin", "categories-cms"] });
      await qc.invalidateQueries({ queryKey: ["admin", "lookups"] });
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const set = <K extends keyof CategoryValues>(key: K, value: CategoryValues[K]) => {
    setDirty(true);
    setEditor((current) => {
      if (!current) return current;
      const values = {
        ...current.values,
        [key]: value,
        ...(key === "name" && !slugEdited ? { slug: slugify(String(value)) } : {}),
      };
      return { ...current, values };
    });
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Categories"
        description="Organize products by category. Hiding a category keeps its products and URLs intact."
        actions={
          editable && (
            <button
              type="button"
              className={adminBtn}
              onClick={() => {
                setPreview("");
                setSlugEdited(false);
                setDirty(false);
                setEditor({ id: null, values: { ...emptyCategory } });
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Add category
            </button>
          )
        }
      />

      <Panel title={`${query.data?.length ?? 0} categories`}>
        {query.isError ? (
          <AdminState
            icon="alert"
            title="Couldn't load categories"
            body="Check your connection and try again."
          >
            <button className={adminBtnGhost} onClick={() => void query.refetch()}>
              Retry
            </button>
          </AdminState>
        ) : (
          <DataTable
            rows={query.data ?? []}
            rowKey={(row) => row.id}
            empty={query.isLoading ? "Loading categories…" : "No categories yet."}
            columns={[
              {
                header: "Category",
                cell: (row) => (
                  <div className="flex items-center gap-3">
                    {row.preview ? (
                      <img
                        src={row.preview}
                        alt=""
                        className="h-10 w-10 object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="h-10 w-10 bg-secondary" />
                    )}
                    <span>
                      <span className="block font-medium">{row.name}</span>
                      <span className="block text-xs text-muted-foreground">/{row.slug}</span>
                    </span>
                  </div>
                ),
              },
              { header: "Products", cell: (row) => row.productCount },
              { header: "Order", cell: (row) => row.sort_order },
              {
                header: "Visibility",
                cell: (row) => <StatusBadge status={row.is_active ? "active" : "hidden"} />,
              },
              {
                header: "Actions",
                className: "text-right",
                cell: (row) =>
                  editable ? (
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        className="rounded-sm p-2 text-muted-foreground hover:bg-secondary hover:text-foreground"
                        aria-label={`Edit ${row.name}`}
                        onClick={() => {
                          setErrors({});
                          setPreview(row.preview ?? "");
                          setSlugEdited(true);
                          setDirty(false);
                          setEditor({
                            id: row.id,
                            values: {
                              name: row.name,
                              slug: row.slug,
                              description: row.description,
                              image_url: row.image_url,
                              sort_order: row.sort_order,
                              is_active: row.is_active,
                            },
                          });
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        className="rounded-sm p-2 text-muted-foreground hover:bg-secondary hover:text-foreground"
                        aria-label={`${row.is_active ? "Hide" : "Show"} ${row.name}`}
                        onClick={() => setPending(row)}
                      >
                        {row.is_active ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">Admin-managed</span>
                  ),
              },
            ]}
          />
        )}
      </Panel>

      <Dialog open={!!editor} onOpenChange={(open) => !open && close()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto font-sans">
          <DialogHeader>
            <DialogTitle className="font-sans text-base">
              {editor?.id ? "Edit category" : "Add category"}
            </DialogTitle>
          </DialogHeader>
          {editor && (
            <div className="space-y-4">
              <Field label="Name" error={errors["name"]}>
                {(id) => (
                  <input
                    id={id}
                    className={inputCls}
                    value={editor.values.name}
                    maxLength={80}
                    onChange={(event) => set("name", event.target.value)}
                  />
                )}
              </Field>
              <Field
                label="Slug"
                error={errors["slug"]}
                hint={`Public key: ${editor.values.slug || "—"}`}
              >
                {(id) => (
                  <input
                    id={id}
                    className={inputCls}
                    value={editor.values.slug}
                    maxLength={80}
                    onChange={(event) => {
                      setSlugEdited(true);
                      set("slug", event.target.value.toLowerCase());
                    }}
                  />
                )}
              </Field>
              <Field label="Description">
                {(id) => (
                  <textarea
                    id={id}
                    className={inputCls}
                    rows={3}
                    maxLength={1200}
                    value={editor.values.description}
                    onChange={(event) => set("description", event.target.value)}
                  />
                )}
              </Field>
              <Field
                label="Sort order"
                error={errors["sort_order"]}
                hint="Lower numbers appear first."
              >
                {(id) => (
                  <input
                    id={id}
                    className={inputCls}
                    inputMode="numeric"
                    value={editor.values.sort_order}
                    onChange={(event) =>
                      set("sort_order", event.target.value.replace(/[^\d-]/g, ""))
                    }
                  />
                )}
              </Field>
              <ImageField
                label="Category image"
                bucket="collections"
                folder="uploads/categories"
                value={editor.values.image_url}
                preview={preview}
                canUpload={can(user.role, "media", "upload")}
                onChange={(url, signedPreview) => {
                  set("image_url", url);
                  setPreview(signedPreview);
                }}
              />
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={editor.values.is_active}
                  onChange={(event) => set("is_active", event.target.checked)}
                  className="h-4 w-4 accent-foreground"
                />
                Visible on the public website
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button className={adminBtnGhost} type="button" disabled={busy} onClick={close}>
                  Cancel
                </button>
                <button
                  className={adminBtn}
                  type="button"
                  disabled={busy}
                  onClick={() => void save()}
                >
                  {busy ? "Saving…" : "Save category"}
                </button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Confirm
        open={!!pending}
        onOpenChange={(open) => !open && setPending(null)}
        title={pending?.is_active ? "Hide this category?" : "Show this category?"}
        body={
          pending?.is_active
            ? "Products assigned to this category remain unchanged. The category will no longer appear in public category navigation."
            : "This category will appear in public category navigation again."
        }
        confirmLabel={pending?.is_active ? "Hide category" : "Show category"}
        onConfirm={() => void visibility()}
      />
    </div>
  );
}
