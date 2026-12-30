import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/rbac";
import { OrderService } from "@/lib/services/order.service";
import { AuditService } from "@/lib/services/audit.service";

export const dynamic = "force-dynamic";

const updateOrderSchema = z.object({
  orderStatus: z.enum(["pending", "confirmed", "packed", "shipped", "delivered", "cancelled"]).optional(),
  paymentStatus: z.enum(["pending", "pending_whatsapp", "paid", "cod", "failed", "refunded"]).optional(),
  trackingCourier: z.string().optional(),
  trackingNumber: z.string().optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdminSession(request);
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await request.json();
    const validated = updateOrderSchema.parse(body);

    const success = await OrderService.updateOrderStatus(
      params.id,
      validated.orderStatus,
      validated.paymentStatus,
      validated.trackingCourier,
      validated.trackingNumber
    );

    if (!success) {
      return NextResponse.json(
        { success: false, error: { code: "ORDER_NOT_FOUND", message: "Order not found" } },
        { status: 404 }
      );
    }

    await AuditService.record({
      action:
        validated.orderStatus === "cancelled"
          ? "ORDER_CANCELLED_STOCK_RESTORED"
          : validated.trackingNumber
          ? "ORDER_TRACKING_UPDATED"
          : "ORDER_STATUS_UPDATED",
      actorId: auth.user.userId,
      actorName: auth.user.fullName,
      actorRole: auth.user.role,
      targetType: "order",
      targetId: params.id,
      summary: [
        validated.orderStatus ? `status=${validated.orderStatus}` : null,
        validated.paymentStatus ? `payment=${validated.paymentStatus}` : null,
        validated.trackingNumber ? `awb=${validated.trackingNumber}` : null,
      ]
        .filter(Boolean)
        .join(", "),
    });

    return NextResponse.json({ success: true, data: { status: "updated" } });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: { code: "ORDER_UPDATE_FAILED", message: err.message || "Failed to update order" } },
      { status: 500 }
    );
  }
}
