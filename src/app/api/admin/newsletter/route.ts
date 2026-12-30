import { NextResponse, type NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth/rbac";
import {
  NewsletterService,
  type NewsletterStatus,
} from "@/lib/services/newsletter.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authResult = await requireAdminSession(request);
  if (authResult instanceof NextResponse) return authResult;

  try {
    const limitParam = Number(request.nextUrl.searchParams.get("limit") || "200");
    const statusParam = request.nextUrl.searchParams.get("status");
    const status: NewsletterStatus | undefined =
      statusParam === "active" || statusParam === "unsubscribed" ? statusParam : undefined;

    const subscribers = NewsletterService.getSubscribers(
      Number.isFinite(limitParam) ? limitParam : 200,
      status
    );
    const stats = NewsletterService.getStats();

    return NextResponse.json({
      success: true,
      data: {
        stats,
        subscribers,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load newsletter subscribers";
    return NextResponse.json(
      { success: false, error: { message } },
      { status: 500 }
    );
  }
}
