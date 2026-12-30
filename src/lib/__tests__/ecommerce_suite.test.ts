import crypto from "crypto";
import { CouponService } from "../services/coupon.service";
import { PaymentService } from "../services/payment.service";
import { AddressService } from "../services/address.service";
import { ReviewService } from "../services/review.service";
import { WishlistService } from "../services/wishlist.service";
import { ReturnsService } from "../services/returns.service";
import { SettingsService } from "../services/settings.service";
import { ReportsService } from "../services/reports.service";
import { QuotationService } from "../services/quotation.service";
import { OrderService } from "../services/order.service";
import { ShippingService } from "../services/shipping.service";
import { AuthService } from "../services/auth.service";
import { AuditService } from "../services/audit.service";
import { ProductService } from "../services/product.service";
import { NewsletterService } from "../services/newsletter.service";
import { BackupService } from "../services/backup.service";
import { OfferService } from "../services/offer.service";
import { StockAlertService } from "../services/stockAlert.service";
import { filterCatalogSuggestions } from "../search/catalogSearch";
import { generateOrdersCsv, escapeCsvCell } from "../export/ordersCsv";
import { AbandonedCartService } from "../services/abandonedCart.service";
import { checkRateLimit, resetRateLimit } from "../security/rateLimiter";
import { getWholesaleUnitPrice, calculateGstBreakdown, getProductHSN } from "../pricing/wholesale";
import { enquiryCreateSchema } from "../validation/enquiry.schema";

interface TestCase {
  category: string;
  name: string;
  fn: () => Promise<void> | void;
}

const testCases: TestCase[] = [];
let passCount = 0;
let failCount = 0;
const failures: { name: string; error: any }[] = [];

function it(category: string, name: string, fn: () => Promise<void> | void) {
  testCases.push({ category, name, fn });
}

function expect(actual: any) {
  return {
    toBe(expected: any) {
      if (actual !== expected) {
        throw new Error(`Expected ${JSON.stringify(expected)} but got ${JSON.stringify(actual)}`);
      }
    },
    toBeGreaterThan(expected: number) {
      if (actual <= expected) {
        throw new Error(`Expected ${actual} to be greater than ${expected}`);
      }
    },
    toBeLessThan(expected: number) {
      if (actual >= expected) {
        throw new Error(`Expected ${actual} to be less than ${expected}`);
      }
    },
    toBeDefined() {
      if (actual === undefined || actual === null) {
        throw new Error(`Expected value to be defined`);
      }
    },
    toContain(expected: any) {
      if (!actual.includes(expected)) {
        throw new Error(`Expected ${JSON.stringify(actual)} to contain ${JSON.stringify(expected)}`);
      }
    },
    not: {
      toContain(expected: any) {
        if (actual.includes(expected)) {
          throw new Error(`Expected ${JSON.stringify(actual)} NOT to contain ${JSON.stringify(expected)}`);
        }
      },
    },
  };
}

// 1. Coupon Tests
it("Coupon Service", "Retrieve active coupons list", async () => {
  const active = await CouponService.getActive();
  expect(active.length).toBeGreaterThan(0);
});

it("Coupon Service", "Validate HANDLOOM10 coupon minimum threshold and percentage discount", async () => {
  const below = await CouponService.validate("HANDLOOM10", 500);
  expect(below.valid).toBe(false);

  const valid = await CouponService.validate("HANDLOOM10", 1500);
  expect(valid.valid).toBe(true);
  expect(valid.discountAmount).toBe(150);
  expect(valid.finalTotal).toBe(1350);
});

it("Coupon Service", "Cap percentage discount at maxDiscountAmount", async () => {
  const res = await CouponService.validate("HANDLOOM10", 10000);
  expect(res.valid).toBe(true);
  expect(res.discountAmount).toBe(300);
  expect(res.finalTotal).toBe(9700);
});

it("Coupon Service", "Apply flat discount coupon FIRSTFREE", async () => {
  const res = await CouponService.validate("FIRSTFREE", 1000);
  expect(res.valid).toBe(true);
  expect(res.discountAmount).toBe(100);
  expect(res.finalTotal).toBe(900);
});

it("Coupon Service", "Reject non-existent coupons cleanly", async () => {
  const res = await CouponService.validate("NON_EXISTENT_CODE_XYZ", 2000);
  expect(res.valid).toBe(false);
});

// 2. Payment Tests
it("Payment Service", "Create simulated order when live keys are absent in dev", async () => {
  const order = await PaymentService.createRazorpayOrder({
    amount: 1499,
    receipt: "rcpt-test-101",
  });
  expect(order.id).toBeDefined();
  expect(order.amount).toBe(149900);
  expect(order.currency).toBe("INR");
});

it("Payment Service", "Verify cryptographic payment signature safely in sandbox", () => {
  const isValid = PaymentService.verifyPaymentSignature({
    razorpayOrderId: "order_mock_12345",
    razorpayPaymentId: "pay_mock_99999",
    razorpaySignature: "simulated_sig_abc",
  });
  expect(isValid).toBe(true);
});

