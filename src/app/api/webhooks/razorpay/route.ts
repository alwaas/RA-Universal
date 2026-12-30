import { NextResponse, type NextRequest } from "next/server";
import { PaymentService } from "@/lib/services/payment.service";
import { OrderService } from "@/lib/services/order.service";
import { AuditService } from "@/lib/services/audit.service";

export const dynamic = "force-dynamic";

interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        notes?: { receipt?: string; orderNumber?: string };
      };
    };
    order?: {
      entity?: {
        id?: string;
        receipt?: string;
      };
    };
    refund?: {
      entity?: {
        id?: string;
        payment_id?: string;
        notes?: { orderNumber?: string };
      };
    };
  };
}

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature") || "";

    const isValid = PaymentService.verifyWebhookSignature(rawBody, signature);
    if (!isValid) {
      return NextResponse.json({ status: "invalid_signature" }, { status: 400 });
    }

    const parsed = JSON.parse(rawBody) as RazorpayWebhookPayload;
    const eventType = parsed.event || "unknown";

    const paymentEntity = parsed.payload?.payment?.entity;
    const orderEntity = parsed.payload?.order?.entity;
    const refundEntity = parsed.payload?.refund?.entity;

    const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id;
    const razorpayPaymentId = paymentEntity?.id || refundEntity?.payment_id;
    const receipt =
      orderEntity?.receipt ||
      paymentEntity?.notes?.orderNumber ||
      paymentEntity?.notes?.receipt ||
      refundEntity?.notes?.orderNumber;

    const result = await OrderService.reconcileWebhookEvent({
      eventType,
      razorpayOrderId,
      razorpayPaymentId,
      receipt,
    });

    if (result.handled && result.order) {
      await AuditService.record({
        action: "RAZORPAY_WEBHOOK_PROCESSED",
        actorId: "razorpay-webhook",
        actorName: "Razorpay Webhook",
        actorRole: "system",
        targetType: "order",
        targetId: result.order.orderNumber,
        summary: `Webhook ${eventType} -> ${result.action} (${razorpayPaymentId || razorpayOrderId || "N/A"})`,
      });
    }

    return NextResponse.json({
      status: "ok",
      event: eventType,
      action: result.action,
      orderNumber: result.order?.orderNumber || null,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Webhook processing error";
    return NextResponse.json(
      { status: "error", message },
      { status: 500 }
    );
  }
}
