import { z } from "zod";

export const initiateCheckoutSchema = z.object({
  productId: z.string().uuid(),
  productSlug: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  customerName: z.string().trim().min(1).max(120),
  customerEmail: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((email) => email.toLowerCase()),
  customerPhone: z
    .string()
    .trim()
    .regex(/^[0-9]{10,15}$/),
});

export type InitiateCheckoutInput = z.infer<typeof initiateCheckoutSchema>;