// 3. Address Tests
it("Address Service", "Create and fetch saved user addresses", async () => {
  const userId = `usr-test-${Date.now()}`;
  const addr = await AddressService.create(userId, {
    name: "Aarav Sharma",
    phone: "9876543210",
    street: "123 Heritage Lane",
    city: "Varanasi",
    state: "Uttar Pradesh",
    pincode: "221005",
    isDefault: true,
    type: "home",
  });

  expect(addr.id).toBeDefined();
  const list = await AddressService.getByUserId(userId);
  expect(list.length).toBe(1);
  expect(list[0].city).toBe("Varanasi");
});

// 4. Review Tests
it("Review Service", "Create and fetch verified customer reviews for a product", async () => {
  const prodId = `prod-test-${Date.now()}`;
  const rev = await ReviewService.create({
    productId: prodId,
    customerName: "Radha Sharma",
    rating: 5,
    title: "Flawless Weave",
    comment: "The handloom texture is outstanding, soft and regal.",
  });

  expect(rev.id).toBeDefined();
  const fetched = await ReviewService.getByProductId(prodId);
  expect(fetched.length).toBe(1);
  expect(fetched[0].rating).toBe(5);
});

// 5. Wishlist Tests
it("Wishlist Service", "Add and remove items from wishlist", async () => {
  const userId = `usr-wish-${Date.now()}`;
  const prodId = "prod-01";

  await WishlistService.add(userId, prodId);
  let list = await WishlistService.getByUserId(userId);
  expect(list).toContain(prodId);

  await WishlistService.remove(userId, prodId);
  list = await WishlistService.getByUserId(userId);
  expect(list).not.toContain(prodId);
});

// 6. Returns & Replacements Tests
it("Returns Service", "Register customer return request and update status", async () => {
  const req = await ReturnsService.create({
    orderNumber: "RA-ORD-TEST-999",
    customerName: "Sunita Roy",
    customerPhone: "9876543210",
    reason: "damaged_in_transit",
    resolution: "replacement",
    comments: "Corner weave got frayed during courier transit.",
  });

  expect(req.id).toBeDefined();
  expect(req.status).toBe("pending");

  const byOrder = await ReturnsService.getByOrderNumber("RA-ORD-TEST-999");
  expect(byOrder.length).toBeGreaterThan(0);

  const updated = await ReturnsService.updateStatus(req.id, "approved", "Approved by QA team");
  expect(updated).toBe(true);
});

// 7. Store Settings Tests
it("Settings Service", "Retrieve and update store configuration", async () => {
  const settings = await SettingsService.getSettings();
  expect(settings.freeShippingThreshold).toBeDefined();
  expect(settings.gstRate).toBe(5);

  const updated = await SettingsService.updateSettings({ freeShippingThreshold: 599 });
  expect(updated.freeShippingThreshold).toBe(599);

  // Restore default
  await SettingsService.updateSettings({ freeShippingThreshold: 499 });
});

// 8. Analytics & Reports Tests
it("Reports Service", "Aggregate revenue metrics, order status, and low stock counts", async () => {
  const report = await ReportsService.getAnalytics();
  expect(report.totalOrders).toBeGreaterThan(0);
  expect(report.totalRevenue).toBeGreaterThan(0);
  expect(report.dailyRevenue.length).toBe(7);
  expect(report.categoryBreakdown.length).toBe(2);
});

// 9. B2B Quotations Tests (Phase 6)
it("Quotation Service", "Create wholesale quotation with GST calculation and volume pricing", async () => {
  const quote = await QuotationService.create({
    customerName: "Sunil Narang",
    businessName: "Narang Silks & Handlooms",
    gstin: "07AAACN1234A1Z2",
    phone: "9811223344",
    email: "sunil@narangsilks.in",
    shippingCity: "Delhi",
    shippingState: "Delhi",
    items: [
      {
        sku: "RA-DUP-004",
        title: "Chanderi Silk Dupatta",
        quantity: 50,
        unitPrice: 650,
        totalAmount: 32500,
      },
    ],
    gstPercent: 5,
    shippingCost: 500,
    validDays: 20,
    terms: "50% advance, balance before dispatch.",
  });

  expect(quote.id).toBeDefined();
  expect(quote.quoteNumber.startsWith("RA-QT-")).toBe(true);
  expect(quote.subtotal).toBe(32500);
  expect(quote.gstAmount).toBe(1625); // 5% of 32500
  expect(quote.totalAmount).toBe(34625); // 32500 + 1625 + 500
  expect(quote.status).toBe("draft");
});

it("Quotation Service", "Retrieve quotation by number and update negotiation status", async () => {
  const all = await QuotationService.getAll();
  expect(all.length).toBeGreaterThan(0);
  const first = all[0];

  const fetched = await QuotationService.getByNumber(first.quoteNumber);
  expect(fetched?.id).toBe(first.id);

  const updated = await QuotationService.updateStatus(first.id, "accepted", "Confirmed by client via WhatsApp");
  expect(updated?.status).toBe("accepted");
  expect(updated?.adminNotes).toBe("Confirmed by client via WhatsApp");
});

