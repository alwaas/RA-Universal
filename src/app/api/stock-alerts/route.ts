import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { StockAlertService } from "@/lib/services/stockAlert.service";
import { ProductService } from "@/lib/services/product.service";
import { requireAdminSession } from "@/lib/auth/rbac";
import { enforceRateLimit } from "@/lib/security/rateLimiter";

export const dynamic = "force-dynamic";

const createAlertSchema = z.object({
  productId: z.string().trim().min(1, "Product ID is required"),
  contact: z.string().trim().min(5, "Valid email or 10-digit mobile number is required").max(160),
});

export async function GET(request: NextRequest) {
  const auth = await requireAdminSession(request);
  if (auth instanceof NextResponse) return auth;

  const alerts = StockAlertService.getAll();
  const pendingCounts = StockAlertService.getPendingCountByProduct();

  return NextResponse.json({
    success: true,
    data: {
      alerts,
      pendingCounts,
    },
  });
}

export async function POST(request: NextRequest) {
  const limited = enforceRateLimit(request, "stock_alert_sub", 12, 15 * 60 * 1000);
  if (limited) return limited;

  try {
    const body = await request.json();
    const parsed = createAlertSchema.parse(body);

    const { products } = await ProductService.getProducts({ limit: 500 });
    const product = products.find((p) => p.id === parsed.productId || p.slug === parsed.productId);
    if (!product) {
      return NextResponse.json(
        { success: false, error: { message: "Product not found in catalogue." } },
        { status: 404 }
      );
    }

    const result = StockAlertService.subscribe({
      productId: product.id,
      productSlug: product.slug,
      productTitle: product.title,
      contact: parsed.contact,
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, error: { message: result.message } },
        { status: 422 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: result.alert,
        alreadyRegistered: result.alreadyRegistered,
        message: result.message,
      },
      { status: result.alreadyRegistered ? 200 : 201 }
    );
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: { message: err.issues[0]?.message || "Invalid contact info." } },
        { status: 422 }
      );
    }
    return NextResponse.json(
      { success: false, error: { message: "Failed to register restock alert." } },
      { status: 500 }
    );
  }
}
