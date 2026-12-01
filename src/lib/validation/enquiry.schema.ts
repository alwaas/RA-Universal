import { z } from "zod";

export const enquiryCreateSchema = z.object({
  type: z.enum(["b2b", "whatsapp_order", "general"]).default("b2b"),
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(120),
  businessName: z.string().trim().max(150).optional().or(z.literal("")),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .refine(
      (val) => !val || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(val),
      "Please enter a valid 15-character Indian GSTIN (e.g. 09AAAFR1234A1Z5)"
    )
    .optional()
    .or(z.literal("")),
  phone: z
    .string()
    .trim()
    .transform((val) => val.replace(/^\+?91[\s-]?/, "").replace(/[\s-]/g, ""))
    .refine(
      (val) => /^[6-9]\d{9}$/.test(val),
      "Please enter a valid 10-digit Indian phone number"
    ),
  email: z.string().trim().email("Invalid email address").optional().or(z.literal("")),
  productId: z.string().uuid("Invalid product ID").optional().nullable(),
  itemsSummary: z.string().optional(),
  tradeType: z.string().max(60).optional(),
  productInterest: z.string().max(60).optional(),
  estimatedVolume: z
    .enum(["swatch_kit", "25-49", "50-99", "100+", "50-100", "100-500", "500+"])
    .optional(),
  message: z.string().trim().min(2, "Message or requirements must be provided"),
});

export type EnquiryCreateInput = z.infer<typeof enquiryCreateSchema>;