it("B2B Pricing & GST", "Compute wholesale tiers (25/50/100 pcs), HSN codes, and CGST/IGST splits", () => {
  const retail = getWholesaleUnitPrice(1000, 5);
  expect(retail.isWholesale).toBe(false);
  expect(retail.unitPrice).toBe(1000);

  const tier1 = getWholesaleUnitPrice(1000, 25);
  expect(tier1.isWholesale).toBe(true);
  expect(tier1.discountPercent).toBe(15);
  expect(tier1.unitPrice).toBe(850);

  const tier2 = getWholesaleUnitPrice(1000, 50);
  expect(tier2.discountPercent).toBe(22);
  expect(tier2.unitPrice).toBe(780);

  const tier3 = getWholesaleUnitPrice(1000, 100);
  expect(tier3.discountPercent).toBe(30);
  expect(tier3.unitPrice).toBe(700);

  expect(getProductHSN("RA-GAM-001")).toBe("5208");
  expect(getProductHSN("RA-DUP-004")).toBe("6214");

  const intraGst = calculateGstBreakdown(10000, 5, "Uttar Pradesh", "Uttar Pradesh", false);
  expect(intraGst.isInterState).toBe(false);
  expect(intraGst.cgstAmount).toBe(250);
  expect(intraGst.sgstAmount).toBe(250);
  expect(intraGst.igstAmount).toBe(0);

  const interGst = calculateGstBreakdown(10000, 5, "Maharashtra", "Uttar Pradesh", false);
  expect(interGst.isInterState).toBe(true);
  expect(interGst.cgstAmount).toBe(0);
  expect(interGst.sgstAmount).toBe(0);
  expect(interGst.igstAmount).toBe(500);
  expect(interGst.stateCode).toBe("27");
});

it("B2B Enquiry Validation", "Accept /b2b volume brackets (swatch_kit, 25-49, 50-99, 100+) and valid GSTIN", () => {
  const parsed = enquiryCreateSchema.parse({
    type: "b2b",
    fullName: "Ramesh Chandra",
    businessName: "Chandra Ethnic Boutique",
    gstin: "09aaafr1234a1z5",
    phone: "+91 9830123456",
    tradeType: "retail_boutique",
    productInterest: "womens_dupatta",
    estimatedVolume: "50-99",
    message: "Need 60 handloom dupattas",
  });
  expect(parsed.estimatedVolume).toBe("50-99");
  expect(parsed.phone).toBe("9830123456");
  expect(parsed.gstin).toBe("09AAAFR1234A1Z5");
});

it("Quotation Workflow", "Submit RTGS UTR, request revision, and convert accepted quotation to Order", async () => {
  const quote = await QuotationService.create({
    customerName: "Suresh Textile Corp",
    businessName: "Suresh Silks Pvt Ltd",
    gstin: "27AABCS1234A1Z5",
    phone: "9820112233",
    shippingAddress: "21 Kalbadevi Road",
    shippingCity: "Mumbai",
    shippingState: "Maharashtra",
    shippingPincode: "400002",
    items: [
      {
        productId: "prod-01",
        sku: "RA-GAM-001",
        title: "Classic Bengal Cotton Gamcha",
        quantity: 100,
        unitPrice: 139,
        totalAmount: 13900,
      },
    ],
    gstPercent: 5,
    shippingCost: 0,
  });

  expect(quote.isInterState).toBe(true);
  expect(quote.igstAmount).toBe(695);

  const revised = await QuotationService.requestRevision(quote.id, "Please include red and green shades");
  expect(revised?.status).toBe("revision_requested");

  const paid = await QuotationService.submitPaymentProof(quote.id, "HDFCR520261201001", 7500);
  expect(paid?.utrNumber).toBe("HDFCR520261201001");
  expect(paid?.paymentStatus).toBe("advance_submitted");

  const converted = await QuotationService.convertToOrder(quote.id);
  expect(converted?.quotation.status).toBe("converted");
  expect(converted?.order.buyerGstin).toBe("27AABCS1234A1Z5");
  expect(converted?.order.buyerBusinessName).toBe("Suresh Silks Pvt Ltd");
});

it("Order Verification", "Enforce wholesale slab pricing server-side on bulk cart quantities", async () => {
  const result = await OrderService.verifyOrderItemsPricing([
    {
      productId: "prod-gam-01",
      title: "Any Client Name",
      quantity: 50,
      sellingPrice: 1, // Attempted client tamper
      mrp: 399,
    },
  ]);
  // Classic Bengal Cotton Gamcha sellingPrice is 199 -> wholesale 50+ tier is 119
  expect(result.verifiedItems[0].sellingPrice).toBeGreaterThan(100);
  expect(result.verifiedItems[0].sellingPrice).toBeLessThan(199);
});

