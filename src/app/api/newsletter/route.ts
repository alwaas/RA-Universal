import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { NewsletterService } from "@/lib/services/newsletter.service";
import { enforceRateLimit } from "@/lib/security/rateLimiter";

export const dynamic = "force-dynamic";

const subscribeSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").max(160),
  name: z.string().trim().max(100).optional().nullable(),
  segment: z.enum(["retail", "wholesale"]).optional().default("retail"),
  source: z.string().trim().max(64).optional().default("footer"),
});

export async function POST(request: NextRequest) {
  const limited = enforceRateLimit(request, "newsletter_subscribe", 10, 15 * 60 * 1000);
  if (limited) return limited;

  try {
    const body = await request.json();
    const parsed = subscribeSchema.parse(body);

    const { subscriber, alreadySubscribed } = NewsletterService.subscribe({
      email: parsed.email,
      name: parsed.name,
      segment: parsed.segment,
      source: parsed.source,
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          id: subscriber.id,
          email: subscriber.email,
          segment: subscriber.segment,
          status: subscriber.status,
          alreadySubscribed,
        },
        message: alreadySubscribed
          ? `${subscriber.email} is already subscribed to ${subscriber.segment} updates.`
          : `Subscribed ${subscriber.email} (${subscriber.segment} alerts). You can unsubscribe anytime.`,
      },
      { status: alreadySubscribed ? 200 : 201 }
    );
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: err.issues[0]?.message || "Invalid email address",
          },
        },
        { status: 422 }
      );
    }
    const message = err instanceof Error ? err.message : "Failed to subscribe";
    return NextResponse.json(
      { success: false, error: { code: "NEWSLETTER_ERROR", message } },
      { status: 500 }
    );
  }
}
