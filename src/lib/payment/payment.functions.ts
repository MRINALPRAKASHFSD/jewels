/** Server functions for guest and authenticated customer checkout. */

import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { optionalSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { initiateCheckoutSchema } from "./checkout-schema";
import { createCheckoutSession } from "./checkout-service";
import { verifyCashfreePaymentForOrder } from "./verification";

/** Price, ownership and return origin are determined by trusted server code. */
export const initiateCheckout = createServerFn({ method: "POST" })
  .middleware([optionalSupabaseAuth])
  .validator((input: unknown) => initiateCheckoutSchema.parse(input))
  .handler(({ data, context }) =>
    createCheckoutSession(data, {
      customerUserId: context?.userId ?? null,
      requestUrl: getRequest()?.url,
    }),
  );

const verifyOrderSchema = z.object({ orderId: z.string().uuid() });

/** Redirect parameters are only a lookup key; payment status is re-verified. */
export const verifyPaymentStatus = createServerFn({ method: "POST" })
  .validator((input: unknown) => verifyOrderSchema.parse(input))
  .handler(({ data }) => verifyCashfreePaymentForOrder(data.orderId));
