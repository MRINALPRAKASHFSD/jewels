import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type RecoveryMocks = {
  navigate: ReturnType<typeof vi.fn>;
  saveProduct: ReturnType<typeof vi.fn>;
  invalidateQueries: ReturnType<typeof vi.fn>;
  toastError: ReturnType<typeof vi.fn>;
};
type RecoveryGlobal = typeof globalThis & {
  __productFormRecoveryMocks?: RecoveryMocks;
  Bun?: { version?: string };
};

vi.mock("@tanstack/react-router", () => {
  const root = globalThis as RecoveryGlobal;
  const mocks = (root.__productFormRecoveryMocks ??= {
    navigate: vi.fn(),
    saveProduct: vi.fn(),
    invalidateQueries: vi.fn(),
    toastError: vi.fn(),
  });
  return {
    Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
    useNavigate: () => mocks.navigate,
  };
});

vi.mock("@tanstack/react-query", () => {
  const mocks = (globalThis as RecoveryGlobal).__productFormRecoveryMocks!;
  return {
    useQuery: () => ({ data: { categories: [], collections: [] } }),
    useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }),
  };
});

vi.mock("sonner", () => {
  const mocks = (globalThis as RecoveryGlobal).__productFormRecoveryMocks!;
  return { toast: { error: mocks.toastError, success: vi.fn() } };
});

vi.mock("@/components/admin/AdminUI", () => ({
  AdminPageHeader: ({ title, actions }: { title: string; actions: React.ReactNode }) => (
    <header>
      <h1>{title}</h1>
      {actions}
    </header>
  ),
  StatusBadge: ({ status }: { status: string }) => <span>{status}</span>,
  adminBtn: "button",
  adminBtnGhost: "button-ghost",
}));

vi.mock("@/components/admin/cms-ui", () => ({
  Check: () => null,
  Confirm: ({
    open,
    confirmLabel,
    onConfirm,
  }: {
    open: boolean;
    confirmLabel: string;
    onConfirm: () => void;
  }) =>
    open ? (
      <button type="button" onClick={onConfirm}>
        Confirm {confirmLabel}
      </button>
    ) : null,
  Field: ({ label, children }: { label: string; children: (id: string) => React.ReactNode }) => (
    <div>
      <span>{label}</span>
      {children(label)}
    </div>
  ),
  FormSection: ({ children }: { children: React.ReactNode }) => <section>{children}</section>,
  inputCls: "",
  useUnsavedGuard: vi.fn(),
}));

vi.mock("@/components/admin/ImageManager", () => ({ ImageManager: () => null }));
vi.mock("@/lib/admin/use-admin", () => ({ useAdminUser: () => ({ role: "admin" }) }));

vi.mock("@/lib/admin/cms", () => {
  const mocks = (globalThis as RecoveryGlobal).__productFormRecoveryMocks!;
  return {
    emptyProduct: {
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
    },
    fetchLookups: vi.fn(async () => ({ categories: [], collections: [] })),
    ProductSaveRecoveryError: class ProductSaveRecoveryError extends Error {
      constructor(
        readonly productId: string,
        message: string,
      ) {
        super(message);
        this.name = "ProductSaveRecoveryError";
      }
    },
    validateProduct: vi.fn(() => ({})),
    slugTaken: vi.fn(async () => false),
    saveProduct: mocks.saveProduct,
    slugify: (value: string) => value.toLowerCase().replace(/\s+/g, "-"),
    SLUG_RE: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
  };
});

import { ProductForm } from "@/components/admin/ProductForm";
import { ProductSaveRecoveryError } from "@/lib/admin/cms";

const mocks = (globalThis as RecoveryGlobal).__productFormRecoveryMocks!;

describe("ProductForm save recovery", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.invalidateQueries.mockResolvedValue(undefined);
  });

  afterEach(() => cleanup());

  afterAll(async () => {
    if (!(globalThis as RecoveryGlobal).Bun) return;
    const bunTest = (await Function("return import('bun:test')")()) as {
      mock: { restore: () => void };
    };
    bunTest.mock.restore();
    delete (globalThis as RecoveryGlobal).__productFormRecoveryMocks;
  });

  it("routes an upload-failed new product to its saved draft for recovery", async () => {
    mocks.saveProduct.mockRejectedValueOnce(
      new ProductSaveRecoveryError(
        "saved-draft-42",
        "The product was saved as a draft, but its images could not all be saved. Continue editing the draft and retry the image changes.",
      ),
    );

    render(<ProductForm id={null} />);

    fireEvent.click(screen.getAllByRole("button", { name: "Publish" })[0]!);
    fireEvent.click(screen.getByRole("button", { name: "Confirm Publish" }));

    await waitFor(() => {
      expect(mocks.navigate).toHaveBeenCalledWith({
        to: "/admin/products/$id/edit",
        params: { id: "saved-draft-42" },
        replace: true,
      });
    });
    expect(mocks.toastError).toHaveBeenCalledWith(expect.stringContaining("saved as a draft"));
    expect(mocks.saveProduct).toHaveBeenCalledOnce();
    expect(mocks.invalidateQueries).toHaveBeenCalledWith({ queryKey: ["admin"] });
  });
});