it("Shipping Serviceability", "Validate Indian PIN zones (Origin, Metro, Remote) and free delivery thresholds", async () => {
  const origin = await ShippingService.checkServiceability("221001", 600);
  expect(origin.serviceable).toBe(true);
  expect(origin.regionType).toBe("origin_cluster");
  expect(origin.isFreeShipping).toBe(true);
  expect(origin.shippingFee).toBe(0);

  const metro = await ShippingService.checkServiceability("400001", 300);
  expect(metro.regionType).toBe("metro");
  expect(metro.isFreeShipping).toBe(false);
  expect(metro.shippingFee).toBeGreaterThan(0);

  const remote = await ShippingService.checkServiceability("795001", 1000);
  expect(remote.regionType).toBe("remote");
  expect(remote.codMaxLimit).toBe(5000);

  let rejected = false;
  try {
    await ShippingService.checkServiceability("012345", 500);
  } catch {
    rejected = true;
  }
  expect(rejected).toBe(true);
});

it("Account Security & Recovery", "Verify phone ownership, reset password with signed token, and rotate password", async () => {
  const randSuffix = String(Date.now()).slice(-6);
  const testPhone = `98${randSuffix}99`.slice(0, 10);
  const reg = await AuthService.registerCustomer({
    fullName: "Unit Test Account",
    phone: testPhone,
    email: `sec_${randSuffix}@example.com`,
    password: "InitialPass@123",
  });

  // Wrong registered phone must fail recovery
  let mismatchRejected = false;
  try {
    await AuthService.initiatePasswordReset(testPhone, "9111111111");
  } catch {
    mismatchRejected = true;
  }
  expect(mismatchRejected).toBe(true);

  // Matching phone issues reset token & updates password
  const init = await AuthService.initiatePasswordReset(`sec_${randSuffix}@example.com`, testPhone);
  expect(init.resetToken).toBeDefined();

  const completed = await AuthService.completePasswordReset(init.resetToken, "Recovered@456");
  expect(completed).toBe(true);

  const loginAfterReset = await AuthService.login(testPhone, "Recovered@456");
  expect(loginAfterReset.user.userId).toBe(reg.user.userId);

  // Rotate password securely
  const rotated = await AuthService.rotatePassword(reg.user.userId, "Recovered@456", "FinalRotated@789");
  expect(rotated).toBe(true);

  const loginAfterRotate = await AuthService.login(testPhone, "FinalRotated@789");
  expect(loginAfterRotate.user.userId).toBe(reg.user.userId);
});

it("Security Rate Limiter", "Enforce sliding-window throttling and clean reset", () => {
  const key = `unit_test_rl_${Date.now()}`;
  resetRateLimit(key);

  const r1 = checkRateLimit(key, 3, 60000);
  const r2 = checkRateLimit(key, 3, 60000);
  const r3 = checkRateLimit(key, 3, 60000);
  const r4 = checkRateLimit(key, 3, 60000);

  expect(r1.allowed).toBe(true);
  expect(r2.remaining).toBe(1);
  expect(r3.allowed).toBe(true);
  expect(r4.allowed).toBe(false);
  expect(r4.retryAfterSeconds).toBeGreaterThan(0);

  resetRateLimit(key);
  const rAfterReset = checkRateLimit(key, 3, 60000);
  expect(rAfterReset.allowed).toBe(true);
});

it("Admin Audit Trail", "Record and query immutable administrative mutation logs", async () => {
  const entry = await AuditService.record({
    action: "SETTINGS_UPDATED",
    actorId: "admin-unit-1",
    actorName: "Unit Admin",
    actorRole: "admin",
    targetType: "settings",
    targetId: "store-settings",
    summary: "Unit test audit verification",
  });

  expect(entry.id).toBeDefined();
  const logs = await AuditService.getLogs(10, "SETTINGS_UPDATED");
  expect(logs.length).toBeGreaterThan(0);
  expect(logs[0].summary).toContain("Unit test audit verification");
});

it("Inventory Cancellation Restoration", "Restore stock once when cancelling an order without double-crediting", async () => {
  const initialProd = await ProductService.getProductBySlug("classic-bengal-cotton-gamcha-red");
  expect(initialProd).toBeDefined();
  const beforeStock = initialProd!.stockCount;

  const order = await OrderService.createOrder({
    customerName: "Cancel Stock Test",
    customerPhone: "9876543210",
    shippingAddress: "12 Loom Road",
    shippingCity: "Varanasi",
    shippingState: "Uttar Pradesh",
    shippingPincode: "221001",
    totalAmount: 398,
    items: [
      {
        productId: initialProd!.id,
        sku: initialProd!.sku,
        title: initialProd!.title,
        quantity: 2,
        sellingPrice: 199,
        mrp: 399,
      },
    ],
  });

  // Give async decrement a short tick if needed and check stock went down by 2
  await new Promise((r) => setTimeout(r, 40));
  const afterOrderProd = await ProductService.getProductBySlug("classic-bengal-cotton-gamcha-red");
  expect(afterOrderProd!.stockCount).toBe(Math.max(0, beforeStock - 2));

  // First cancellation restores +2
  const ok1 = await OrderService.updateOrderStatus(order.id, "cancelled");
  expect(ok1).toBe(true);
  const afterCancelProd = await ProductService.getProductBySlug("classic-bengal-cotton-gamcha-red");
  expect(afterCancelProd!.stockCount).toBe(beforeStock);

  // Second cancel call must NOT double-restore stock
  await OrderService.updateOrderStatus(order.id, "cancelled");
  const afterSecondCancel = await ProductService.getProductBySlug("classic-bengal-cotton-gamcha-red");
  expect(afterSecondCancel!.stockCount).toBe(beforeStock);
});

