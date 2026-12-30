import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/rbac";
import { OfferService } from "@/lib/services/offer.service";
import { AuditService } from "@/lib/services/audit.service";

const updateOfferSchema = z.object({
  title: z.string().trim().min(3, "Offer headline must be at least 3 characters").max(160).optional(),
  description: z.string().trim().min(5, "Offer description must be at least 5 characters").max(500).optional(),
  couponCode: z.string().trim().min(2, "Coupon code required").max(40).optional(),
  bannerImageUrl: z.string().trim().max(500).nullable().optional(),
  isPopupActive: z.boolean().optional(),
});

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const authResult = await requireAdminSession(request);
  if (authResult instanceof NextResponse) {
    return authResult;
  }

  try {
    const body = await request.json();
    const isActive = Boolean(body.isPopupActive);

    await OfferService.setPopupActive(params.id, isActive);

    await AuditService.record({
      action: "OFFER_UPDATED",
      actorId: authResult.user.userId,
      actorName: authResult.user.fullName || authResult.user.phone || "Admin",
      actorRole: authResult.user.role,
      targetType: "settings",
      targetId: params.id,
      summary: `Welcome offer popup ${isActive ? "activated" : "deactivated"}`,
    });

    return NextResponse.json({
      success: true,
      data: { message: `Offer popup ${isActive ? "activated" : "deactivated"} successfully` },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update offer popup status";
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "OFFER_UPDATE_FAILED",
          message,
        },
      },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const authResult = await requireAdminSession(request);
  if (authResult instanceof NextResponse) {
    return authResult;
  }

  try {
    const body = await request.json();
    const parsed = updateOfferSchema.parse(body);

    const updated = await OfferService.updateOffer(params.id, parsed);

    await AuditService.record({
      action: "OFFER_UPDATED",
      actorId: authResult.user.userId,
      actorName: authResult.user.fullName || authResult.user.phone || "Admin",
      actorRole: authResult.user.role,
      targetType: "settings",
      targetId: updated.id,
      summary: `Updated popup offer "${updated.title}" (Code: ${updated.couponCode})`,
    });

    return NextResponse.json({
      success: true,
      data: updated,
    });
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: err.issues[0]?.message || "Invalid offer update payload",
          },
        },
        { status: 422 }
      );
    }
    const message = err instanceof Error ? err.message : "Failed to update offer popup";
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "OFFER_UPDATE_FAILED",
          message,
        },
      },
      { status: 500 }
    );
  }
}
