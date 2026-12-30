import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { PaymentService } from "@/lib/services/payment.service";
import { OrderService } from "@/lib/services/order.service";
import { ProductService } from "@/lib/services/product.service";
import { CouponService } from "@/lib/services/coupon.service";
import { SettingsService } from "@/lib/services/settings.service";
import { AbandonedCartService } from "@/lib/services/abandonedCart.service";

export const dynamic = "force-dynamic";

const gstinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .refine(
    (val) => !val || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(val),
    "Invalid 15-character GSTIN format"
  )
  .optional()
  .nullable()
  .or(z.literal(""));

const verifySchema = z.object({
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
  customerName: z.string().min(2),
  customerPhone: z.string().min(10),
  customerEmail: z.string().email().optional().or(z.literal("")),
  buyerBusinessName: z.string().max(150).optional().nullable().or(z.literal("")),
  buyerGstin: gstinSchema,
  shippingAddress: z.string().min(5),
  shippingCity: z.string().min(2),
  shippingState: z.string().optional().default("India"),
  shippingPincode: z.string().min(6),
  items: z.array(
    z.object({
      productId: z.string(),
      sku: z.string().optional(),
      title: z.string(),
      colorName: z.string().optional(),
      quantity: z.number().int().positive(),
      sellingPrice: z.number().positive(),
      mrp: z.number().positive(),
      imageUrl: z.string().optional(),
    })
  ).min(1),
  totalAmount: z.number().positive(),
  mrpTotal: z.number().optional(),
  savingsTotal: z.number().optional(),
  shippingFee: z.number().default(0),
  couponCode: z.string().nullable().optional(),
  couponDiscount: z.number().default(0),
  notes: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const data = verifySchema.parse(body);

    const isValid = PaymentService.verifyPaymentSignature({
      razorpayOrderId: data.razorpayOrderId,
      razorpayPaymentId: data.razorpayPaymentId,
      razorpaySignature: data.razorpaySignature,
    });

    if (!isValid) {
      return NextResponse.json(
        {
          success: false,
          error: { message: "Payment verification failed. Invalid cryptographic signature." },
        },
        { status: 400 }
      );
    }

    const { verifiedItems, subtotal, mrpTotal } = await OrderService.verifyOrderItemsPricing(
      data.items
    );
    const settings = await SettingsService.getSettings();
    let verifiedDiscount = 0;
    let appliedCode: string | null = null;

    if (data.couponCode) {
      const couponCheck = await CouponService.validate(data.couponCode, subtotal);
      if (couponCheck.valid) {
        verifiedDiscount = couponCheck.discountAmount;
        appliedCode = couponCheck.coupon?.code || data.couponCode;
      }
    }

    const freeThreshold = settings.freeShippingThreshold ?? 499;
    const baseShipFee = settings.shippingFee ?? 49;
    const shippingFee =
      subtotal >= freeThreshold || appliedCode === "FIRSTFREE" ? 0 : baseShipFee;
    const finalTotal = Math.max(1, subtotal - verifiedDiscount + shippingFee);
    const savingsTotal = Math.max(0, mrpTotal - finalTotal);

    const order = await OrderService.createOrder({
      customerName: data.customerName,
      customerPhone: data.customerPhone,
      customerEmail: data.customerEmail || undefined,
      buyerBusinessName: data.buyerBusinessName || null,
      buyerGstin: data.buyerGstin || null,
      shippingAddress: data.shippingAddress,
      shippingCity: data.shippingCity,
      shippingState: data.shippingState,
      shippingPincode: data.shippingPincode,
      items: verifiedItems,
      totalAmount: finalTotal,
      mrpTotal,
      savingsTotal,
      shippingFee,
      couponCode: appliedCode,
      couponDiscount: verifiedDiscount,
      paymentGateway: "razorpay",
      paymentStatus: "paid",
      orderStatus: "confirmed",
      razorpayOrderId: data.razorpayOrderId,
      razorpayPaymentId: data.razorpayPaymentId,
      razorpaySignature: data.razorpaySignature,
      notes: data.notes,
    });

    // Stock decrement is handled internally inside OrderService.createOrder
    if (appliedCode) {
      await CouponService.incrementUsage(appliedCode);
    }

    // Mark any saved/abandoned cart for this customer as recovered
    AbandonedCartService.markRecoveredByContact([data.customerPhone, data.customerEmail]);

    return NextResponse.json({ success: true, data: order });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: { message: err?.message || "Failed to verify payment" } },
      { status: 400 }
    );
  }
}
