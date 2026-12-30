import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAuthSession } from "@/lib/auth/rbac";
import { AuthService } from "@/lib/services/auth.service";

export const dynamic = "force-dynamic";

const rotateSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(6, "New password must be at least 6 characters"),
});

export async function POST(request: NextRequest) {
  const authResult = await requireAuthSession(request);
  if (authResult instanceof NextResponse) return authResult;

  try {
    const body = await request.json();
    const { currentPassword, newPassword } = rotateSchema.parse(body);

    await AuthService.rotatePassword(authResult.user.userId, currentPassword, newPassword);

    return NextResponse.json({
      success: true,
      message: "Your password has been updated securely.",
    });
  } catch (err: any) {
    if (err.name === "ZodError") {
      return NextResponse.json(
        {
          success: false,
          error: { message: err.errors?.[0]?.message || "Invalid password format" },
        },
        { status: 422 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: { message: err.message || "Failed to update password" },
      },
      { status: 400 }
    );
  }
}