it("Customer Order Cancellation", "Enforce RBAC ownership, pre-dispatch guard, and stock restoration", async () => {
  const prod = await ProductService.getProductBySlug("classic-bengal-cotton-gamcha-red");
  expect(prod).toBeDefined();
  const stockStart = prod!.stockCount;

  const ownerOrder = await OrderService.createOrder({
    userId: "cust-cancel-owner",
    customerName: "Self Cancel Buyer",
    customerPhone: "9811122233",
    customerEmail: "selfcancel@example.com",
    shippingAddress: "45 Weaver Street",
    shippingCity: "Lucknow",
    shippingState: "Uttar Pradesh",
    shippingPincode: "226001",
    totalAmount: 199,
    orderStatus: "confirmed",
    items: [
      {
        productId: prod!.id,
        sku: prod!.sku,
        title: prod!.title,
        quantity: 1,
        sellingPrice: 199,
        mrp: 399,
      },
    ],
  });
  await new Promise((r) => setTimeout(r, 40));

  // Unrelated customer is forbidden (403)
  const forbidden = await OrderService.cancelCustomerOrder(ownerOrder.id, {
    userId: "other-cust-999",
    phone: "9999900000",
    email: "stranger@example.com",
  });
  expect(forbidden.ok).toBe(false);
  expect(forbidden.status).toBe(403);

  // Owner cancels confirmed order (200) -> stock restored to stockStart
  const cancelled = await OrderService.cancelCustomerOrder(
    ownerOrder.id,
    { userId: "cust-cancel-owner", phone: "9811122233" },
    "Changed mind before dispatch"
  );
  expect(cancelled.ok).toBe(true);
  expect(cancelled.status).toBe(200);
  expect(cancelled.order?.orderStatus).toBe("cancelled");

  const afterOwnerCancel = await ProductService.getProductBySlug("classic-bengal-cotton-gamcha-red");
  expect(afterOwnerCancel!.stockCount).toBe(stockStart);

  // Packed order cannot be cancelled by customer (409)
  const packedOrder = await OrderService.createOrder({
    userId: "cust-cancel-owner",
    customerName: "Packed Order Buyer",
    customerPhone: "9811122233",
    shippingAddress: "45 Weaver Street",
    shippingCity: "Lucknow",
    shippingState: "Uttar Pradesh",
    shippingPincode: "226001",
    totalAmount: 199,
    orderStatus: "packed",
    items: [
      {
        productId: prod!.id,
        sku: prod!.sku,
        title: prod!.title,
        quantity: 1,
        sellingPrice: 199,
        mrp: 399,
      },
    ],
  });
  await new Promise((r) => setTimeout(r, 40));

  const packedAttempt = await OrderService.cancelCustomerOrder(packedOrder.id, {
    userId: "cust-cancel-owner",
    phone: "9811122233",
  });
  expect(packedAttempt.ok).toBe(false);
  expect(packedAttempt.status).toBe(409);

  // Clean up stock deducted for packedOrder test fixture
  await OrderService.updateOrderStatus(packedOrder.id, "cancelled");
});

it("Newsletter Opt-In & Opt-Out", "Subscribe B2C/B2B alerts idempotently and honor unsubscribe", async () => {
  const uniqueEmail = `weaver.news.${Date.now()}@example.com`;

  const first = NewsletterService.subscribe({
    email: uniqueEmail,
    segment: "wholesale",
    source: "unit-test",
  });
  expect(first.alreadySubscribed).toBe(false);
  expect(first.subscriber.status).toBe("active");
  expect(first.subscriber.segment).toBe("wholesale");

  const duplicate = NewsletterService.subscribe({
    email: uniqueEmail,
    segment: "wholesale",
  });
  expect(duplicate.alreadySubscribed).toBe(true);

  const unsub = NewsletterService.unsubscribe(first.subscriber.unsubscribeToken);
  expect(unsub.success).toBe(true);
  expect(unsub.subscriber?.status).toBe("unsubscribed");

  const resub = NewsletterService.subscribe({
    email: uniqueEmail,
    segment: "retail",
  });
  expect(resub.alreadySubscribed).toBe(false);
  expect(resub.subscriber.status).toBe("active");
  expect(resub.subscriber.segment).toBe("retail");

  const stats = NewsletterService.getStats();
  expect(stats.active).toBeGreaterThan(0);

  // Leave unsubscribed after test
  NewsletterService.unsubscribe(uniqueEmail);
});

