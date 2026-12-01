import { NextResponse, type NextRequest } from "next/server";
import { QuotationService } from "@/lib/services/quotation.service";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: { quoteNumber: string } }
) {
  try {
    const quote = await QuotationService.getByNumber(params.quoteNumber);
    if (!quote) {
      return NextResponse.json(
        { success: false, error: { message: "Quotation not found or expired" } },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, data: quote });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: { message: err.message || "Failed to fetch quotation" } },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { quoteNumber: string } }
) {
  try {
    const quote = await QuotationService.getByNumber(params.quoteNumber);
    if (!quote) {
      return NextResponse.json(
        { success: false, error: { message: "Quotation not found" } },
        { status: 404 }
      );
    }

    const body = await request.json();
    const action = body.action; // "accept" | "reject" | "request_revision" | "submit_utr"

    if (action === "accept") {
      const updated = await QuotationService.updateStatus(
        quote.id,
        "accepted",
        "Accepted by wholesale customer online"
      );
      return NextResponse.json({
        success: true,
        data: updated,
        message: "Quotation accepted successfully",
      });
    } else if (action === "reject") {
      const updated = await QuotationService.updateStatus(
        quote.id,
        "rejected",
        "Declined by wholesale customer"
      );
      return NextResponse.json({ success: true, data: updated, message: "Quotation declined" });
    } else if (action === "request_revision") {
      const remarks = String(body.remarks || "").trim();
      if (remarks.length < 3) {
        return NextResponse.json(
          { success: false, error: { message: "Please include brief revision remarks." } },
          { status: 422 }
        );
      }
      const updated = await QuotationService.requestRevision(quote.id, remarks);
      return NextResponse.json({
        success: true,
        data: updated,
        message: "Revision request sent to trade desk",
      });
    } else if (action === "submit_utr") {
      const utrNumber = String(body.utrNumber || "").trim();
      const advancePaidAmount = Number(body.advancePaidAmount || 0);
      if (utrNumber.length < 6 || advancePaidAmount <= 0) {
        return NextResponse.json(
          {
            success: false,
            error: { message: "Please enter a valid UTR/NEFT reference and paid amount." },
          },
          { status: 422 }
        );
      }
      const updated = await QuotationService.submitPaymentProof(
        quote.id,
        utrNumber,
        advancePaidAmount
      );
      return NextResponse.json({
        success: true,
        data: updated,
        message: "Payment reference submitted for verification",
      });
    }

    return NextResponse.json(
      {
        success: false,
        error: {
          message: "Invalid action. Expected 'accept', 'reject', 'request_revision', or 'submit_utr'.",
        },
      },
      { status: 400 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: { message: err.message || "Failed to process quotation action" } },
      { status: 500 }
    );
  }
}

