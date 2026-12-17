import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Eye, Loader2, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  AdminPageHeader,
  AdminState,
  Panel,
  adminBtn,
  adminBtnGhost,
} from "@/components/admin/AdminUI";
import { Confirm } from "@/components/admin/cms-ui";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  BUCKETS,
  deleteMedia,
  findReferences,
  listMedia,
  uploadImage,
  validateImage,
  MAX_IMAGE_MB,
  type Bucket,
} from "@/lib/admin/cms";
import { formatDate } from "@/lib/admin/data";
import { can } from "@/lib/admin/permissions";
import { RequireAccess, useAdminUser } from "@/lib/admin/use-admin";

export const Route = createFileRoute("/admin/media")({
  head: () => ({
    meta: [{ title: "Media — Atharava Admin" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: () => (
    <RequireAccess resource="media">
      <MediaPage />
    </RequireAccess>
  ),
});

type File = Awaited<ReturnType<typeof listMedia>>[number];
const TABS: (Bucket | "all")[] = ["all", ...BUCKETS];
const size = (b: number) =>
  b > 1024 * 1024
    ? `${(b / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(b / 1024))} KB`;

function MediaPage() {
  const user = useAdminUser();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Bucket | "all">("all");
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "media", tab],
    queryFn: () => listMedia(tab),
  });
  const [preview, setPreview] = useState<File | null>(null);
  const [dims, setDims] = useState<Record<string, string>>({});
  const [del, setDel] = useState<{ file: File; refs: string[] } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [uploadBucket, setUploadBucket] = useState<Bucket>("products");
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(
    null,
  );
  const uploadRef = useRef<HTMLInputElement>(null);
  const canDelete = can(user.role, "media", "delete");
  const canUpload = can(user.role, "media", "upload");

  const uploadFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const selected = Array.from(files);
    setUploadProgress({ done: 0, total: selected.length });
    for (const [index, file] of selected.entries()) {
      const check = await validateImage(file);
      if (!check.ok) {
        toast.error(check.message);
      } else {
        try {
          await uploadImage(uploadBucket, "uploads/admin", file);
          toast.success(
            check.tip ? `${file.name} uploaded. ${check.tip}` : `${file.name} uploaded.`,
          );
        } catch (error) {
          toast.error((error as Error).message || `Couldn't upload ${file.name}.`);
        }
      }
      setUploadProgress({ done: index + 1, total: selected.length });
    }
    setUploadProgress(null);
    await qc.invalidateQueries({ queryKey: ["admin", "media"] });
    if (uploadRef.current) uploadRef.current.value = "";
  };

  const askDelete = async (file: File) => {
    setBusy(file.url);
    try {
      setDel({ file, refs: await findReferences(file) });
    } catch {
      toast.error("Couldn't check where this image is used.");
    } finally {
      setBusy(null);
    }
  };
  const doDelete = async () => {
    if (!del) return;
    try {
      await deleteMedia(del.file);
      toast.success("Image deleted.");
      setDel(null);
      qc.invalidateQueries({ queryKey: ["admin", "media"] });
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const copy = async (f: File) => {
    await navigator.clipboard.writeText(f.url);
    toast.success("Reference copied.");
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Media library"
        description="Browse and upload images in the private buckets used by products, collections, the lookbook and homepage."
      />
      {canUpload && (
        <Panel title="Upload media">
          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
            <label className="min-w-0 flex-1 text-xs font-medium">
              Storage area
              <select
                className="mt-1 block w-full rounded-sm border border-input bg-background px-3 py-2 text-sm"
                value={uploadBucket}
                disabled={!!uploadProgress}
                onChange={(event) => setUploadBucket(event.target.value as Bucket)}
              >
                {BUCKETS.map((bucket) => (
                  <option key={bucket} value={bucket}>
                    {bucket}
                  </option>
                ))}
              </select>
            </label>
            <input
              ref={uploadRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="sr-only"
              aria-label="Choose media to upload"
              disabled={!!uploadProgress}
              onChange={(event) => void uploadFiles(event.target.files)}
            />
            <button
              type="button"
              className={adminBtn}
              disabled={!!uploadProgress}
              onClick={() => uploadRef.current?.click()}
            >
              {uploadProgress ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              {uploadProgress
                ? `Uploading ${uploadProgress.done + 1} of ${uploadProgress.total}…`
                : "Choose images"}
            </button>
          </div>
          {uploadProgress && (
            <div className="px-4 pb-4">
              <progress
                className="h-1.5 w-full accent-foreground"
                aria-label="Media upload progress"
                max={uploadProgress.total}
                value={uploadProgress.done}
              />
            </div>
          )}
          <p className="px-4 pb-4 text-xs text-muted-foreground">
            JPEG, PNG or WebP · under {MAX_IMAGE_MB} MB · at least 600 px on each side. Uploads
            remain in private storage.
          </p>
        </Panel>
      )}
      <div className="flex gap-1 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "whitespace-nowrap rounded-sm px-3 py-1.5 text-xs capitalize",
              tab === t
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-secondary",
            )}
          >
            {t}
          </button>
        ))}
      </div>
      <Panel title={`${data?.length ?? 0} files`}>
        {isError ? (
          <AdminState
            icon="alert"
            title="Couldn't load media"
            body="Check your connection and try again."
          >
            <button className={adminBtnGhost} onClick={() => void refetch()}>
              Retry
            </button>
          </AdminState>
        ) : isLoading ? (
          <p className="p-5 text-sm text-muted-foreground">Loading…</p>
        ) : !data?.length ? (
          <p className="p-10 text-center text-sm text-muted-foreground">No files here yet.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {data.map((f) => (
              <li key={f.url} className="overflow-hidden rounded-sm border border-border">
                <button
                  onClick={() => setPreview(f)}
                  className="block aspect-square w-full bg-secondary"
                  aria-label={`Preview ${f.name}`}
                >
                  {f.preview && (
                    <img
                      src={f.preview}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover"
                      onLoad={(e) => {
                        const i = e.currentTarget;
                        setDims((d) =>
                          d[f.url] ? d : { ...d, [f.url]: `${i.naturalWidth}×${i.naturalHeight}` },
                        );
                      }}
                    />
                  )}
                </button>
                <div className="space-y-1 p-2 text-xs">
                  <p className="truncate font-medium" title={f.path}>
                    {f.name}
                  </p>
                  <p className="text-muted-foreground">
                    {f.bucket} · {(f.type.split("/")[1] ?? "").toUpperCase()} · {size(f.size)}
                  </p>
                  <p className="text-muted-foreground">
                    {dims[f.url] ?? "—"} · {f.created ? formatDate(f.created) : "—"}
                  </p>
                  <div className="flex gap-1 pt-1">
                    <button
                      onClick={() => setPreview(f)}
                      className="p-1 text-muted-foreground hover:text-foreground"
                      aria-label="Preview"
                      title="Preview"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => copy(f)}
                      className="p-1 text-muted-foreground hover:text-foreground"
                      aria-label="Copy reference"
                      title="Copy reference"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    {canDelete && (
                      <button
                        onClick={() => askDelete(f)}
                        disabled={busy === f.url}
                        className="ml-auto p-1 text-muted-foreground hover:text-destructive"
                        aria-label="Delete"
                        title="Delete"
                      >
                        {busy === f.url ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-3xl font-sans">
          <DialogHeader>
            <DialogTitle className="truncate font-sans text-base">{preview?.name}</DialogTitle>
          </DialogHeader>
          {preview?.preview && (
            <img src={preview.preview} alt="" className="max-h-[70vh] w-full object-contain" />
          )}
          <button className={adminBtnGhost} onClick={() => preview && copy(preview)}>
            <Copy className="h-3.5 w-3.5" />
            Copy reference
          </button>
        </DialogContent>
      </Dialog>

      <Confirm
        open={!!del}
        onOpenChange={(o) => !o && setDel(null)}
        destructive
        confirmLabel={del?.refs.length ? "In use" : "Delete"}
        confirmDisabled={!!del?.refs.length}
        title="Delete this image?"
        body={
          del?.refs.length ? (
            <div className="space-y-2">
              <p className="font-medium text-destructive">
                This image is referenced and cannot be deleted yet.
              </p>
              <ul className="list-disc pl-5">
                {del.refs.slice(0, 6).map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
              <p>Remove these references first, then return to delete the unused file.</p>
            </div>
          ) : (
            "This permanently removes the file. This can't be undone."
          )
        }
        onConfirm={doDelete}
      />
    </div>
  );
}