it("Razorpay Webhook & Timing-Safe HMAC", "Verify HMAC webhook signatures and reconcile payment/refund events idempotently", async () => {
  const prevSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const testSecret = "whsec_test_ra_universal_12345";
  process.env.RAZORPAY_WEBHOOK_SECRET = testSecret;

  try {
    const sampleBody = JSON.stringify({ event: "payment.captured", payload: {} });
    const validSig = crypto
      .createHmac("sha256", testSecret)
      .update(sampleBody)
      .digest("hex");

    expect(PaymentService.verifyWebhookSignature(sampleBody, validSig)).toBe(true);
    expect(PaymentService.verifyWebhookSignature(sampleBody, "forged_sig")).toBe(false);
    expect(PaymentService.verifyWebhookSignature(sampleBody, "")).toBe(false);
  } finally {
    if (prevSecret === undefined) {
      delete process.env.RAZORPAY_WEBHOOK_SECRET;
    } else {
      process.env.RAZORPAY_WEBHOOK_SECRET = prevSecret;
    }
  }

  const prod = await ProductService.getProductBySlug("classic-bengal-cotton-gamcha-red");
  expect(prod).toBeDefined();
  const rzpOrderId = `order_wh_${Date.now()}`;
  const order = await OrderService.createOrder({
    customerName: "Webhook Test Buyer",
    customerPhone: "9822233344",
    shippingAddress: "77 Ghats Lane",
    shippingCity: "Varanasi",
    shippingState: "Uttar Pradesh",
    shippingPincode: "221001",
    totalAmount: 199,
    paymentGateway: "razorpay",
    paymentStatus: "pending",
    orderStatus: "pending",
    razorpayOrderId: rzpOrderId,
    items: [
      {
        productId: prod!.id,
        sku: prod!.sku,
        title: prod!.title,
        quantity: 1,
        sellingPrice: 199,
        mrp: 399,
      },
    ],
  });
  await new Promise((r) => setTimeout(r, 40));

  const cap = await OrderService.reconcileWebhookEvent({
    eventType: "payment.captured",
    razorpayOrderId: rzpOrderId,
    razorpayPaymentId: "pay_test_wh_001",
  });
  expect(cap.handled).toBe(true);
  expect(cap.action).toBe("marked_paid");
  expect(cap.order?.paymentStatus).toBe("paid");
  expect(cap.order?.orderStatus).toBe("confirmed");

  const dupCap = await OrderService.reconcileWebhookEvent({
    eventType: "payment.captured",
    razorpayOrderId: rzpOrderId,
    razorpayPaymentId: "pay_test_wh_001",
  });
  expect(dupCap.action).toBe("already_paid_idempotent");

  const refund = await OrderService.reconcileWebhookEvent({
    eventType: "refund.processed",
    razorpayOrderId: rzpOrderId,
    razorpayPaymentId: "pay_test_wh_001",
  });
  expect(refund.action).toBe("marked_refunded");
  expect(refund.order?.paymentStatus).toBe("refunded");

  // Clean up test stock deduction
  await OrderService.updateOrderStatus(order.id, "cancelled");
});

it("Verified Purchase Reviews", "Default guest reviews to unverified and confirm real buyer orders dynamically", async () => {
  const prod = await ProductService.getProductBySlug("classic-bengal-cotton-gamcha-red");
  expect(prod).toBeDefined();

  const guestReview = await ReviewService.create({
    productId: `prod-rev-check-${Date.now()}`,
    customerName: "Guest Reviewer",
    rating: 4,
    comment: "Nice weave color and breathable texture.",
  });
  expect(guestReview.isVerifiedPurchase).toBe(false);

  const buyerUserId = `usr-buyer-${Date.now()}`;
  const nonBuyerPurchased = await ReviewService.hasCustomerPurchasedProduct(prod!.id, {
    userId: "non-buyer-xyz",
    phone: "9000011111",
  });
  expect(nonBuyerPurchased).toBe(false);

  const order = await OrderService.createOrder({
    userId: buyerUserId,
    customerName: "Verified Reviewer",
    customerPhone: "9833344455",
    shippingAddress: "14 Loom Alley",
    shippingCity: "Varanasi",
    shippingState: "Uttar Pradesh",
    shippingPincode: "221001",
    totalAmount: 199,
    items: [
      {
        productId: prod!.id,
        sku: prod!.sku,
        title: prod!.title,
        quantity: 1,
        sellingPrice: 199,
        mrp: 399,
      },
    ],
  });
  await new Promise((r) => setTimeout(r, 40));

  const buyerPurchased = await ReviewService.hasCustomerPurchasedProduct(prod!.id, {
    userId: buyerUserId,
  });
  expect(buyerPurchased).toBe(true);

  await OrderService.updateOrderStatus(order.id, "cancelled");
});

