import { NextResponse, type NextRequest } from "next/server";
import { requireAuthSession } from "@/lib/auth/rbac";
import { QuotationService } from "@/lib/services/quotation.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authResult = await requireAuthSession(request);
  if (authResult instanceof NextResponse) return authResult;

  try {
    const allQuotes = await QuotationService.getAll();
    const userPhone10 = (authResult.user.phone || "").replace(/\D/g, "").slice(-10);
    const userEmail = (authResult.user.email || "").trim().toLowerCase();

    const matched = allQuotes.filter((q) => {
      const qPhone10 = (q.phone || "").replace(/\D/g, "").slice(-10);
      if (userPhone10 && qPhone10 === userPhone10) return true;
      if (userEmail && q.email && q.email.trim().toLowerCase() === userEmail) return true;
      return false;
    });

    return NextResponse.json({ success: true, data: matched });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: { message: err?.message || "Failed to fetch customer quotations" } },
      { status: 500 }
    );
  }
}
