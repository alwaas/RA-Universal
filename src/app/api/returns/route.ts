import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ReturnsService } from "@/lib/services/returns.service";
import { OrderService } from "@/lib/services/order.service";
import { AuditService } from "@/lib/services/audit.service";
import { requireAdminSession, requireAuthSession } from "@/lib/auth/rbac";
import { enforceRateLimit } from "@/lib/security/rateLimiter";
import type { ReturnReason } from "@/types";

export const dynamic = "force-dynamic";

function normalizeReason(raw: string): ReturnReason {
  if (raw === "incorrect_item_sent") return "wrong_item";
  if (raw === "color_mismatch") return "color_variance";
  if (
    raw === "damaged_in_transit" ||
    raw === "defective_weave" ||
    raw === "wrong_item" ||
    raw === "color_variance"
  ) {
    return raw;
  }
  return "other";
}

const createReturnSchema = z.object({
  orderNumber: z.string().trim().min(4, "Valid Order Number is required").max(40),
  customerName: z.string().trim().min(2, "Customer name is required").max(120),
  customerPhone: z.string().trim().min(10, "10-digit phone number is required").max(20),
  reason: z.string().trim().min(2).max(50),
  resolution: z.enum(["replacement", "refund"]),
  comments: z.string().trim().max(1000).optional().default(""),
  imageUrl: z.string().trim().max(500).optional().nullable(),
});

const patchReturnSchema = z.object({
  id: z.string().trim().min(1, "Return ID is required"),
  status: z.enum(["pending", "approved", "pickup_scheduled", "refunded", "rejected"]),
  adminNotes: z.string().trim().max(500).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const orderNumber = searchParams.get("orderNumber");

    if (orderNumber) {
      const auth = await requireAuthSession(req);
      if (auth instanceof NextResponse) return auth;

      if (auth.user.role !== "admin") {
        const order = await OrderService.getOrderByNumber(orderNumber);
        if (!order) {
          return NextResponse.json({ success: true, data: [] });
        }
        const cleanUserPhone = auth.user.phone?.replace(/[^0-9]/g, "").slice(-10);
        const cleanOrderPhone = order.customerPhone.replace(/[^0-9]/g, "").slice(-10);
        const isOwner =
          (auth.user.userId && order.userId === auth.user.userId) ||
          (cleanUserPhone && cleanOrderPhone === cleanUserPhone) ||
          (auth.user.email &&
            order.customerEmail &&
            order.customerEmail.toLowerCase() === auth.user.email.toLowerCase());

        if (!isOwner) {
          return NextResponse.json(
            { success: false, error: { message: "Forbidden: cannot view another customer's return tickets." } },
            { status: 403 }
          );
        }
      }

      const returns = await ReturnsService.getByOrderNumber(orderNumber);
      return NextResponse.json({ success: true, data: returns });
    }

    const auth = await requireAdminSession(req);
    if (auth instanceof NextResponse) return auth;

    const allReturns = await ReturnsService.getAll();
    return NextResponse.json({ success: true, data: allReturns });
  } catch (error) {
    console.error("[ReturnsAPI] Failed to get returns:", error);
    return NextResponse.json(
      { success: false, error: { message: "Failed to retrieve return requests" } },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, "return_request_create", 8, 15 * 60 * 1000);
  if (limited) return limited;

  try {
    const body = await req.json();
    const parsed = createReturnSchema.parse(body);

    const linkedOrder = await OrderService.getOrderByNumber(parsed.orderNumber);
    if (!linkedOrder) {
      return NextResponse.json(
        {
          success: false,
          error: { message: `Order #${parsed.orderNumber.toUpperCase()} was not found.` },
        },
        { status: 404 }
      );
    }

    const cleanSubmittedPhone = parsed.customerPhone.replace(/[^0-9]/g, "").slice(-10);
    const cleanOrderPhone = linkedOrder.customerPhone.replace(/[^0-9]/g, "").slice(-10);
    if (!cleanSubmittedPhone || cleanSubmittedPhone !== cleanOrderPhone) {
      return NextResponse.json(
        {
          success: false,
          error: { message: "Submitted phone number does not match the registered order contact." },
        },
        { status: 403 }
      );
    }

    if (linkedOrder.orderStatus === "cancelled") {
      return NextResponse.json(
        {
          success: false,
          error: { message: "Cancelled orders are not eligible for doorstep return pickup." },
        },
        { status: 409 }
      );
    }

    const returnRequest = await ReturnsService.create({
      orderNumber: linkedOrder.orderNumber,
      customerName: parsed.customerName,
      customerPhone: cleanSubmittedPhone,
      reason: normalizeReason(parsed.reason),
      resolution: parsed.resolution,
      comments: parsed.comments || "",
      imageUrl: parsed.imageUrl || undefined,
    });

    return NextResponse.json({ success: true, data: returnRequest }, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: { message: error.issues[0]?.message || "Invalid return details." },
        },
        { status: 422 }
      );
    }
    console.error("[ReturnsAPI] Failed to create return request:", error);
    return NextResponse.json(
      { success: false, error: { message: "Failed to initiate return request" } },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdminSession(req);
    if (auth instanceof NextResponse) return auth;

    const body = await req.json();
    const parsed = patchReturnSchema.parse(body);

    const existing = await ReturnsService.getById(parsed.id);
    const updated = await ReturnsService.updateStatus(
      parsed.id,
      parsed.status,
      parsed.adminNotes
    );
    if (!updated) {
      return NextResponse.json(
        { success: false, error: { message: "Return request not found" } },
        { status: 404 }
      );
    }

    await AuditService.record({
      action: "RETURN_STATUS_UPDATED",
      actorId: auth.user.userId,
      actorName: auth.user.fullName || auth.user.phone || "Admin",
      actorRole: auth.user.role,
      targetType: "order",
      targetId: existing?.orderNumber || parsed.id,
      summary:
        parsed.status === "refunded" && existing?.resolution === "refund"
          ? `Return ${parsed.id} marked refunded & linked order payment synced to refunded`
          : `Return ${parsed.id} status changed to ${parsed.status}`,
    });

    return NextResponse.json({
      success: true,
      data: { id: parsed.id, status: parsed.status, adminNotes: parsed.adminNotes },
    });
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: { message: error.issues[0]?.message || "Invalid update payload." } },
        { status: 422 }
      );
    }
    console.error("[ReturnsAPI] Failed to update return request:", error);
    return NextResponse.json(
      { success: false, error: { message: "Failed to update return request" } },
      { status: 500 }
    );
  }
}
