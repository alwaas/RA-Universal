import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AuthService } from "@/lib/services/auth.service";
import { enforceRateLimit } from "@/lib/security/rateLimiter";

export const dynamic = "force-dynamic";

const initiateSchema = z.object({
  action: z.literal("initiate"),
  identifier: z.string().trim().min(3, "Phone or email is required"),
  registeredPhone: z.string().trim().min(10, "10-digit registered mobile number is required"),
});

const completeSchema = z.object({
  action: z.literal("complete"),
  resetToken: z.string().min(10),
  newPassword: z.string().min(6, "New password must be at least 6 characters"),
});

export async function POST(request: NextRequest) {
  const limited = enforceRateLimit(request, "auth_reset_password", 8, 15 * 60 * 1000);
  if (limited) return limited;

  try {
    const body = await request.json();

    if (body?.action === "initiate") {
      const parsed = initiateSchema.parse(body);
      const challenge = await AuthService.initiatePasswordReset(
        parsed.identifier,
        parsed.registeredPhone
      );
      return NextResponse.json({ success: true, data: challenge });
    }

    if (body?.action === "complete") {
      const parsed = completeSchema.parse(body);
      await AuthService.completePasswordReset(parsed.resetToken, parsed.newPassword);
      return NextResponse.json({
        success: true,
        message: "Password updated successfully. You may now sign in.",
      });
    }

    return NextResponse.json(
      { success: false, error: { message: "Unsupported password reset action." } },
      { status: 400 }
    );
  } catch (err: any) {
    if (err.name === "ZodError") {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: err.errors?.[0]?.message || "Invalid input fields.",
          },
        },
        { status: 422 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: {
          code: "PASSWORD_RESET_FAILED",
          message: err.message || "Unable to complete password recovery.",
        },
      },
      { status: 400 }
    );
  }
}
