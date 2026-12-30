import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { NewsletterService } from "@/lib/services/newsletter.service";
import { enforceRateLimit } from "@/lib/security/rateLimiter";

export const dynamic = "force-dynamic";

const unsubscribeSchema = z.object({
  emailOrToken: z.string().trim().min(3, "Email or unsubscribe token is required").max(160),
});

export async function POST(request: NextRequest) {
  const limited = enforceRateLimit(request, "newsletter_unsubscribe", 15, 15 * 60 * 1000);
  if (limited) return limited;

  try {
    const body = await request.json();
    const { emailOrToken } = unsubscribeSchema.parse(body);
    const result = NewsletterService.unsubscribe(emailOrToken);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: { message: result.message } },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: result.message,
      data: result.subscriber
        ? { email: result.subscriber.email, status: result.subscriber.status }
        : undefined,
    });
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: { message: err.issues[0]?.message || "Invalid request" },
        },
        { status: 422 }
      );
    }
    return NextResponse.json(
      { success: false, error: { message: "Failed to process unsubscribe request" } },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const target =
    request.nextUrl.searchParams.get("token") ||
    request.nextUrl.searchParams.get("email") ||
    "";

  const result = NewsletterService.unsubscribe(target);

  return NextResponse.json(
    {
      success: result.success,
      message: result.message,
    },
    { status: result.success ? 200 : 404 }
  );
}
