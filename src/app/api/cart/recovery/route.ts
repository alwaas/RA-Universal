import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AbandonedCartService } from "@/lib/services/abandonedCart.service";
import { requireAdminSession } from "@/lib/auth/rbac";
import { enforceRateLimit } from "@/lib/security/rateLimiter";

export const dynamic = "force-dynamic";

const recoverySchema = z.object({
  contact: z.string().trim().min(5, "Email or 10-digit mobile number required").max(160),
  customerName: z.string().trim().max(120).optional().nullable(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        sku: z.string().optional(),
        title: z.string().min(1),
        slug: z.string().min(1),
        imageUrl: z.string().default(""),
        colorName: z.string().optional(),
        mrp: z.number().nonnegative(),
        sellingPrice: z.number().positive(),
        quantity: z.number().int().positive(),
      })
    )
    .min(1, "Bag cannot be empty"),
});

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token");
  if (token) {
    const found = AbandonedCartService.getByToken(token);
    if (!found) {
      return NextResponse.json(
        { success: false, error: { message: "Saved bag link was not found or expired." } },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, data: found });
  }

  const auth = await requireAdminSession(request);
  if (auth instanceof NextResponse) return auth;

  return NextResponse.json({
    success: true,
    data: AbandonedCartService.getSummary(),
  });
}

export async function POST(request: NextRequest) {
  const limited = enforceRateLimit(request, "cart_recovery_save", 15, 15 * 60 * 1000);
  if (limited) return limited;

  try {
    const body = await request.json();
    const parsed = recoverySchema.parse(body);

    const result = AbandonedCartService.saveSnapshot({
      contact: parsed.contact,
      customerName: parsed.customerName,
      items: parsed.items,
    });

    if (!result.ok || !result.record) {
      return NextResponse.json(
        { success: false, error: { message: result.message } },
        { status: 422 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: result.record,
        recoveryPath: `/cart?recover=${result.record.recoveryToken}`,
        message: result.message,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: { message: err.issues[0]?.message || "Invalid cart payload" } },
        { status: 422 }
      );
    }
    return NextResponse.json(
      { success: false, error: { message: "Failed to save bag reminder" } },
      { status: 500 }
    );
  }
}