it("Return Refund Sync", "Synchronize linked order paymentStatus when refund return is completed", async () => {
  const prod = await ProductService.getProductBySlug("classic-bengal-cotton-gamcha-red");
  expect(prod).toBeDefined();

  const order = await OrderService.createOrder({
    customerName: "Refund Sync Buyer",
    customerPhone: "9844455566",
    shippingAddress: "90 Weave Street",
    shippingCity: "Kolkata",
    shippingState: "West Bengal",
    shippingPincode: "700001",
    totalAmount: 199,
    paymentGateway: "razorpay",
    paymentStatus: "paid",
    orderStatus: "delivered",
    items: [
      {
        productId: prod!.id,
        sku: prod!.sku,
        title: prod!.title,
        quantity: 1,
        sellingPrice: 199,
        mrp: 399,
      },
    ],
  });
  await new Promise((r) => setTimeout(r, 40));

  const ticket = await ReturnsService.create({
    orderNumber: order.orderNumber,
    customerName: "Refund Sync Buyer",
    customerPhone: "9844455566",
    reason: "wrong_item",
    resolution: "refund",
    comments: "Color mismatch, requesting full refund.",
  });

  const updated = await ReturnsService.updateStatus(ticket.id, "refunded", "UPI refund processed");
  expect(updated).toBe(true);

  const syncedOrder = await OrderService.getOrderByNumber(order.orderNumber);
  expect(syncedOrder?.paymentStatus).toBe("refunded");

  await OrderService.updateOrderStatus(order.id, "cancelled");
});

it("Backup Service Export", "Generate sanitized full store snapshot without exposing password hashes", async () => {
  const snapshot = await BackupService.createSanitizedSnapshot();

  expect(snapshot.metadata.version).toBe("1.0.0");
  expect(snapshot.metadata.counts.products).toBeGreaterThan(0);
  expect(Array.isArray(snapshot.data.products)).toBe(true);
  expect(Array.isArray(snapshot.data.orders)).toBe(true);
  expect(Array.isArray(snapshot.data.quotations)).toBe(true);
  expect(Array.isArray(snapshot.data.coupons)).toBe(true);
  expect(Array.isArray(snapshot.data.customers)).toBe(true);

  const serializedData = JSON.stringify(snapshot.data);
  expect(serializedData.includes("passwordHash")).toBe(false);
  expect(serializedData.includes("$2b$")).toBe(false);
  expect(serializedData.includes("$2a$")).toBe(false);
});

it("Reports Analytics Enhancement", "Compute 4-week rolling revenue buckets and canonical category IDs", async () => {
  const analytics = await ReportsService.getAnalytics();

  expect(analytics.weeklyRevenue.length).toBe(4);
  expect(analytics.weeklyRevenue[3].week.includes("This Week")).toBe(true);
  expect(Array.isArray(analytics.categoryBreakdown)).toBe(true);
  expect(Array.isArray(analytics.lowStockProducts)).toBe(true);
});

it("Offer Popup CMS", "Update promotional offer headline, description, and coupon code cleanly", async () => {
  const original = await OfferService.getActiveOffer();
  expect(original).toBeDefined();

  const updated = await OfferService.updateOffer(original!.id, {
    title: "Monsoon Weaver Sale Free Shipping",
    couponCode: "monsoon50",
    description: "Save extra on handwoven dupattas and cotton gamchas.",
  });

  expect(updated.title).toBe("Monsoon Weaver Sale Free Shipping");
  expect(updated.couponCode).toBe("MONSOON50");

  // Restore original copy
  await OfferService.updateOffer(original!.id, {
    title: original!.title,
    couponCode: original!.couponCode,
    description: original!.description,
  });
});

it("Back-In-Stock Alerts", "Register email/mobile waitlist, deduplicate, and notify on restock", async () => {
  const prodId = `prod-oos-${Date.now()}`;

  const invalid = StockAlertService.subscribe({
    productId: prodId,
    productSlug: "oos-test",
    productTitle: "Test OOS Silk Dupatta",
    contact: "invalid123",
  });
  expect(invalid.ok).toBe(false);

  const sub1 = StockAlertService.subscribe({
    productId: prodId,
    productSlug: "oos-test",
    productTitle: "Test OOS Silk Dupatta",
    contact: "+91 98123 45678",
  });
  expect(sub1.ok).toBe(true);
  expect(sub1.alreadyRegistered).toBe(false);
  expect(sub1.alert?.contact).toBe("9812345678");
  expect(sub1.alert?.contactType).toBe("phone");

  const dup = StockAlertService.subscribe({
    productId: prodId,
    productSlug: "oos-test",
    productTitle: "Test OOS Silk Dupatta",
    contact: "9812345678",
  });
  expect(dup.ok).toBe(true);
  expect(dup.alreadyRegistered).toBe(true);

  const countsBefore = StockAlertService.getPendingCountByProduct();
  expect(countsBefore[prodId]).toBe(1);

  const notifiedCount = StockAlertService.markNotifiedForProduct(prodId);
  expect(notifiedCount).toBe(1);

  const countsAfter = StockAlertService.getPendingCountByProduct();
  expect(countsAfter[prodId] || 0).toBe(0);
});

