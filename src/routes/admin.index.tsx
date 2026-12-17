import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import {
  AdminPageHeader,
  AdminState,
  DataTable,
  Panel,
  StatCard,
  StatusBadge,
  adminBtn,
  adminBtnGhost,
  adminLink,
} from "@/components/admin/AdminUI";
import {
  dashboardStats,
  enquiriesList,
  formatDate,
  formatPrice,
  productsList,
  SOURCE_LABEL,
} from "@/lib/admin/data";
import { recentActivity } from "@/lib/admin/cms";
import { useAdminUser } from "@/lib/admin/use-admin";
import { can } from "@/lib/admin/permissions";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Dashboard — Atharava Admin" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: Dashboard,
});

const pad = (n: number) => String(n).padStart(2, "0");

function Dashboard() {
  const user = useAdminUser();
  const navigate = useNavigate();
  const stats = useQuery(dashboardStats());
  const enquiries = useQuery(enquiriesList(6));
  const products = useQuery(productsList(6));
  const activity = useQuery({
    queryKey: ["admin", "recent-activity"],
    queryFn: () => recentActivity(8),
    enabled: user.role === "admin",
  });
  const s = stats.data;
  const v = (n?: number) =>
    stats.isLoading ? (
      <span className="inline-block h-7 w-12 animate-pulse rounded bg-muted" />
    ) : (
      pad(n ?? 0)
    );

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={`Welcome, ${user.name}`}
        description="Overview of your catalogue and client activity."
        actions={
          <>
            {can(user.role, "products", "create") && (
              <Link to="/admin/products/new" className={adminBtn}>
                <Plus className="h-3.5 w-3.5" />
                Add Product
              </Link>
            )}
            {can(user.role, "collections", "create") && (
              <Link to="/admin/collections/new" className={adminBtnGhost}>
                <Plus className="h-3.5 w-3.5" />
                Add Collection
              </Link>
            )}
            {can(user.role, "media", "upload") && (
              <Link to="/admin/media" className={adminBtnGhost}>
                <Plus className="h-3.5 w-3.5" />
                Upload Media
              </Link>
            )}
            <Link to="/admin/enquiries" className={adminBtnGhost}>
              View Enquiries
            </Link>
          </>
        }
      />

      {stats.isError ? (
        <Panel title="Overview">
          <AdminState
            icon="alert"
            title="Couldn't load figures"
            body="Check your connection and try again."
          >
            <button className={adminBtnGhost} onClick={() => void stats.refetch()}>
              Retry
            </button>
          </AdminState>
        </Panel>
      ) : (
        <div className="grid grid-cols-2 rounded-sm border border-border bg-card md:grid-cols-3 xl:grid-cols-5">
          <StatCard label="All products" value={v(s?.products)} />
          <StatCard label="Published products" value={v(s?.publishedProducts)} />
          <StatCard label="Draft products" value={v(s?.draftProducts)} />
          <StatCard label="Archived products" value={v(s?.archivedProducts)} />
          <StatCard label="All collections" value={v(s?.collections)} />
          <StatCard label="Published collections" value={v(s?.publishedCollections)} />
          <StatCard label="All enquiries" value={v(s?.enquiries)} />
          <StatCard label="New enquiries" value={v(s?.newEnquiries)} />
          <StatCard
            label="Pending enquiries"
            value={v(s?.pendingEnquiries)}
            hint="New, contacted or interested"
          />
        </div>
      )}

      <Panel
        title="Recent Enquiries"
        action={
          <Link to="/admin/enquiries" className={adminLink}>
            View all
          </Link>
        }
      >
        {enquiries.isError ? (
          <AdminState
            icon="alert"
            title="Couldn't load enquiries"
            body="Check your connection and try again."
          >
            <button className={adminBtnGhost} onClick={() => void enquiries.refetch()}>
              Retry
            </button>
          </AdminState>
        ) : (
          <DataTable
            rows={enquiries.data ?? []}
            rowKey={(r) => r.id}
            empty={
              enquiries.isLoading ? "Loading…" : "No enquiries yet. New ones will appear here."
            }
            onRowClick={(r) => navigate({ to: "/admin/enquiries/$id", params: { id: r.id } })}
            columns={[
              { header: "Name", cell: (r) => <span className="font-medium">{r.name}</span> },
              {
                header: "Product",
                cell: (r) => r.product?.name ?? <span className="text-muted-foreground">—</span>,
                className: "hidden md:table-cell",
              },
              {
                header: "Source",
                cell: (r) => SOURCE_LABEL[r.source] ?? r.source,
                className: "hidden sm:table-cell",
              },
              { header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
              {
                header: "Date",
                cell: (r) => (
                  <span className="text-muted-foreground">{formatDate(r.createdAt)}</span>
                ),
                className: "hidden lg:table-cell",
              },
            ]}
          />
        )}
      </Panel>

      <Panel
        title="Recent catalogue changes"
        action={
          <Link to="/admin/products" className={adminLink}>
            All products
          </Link>
        }
      >
        {products.isError ? (
          <AdminState
            icon="alert"
            title="Couldn't load products"
            body="Check your connection and try again."
          >
            <button className={adminBtnGhost} onClick={() => void products.refetch()}>
              Retry
            </button>
          </AdminState>
        ) : (
          <DataTable
            rows={products.data ?? []}
            rowKey={(r) => r.id}
            empty={products.isLoading ? "Loading…" : "No products yet."}
            onRowClick={(r) => navigate({ to: "/admin/products/$id/edit", params: { id: r.id } })}
            columns={[
              {
                header: "Product",
                cell: (r) => (
                  <div className="flex items-center gap-3">
                    {r.thumbnail ? (
                      <img src={r.thumbnail} alt="" className="h-10 w-8 object-cover" />
                    ) : (
                      <div className="h-10 w-8 bg-secondary" />
                    )}
                    <span className="font-medium">{r.name}</span>
                  </div>
                ),
              },
              {
                header: "Category",
                cell: (r) => r.category ?? "—",
                className: "hidden sm:table-cell",
              },
              {
                header: "Price",
                cell: (r) => <span className="tabular-nums">{formatPrice(r)}</span>,
                className: "hidden md:table-cell",
              },
              { header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
              {
                header: "Updated",
                cell: (r) => (
                  <span className="text-muted-foreground">{formatDate(r.updatedAt)}</span>
                ),
                className: "hidden lg:table-cell",
              },
            ]}
          />
        )}
      </Panel>

      {user.role === "admin" && (
        <Panel title="Recent administrative activity">
          {activity.isError ? (
            <AdminState
              icon="alert"
              title="Activity is unavailable"
              body="Retry to load the audit log."
            >
              <button className={adminBtnGhost} onClick={() => void activity.refetch()}>
                Retry
              </button>
            </AdminState>
          ) : activity.isLoading ? (
            <p className="p-5 text-sm text-muted-foreground">Loading activity…</p>
          ) : activity.data?.length ? (
            <ul className="divide-y divide-border">
              {activity.data.map((entry) => {
                const details = entry.details;
                const name =
                  details && typeof details === "object" && !Array.isArray(details)
                    ? details["name"]
                    : undefined;
                return (
                  <li
                    key={entry.id}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 text-sm"
                  >
                    <span className="font-medium">
                      {entry.action.replaceAll("_", " ").toLowerCase()}
                    </span>
                    <span className="text-muted-foreground">{entry.resource}</span>
                    {typeof name === "string" && (
                      <span className="text-muted-foreground">· {name}</span>
                    )}
                    <span className="ml-auto text-xs text-muted-foreground">
                      {entry.actor_email ?? "Staff"} · {formatDate(entry.created_at)}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="p-5 text-center text-sm text-muted-foreground">
              No recorded activity yet.
            </p>
          )}
        </Panel>
      )}
    </div>
  );
}
