import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAuthSession } from "@/lib/auth/rbac";
import { OrderService } from "@/lib/services/order.service";
import { AuditService } from "@/lib/services/audit.service";
import { enforceRateLimit } from "@/lib/security/rateLimiter";

export const dynamic = "force-dynamic";

const cancelSchema = z.object({
  reason: z.string().trim().max(250).optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const limited = enforceRateLimit(request, "customer_order_cancel", 10, 10 * 60 * 1000);
  if (limited) return limited;

  const authResult = await requireAuthSession(request);
  if (authResult instanceof NextResponse) return authResult;

  try {
    let reason: string | undefined;
    try {
      const body = await request.json();
      reason = cancelSchema.parse(body).reason;
    } catch {
      reason = undefined;
    }

    const result = await OrderService.cancelCustomerOrder(
      params.id,
      {
        userId: authResult.user.userId,
        phone: authResult.user.phone,
        email: authResult.user.email,
      },
      reason
    );

    if (!result.ok) {
      return NextResponse.json(
        { success: false, error: { message: result.message } },
        { status: result.status }
      );
    }

    await AuditService.record({
      action: "CUSTOMER_ORDER_CANCELLED",
      actorId: authResult.user.userId,
      actorName: authResult.user.fullName || authResult.user.phone || "Customer",
      actorRole: authResult.user.role,
      targetType: "order",
      targetId: result.order?.orderNumber || params.id,
      summary: reason
        ? `Customer cancelled unshipped order (${reason}); stock restored`
        : "Customer cancelled unshipped order; stock restored",
    });

    return NextResponse.json({
      success: true,
      data: result.order,
      message: result.message,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: { message: err?.message || "Failed to cancel order" },
      },
      { status: 500 }
    );
  }
}