it("Catalog Search Suggestions", "Rank exact SKU and title prefix matches first and exclude inactive items", async () => {
  const { products } = await ProductService.getProducts({ limit: 50 });
  expect(products.length).toBeGreaterThan(0);

  const sample = products.find((p) => p.sku && p.status === "active") || products[0];
  const skuHits = filterCatalogSuggestions(products, sample.sku || sample.title, 6);
  expect(skuHits.length).toBeGreaterThan(0);
  expect(skuHits[0].product.id).toBe(sample.id);

  // Too short query returns empty
  expect(filterCatalogSuggestions(products, "a", 6).length).toBe(0);

  // Inactive items excluded
  const inactiveTestList = [
    { ...sample, id: "inactive-99", sku: "RA-INACT-99", title: "Hidden Silk Wrap", status: "inactive" as const },
  ];
  expect(filterCatalogSuggestions(inactiveTestList, "RA-INACT-99", 6).length).toBe(0);
});

it("Orders CSV Export & Injection Guard", "Generate RFC-4180 CSV with B2B GSTIN and neutralize spreadsheet formula injection", () => {
  expect(escapeCsvCell("=CMD|'/C calc'!A0")).toBe("'=CMD|'/C calc'!A0");
  expect(escapeCsvCell("+1+1")).toBe("'+1+1");
  expect(escapeCsvCell("Flat 12, Silk Lane")).toBe("\"Flat 12, Silk Lane\"");

  const csv = generateOrdersCsv([
    {
      id: "ord-csv-1",
      orderNumber: "RA-ORD-CSV1",
      customerName: "=SUM(1,2)",
      customerPhone: "9876543210",
      customerEmail: "buyer@example.com",
      buyerBusinessName: "Asha Boutique, Pvt Ltd",
      buyerGstin: "09AAAFR1234A1Z5",
      shippingAddress: "Chowk Lane",
      shippingCity: "Varanasi",
      shippingState: "Uttar Pradesh",
      shippingPincode: "221001",
      totalAmount: 2500,
      mrpTotal: 3000,
      savingsTotal: 500,
      shippingFee: 0,
      paymentGateway: "razorpay",
      paymentStatus: "paid",
      orderStatus: "shipped",
      trackingCourier: "Delhivery",
      trackingNumber: "DLV991122",
      items: [
        {
          productId: "p1",
          sku: "RA-DUP-01",
          title: "Banarasi Dupatta",
          colorName: "Crimson",
          quantity: 2,
          sellingPrice: 1250,
          mrp: 1500,
        },
      ],
      createdAt: "2026-12-30T10:00:00.000Z",
      updatedAt: "2026-12-30T10:00:00.000Z",
    },
  ]);

  expect(csv.includes("RA-ORD-CSV1")).toBe(true);
  expect(csv.includes("09AAAFR1234A1Z5")).toBe(true);
  expect(csv.includes("'=SUM(1,2)")).toBe(true);
  expect(csv.includes("\"Asha Boutique, Pvt Ltd\"")).toBe(true);
  expect(csv.includes("DLV991122")).toBe(true);
});

it("Abandoned Cart Recovery", "Save unfinished bags with token, restore items, and mark recovered on order placement", () => {
  const uniquePhone = `98${String(Date.now()).slice(-8)}`;
  const invalid = AbandonedCartService.saveSnapshot({
    contact: "bad-contact",
    items: [],
  });
  expect(invalid.ok).toBe(false);

  const saved = AbandonedCartService.saveSnapshot({
    contact: `+91 ${uniquePhone}`,
    customerName: "Bag Saver",
    items: [
      {
        productId: "prod-01",
        sku: "RA-GAM-001",
        title: "Bengal Cotton Gamcha",
        slug: "classic-bengal-cotton-gamcha-red",
        imageUrl: "",
        colorName: "Red",
        mrp: 399,
        sellingPrice: 199,
        quantity: 2,
      },
    ],
  });
  expect(saved.ok).toBe(true);
  expect(saved.record?.subtotal).toBe(398);
  expect(saved.record?.recoveryToken.startsWith("rec_")).toBe(true);

  const restored = AbandonedCartService.getByToken(saved.record!.recoveryToken);
  expect(restored?.items[0].quantity).toBe(2);

  const recoveredCount = AbandonedCartService.markRecoveredByContact([uniquePhone]);
  expect(recoveredCount).toBe(1);

  const afterRecover = AbandonedCartService.getByToken(saved.record!.recoveryToken);
  expect(afterRecover?.status).toBe("recovered");
});

async function run() {
  console.log("\n=======================================================");
  console.log("   E-COMMERCE FULL SUITE (PHASES 1-4)");
  console.log("=======================================================\n");

  let currentCategory = "";
  for (const t of testCases) {
    if (t.category !== currentCategory) {
      currentCategory = t.category;
      console.log(`\n--- [${currentCategory.toUpperCase()}] ---`);
    }

    try {
      await t.fn();
      console.log(`  ✓ PASS: ${t.name}`);
      passCount++;
    } catch (err: any) {
      console.error(`  ✗ FAIL: ${t.name} -> ${err.message}`);
      failures.push({ name: `${t.category}: ${t.name}`, error: err.message });
      failCount++;
    }
  }

  console.log("\n=======================================================");
  console.log(`E-COMMERCE SUITE: ${passCount} Passed | ${failCount} Failed`);
  console.log("=======================================================\n");

  if (failCount > 0) {
    process.exit(1);
  }
}

run();
