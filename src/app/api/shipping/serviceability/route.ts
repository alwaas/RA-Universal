import { NextResponse, type NextRequest } from "next/server";
import { ShippingService } from "@/lib/services/shipping.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const pincode = searchParams.get("pincode") || "";
    const cartTotal = Number(searchParams.get("cartTotal") || 0);

    const result = await ShippingService.checkServiceability(pincode, cartTotal);
    return NextResponse.json({ success: true, data: result });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INVALID_PINCODE",
          message: err?.message || "Unable to verify delivery serviceability for this PIN code.",
        },
      },
      { status: 400 }
    );
  }
}
