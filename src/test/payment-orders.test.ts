import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  orderInsertResult: {
    data: { id: "123e4567-e89b-12d3-a456-426614174000" },
    error: null as unknown,
  },
  orderItemsInsertResult: { error: null as unknown },
  orderDeleteResult: { error: null as unknown },
  productResult: {
    data: {
      id: "123e4567-e89b-12d3-a456-426614174001",
      slug: "heritage-ring",
      name: "Heritage Ring",
      price: 12500,
      price_on_request: false,
      availability: "in-stock",
      status: "published",
    } as Record<string, unknown> | null,
    error: null as unknown,
  },
  orderInsertValues: null as Record<string, unknown> | null,
  itemsInsertValues: null as unknown,
  cleanupCalled: false,
  rpcResult: { data: "applied", error: null as unknown },
  rpcName: null as string | null,
  rpcValues: null as Record<string, unknown> | null,
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      if (table === "orders") {
        const builder = {
          insert: (value: Record<string, unknown>) => {
            state.orderInsertValues = value;
            return builder;
          },
          select: () => builder,
          single: async () => state.orderInsertResult,
          delete: () => ({
            eq: async () => {
              state.cleanupCalled = true;
              return state.orderDeleteResult;
            },
          }),
        };
        return builder;
      }
      if (table === "order_items") {
        return {
          insert: async (value: unknown) => {
            state.itemsInsertValues = value;
            return state.orderItemsInsertResult;
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
    rpc: async (name: string, args: Record<string, unknown>) => {
      state.rpcName = name;
      state.rpcValues = args;
      return state.rpcResult;
    },
  },
}));

vi.mock("@/lib/catalog.server", () => ({
  publicDb: () => ({
    from: (table: string) => {
      if (table !== "products") throw new Error(`Unexpected table ${table}`);
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: async () => state.productResult,
      };
      return query;
    },
  }),
}));

import { applyCashfreePaymentEvent, createOrder, getProductPrice } from "../lib/payment/orders";

describe("payment order persistence", () => {
  beforeEach(() => {
    state.orderInsertResult = {
      data: { id: "123e4567-e89b-12d3-a456-426614174000" },
      error: null,
    };
    state.orderItemsInsertResult = { error: null };
    state.orderDeleteResult = { error: null };
    state.productResult = {
      data: {
        id: "123e4567-e89b-12d3-a456-426614174001",
        slug: "heritage-ring",
        name: "Heritage Ring",
        price: 12500,
        price_on_request: false,
        availability: "in-stock",
        status: "published",
      },
      error: null,
    };
    state.orderInsertValues = null;
    state.itemsInsertValues = null;
    state.cleanupCalled = false;
    state.rpcResult = { data: "applied", error: null };
    state.rpcName = null;
    state.rpcValues = null;
  });

  it("uses only a published database product and its purchase availability", async () => {
    await expect(
      getProductPrice("123e4567-e89b-12d3-a456-426614174001", "heritage-ring"),
    ).resolves.toEqual({
      id: "123e4567-e89b-12d3-a456-426614174001",
      slug: "heritage-ring",
      name: "Heritage Ring",
      price: 12500,
      availability: "in-stock",
    });
  });

  it("fails closed on database errors, unavailable products, and price-on-request records", async () => {
    state.productResult = { data: null, error: { message: "database details" } };
    await expect(
      getProductPrice("123e4567-e89b-12d3-a456-426614174001", "heritage-ring"),
    ).rejects.toThrow("This product is not available for checkout.");

    state.productResult = {
      data: {
        id: "123e4567-e89b-12d3-a456-426614174001",
        slug: "heritage-ring",
        name: "Heritage Ring",
        price: null,
        price_on_request: true,
        availability: "in-stock",
        status: "published",
      },
      error: null,
    };
    await expect(
      getProductPrice("123e4567-e89b-12d3-a456-426614174001", "heritage-ring"),
    ).rejects.toThrow("This product is not available for checkout.");
  });

  it("rejects a product ID and display slug that refer to different products", async () => {
    await expect(
      getProductPrice("123e4567-e89b-12d3-a456-426614174001", "another-products-slug"),
    ).rejects.toThrow("This product is not available for checkout.");
  });

  it("rejects sold-out products before an order is created", async () => {
    state.productResult.data = {
      id: "123e4567-e89b-12d3-a456-426614174001",
      slug: "heritage-ring",
      name: "Heritage Ring",
      price: 12500,
      price_on_request: false,
      availability: "sold-out",
      status: "published",
    };
    await expect(
      getProductPrice("123e4567-e89b-12d3-a456-426614174001", "heritage-ring"),
    ).rejects.toThrow();
  });

  it("removes an order if writing its required item snapshot fails", async () => {
    state.orderItemsInsertResult = { error: { message: "database failure" } };
    await expect(
      createOrder({
        customerName: "Asha",
        customerEmail: "asha@example.com",
        customerPhone: "9876543210",
        amount: 12500,
        items: [
          {
            productId: "123e4567-e89b-12d3-a456-426614174001",
            productNameSnapshot: "Heritage Ring",
            unitPrice: 12500,
            quantity: 1,
          },
        ],
      }),
    ).rejects.toThrow("Unable to create your order. Please try again.");

    expect(state.orderInsertValues).not.toHaveProperty("customer_user_id");
    expect(state.itemsInsertValues).toBeDefined();
    expect(state.cleanupCalled).toBe(true);
  });

  it("derives new customer ownership only from the verified server context", async () => {
    await createOrder({
      customerUserId: "verified-auth-user-id",
      customerName: "Asha",
      customerEmail: "asha@example.com",
      customerPhone: "9876543210",
      amount: 12500,
      items: [
        {
          productId: "123e4567-e89b-12d3-a456-426614174001",
          productNameSnapshot: "Heritage Ring",
          unitPrice: 12500,
          quantity: 1,
        },
      ],
    });
    expect(state.orderInsertValues?.["customer_user_id"]).toBe("verified-auth-user-id");
  });

  it("records payment events through the single typed atomic database RPC", async () => {
    await expect(
      applyCashfreePaymentEvent({
        orderId: "123e4567-e89b-12d3-a456-426614174000",
        merchantOrderId: "123e4567-e89b-12d3-a456-426614174000",
        orderAmount: 12500,
        orderCurrency: "INR",
        status: "paid",
        paymentAmount: 12500,
        paymentCurrency: "INR",
        gatewayPaymentId: "123456",
        paymentMethod: "upi",
      }),
    ).resolves.toBe("applied");
    expect(state.rpcName).toBe("apply_cashfree_payment_event");
    expect(state.rpcValues).toMatchObject({
      p_event_status: "paid",
      p_order_amount: 12500,
      p_payment_amount: 12500,
      p_payment_currency: "INR",
    });
    expect(state.rpcValues).not.toHaveProperty("p_raw_webhook");
  });
});
