import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ProductService } from "@/lib/services/product.service";
import { ReviewService } from "@/lib/services/review.service";
import { verifyJwtSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { enforceRateLimit } from "@/lib/security/rateLimiter";

export const dynamic = "force-dynamic";

const createReviewSchema = z.object({
  customerName: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(150).optional(),
  comment: z.string().trim().min(5, "Comment must be at least 5 characters").max(1000),
});

export async function GET(
  request: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const product = await ProductService.getProductBySlug(params.slug);
    if (!product) {
      return NextResponse.json(
        { success: false, error: { message: "Product not found" } },
        { status: 404 }
      );
    }

    const reviews = await ReviewService.getByProductId(product.id);
    return NextResponse.json({ success: true, data: reviews });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load reviews";
    return NextResponse.json(
      { success: false, error: { message } },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { slug: string } }
) {
  const limited = enforceRateLimit(request, "review_submit", 6, 15 * 60 * 1000);
  if (limited) return limited;

  try {
    const product = await ProductService.getProductBySlug(params.slug);
    if (!product) {
      return NextResponse.json(
        { success: false, error: { message: "Product not found" } },
        { status: 404 }
      );
    }

    const body = await request.json();
    const data = createReviewSchema.parse(body);

    const cookieToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const sessionUser = cookieToken ? await verifyJwtSession(cookieToken) : null;

    const isVerifiedPurchase = sessionUser
      ? await ReviewService.hasCustomerPurchasedProduct(product.id, {
          userId: sessionUser.userId,
          phone: sessionUser.phone,
          email: sessionUser.email,
        })
      : false;

    const newReview = await ReviewService.create({
      productId: product.id,
      userId: sessionUser?.userId,
      customerName: data.customerName,
      rating: data.rating,
      title: data.title,
      comment: data.comment,
      isVerifiedPurchase,
    });

    return NextResponse.json({ success: true, data: newReview }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: { message: err.issues[0]?.message || "Invalid review submission" },
        },
        { status: 422 }
      );
    }
    const message = err instanceof Error ? err.message : "Invalid review submission";
    return NextResponse.json(
      { success: false, error: { message } },
      { status: 400 }
    );
  }
}
