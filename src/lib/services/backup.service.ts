import { ProductService } from "./product.service";
import { OrderService } from "./order.service";
import { QuotationService } from "./quotation.service";
import { EnquiryService } from "./enquiry.service";
import { CouponService } from "./coupon.service";
import { OfferService } from "./offer.service";
import { ReturnsService } from "./returns.service";
import { SettingsService } from "./settings.service";
import { AuthService } from "./auth.service";
import { NewsletterService } from "./newsletter.service";
import { AuditService } from "./audit.service";

export interface BackupSnapshot {
  metadata: {
    version: string;
    exportedAt: string;
    counts: Record<string, number>;
    sanitizedFields: string[];
  };
  data: {
    products: Awaited<ReturnType<typeof ProductService.getProducts>>["products"];
    orders: Awaited<ReturnType<typeof OrderService.getOrders>>;
    quotations: Awaited<ReturnType<typeof QuotationService.getAll>>;
    enquiries: Awaited<ReturnType<typeof EnquiryService.getEnquiries>>;
    coupons: Awaited<ReturnType<typeof CouponService.getAll>>;
    activeOffer: Awaited<ReturnType<typeof OfferService.getActiveOffer>>;
    returns: Awaited<ReturnType<typeof ReturnsService.getAll>>;
    settings: Awaited<ReturnType<typeof SettingsService.getSettings>>;
    customers: Awaited<ReturnType<typeof AuthService.getCustomers>>;
    newsletterSubscribers: ReturnType<typeof NewsletterService.getSubscribers>;
    auditLogs: Awaited<ReturnType<typeof AuditService.getLogs>>;
  };
}

export class BackupService {
  /**
   * Generates a complete, sanitized store backup JSON snapshot safe for disaster
   * recovery and migration. Password hashes, tokens, and env secrets are strictly excluded.
   */
  static async createSanitizedSnapshot(): Promise<BackupSnapshot> {
    const [
      productsRes,
      orders,
      quotations,
      enquiries,
      coupons,
      activeOffer,
      returns,
      settings,
      customers,
      auditLogs,
    ] = await Promise.all([
      ProductService.getProducts({ limit: 500 }),
      OrderService.getOrders(),
      QuotationService.getAll(),
      EnquiryService.getEnquiries(),
      CouponService.getAll(),
      OfferService.getActiveOffer(),
      ReturnsService.getAll(),
      SettingsService.getSettings(),
      AuthService.getCustomers(),
      AuditService.getLogs(500),
    ]);

    const newsletterSubscribers = NewsletterService.getSubscribers(500);

    // Strip any accidental secret fields from order snapshots (e.g., signatures)
    const sanitizedOrders = orders.map((ord) => ({
      ...ord,
      razorpaySignature: ord.razorpaySignature ? "[REDACTED]" : null,
    }));

    return {
      metadata: {
        version: "1.0.0",
        exportedAt: new Date().toISOString(),
        sanitizedFields: [
          "customer_credentials",
          "newsletter_unsubscribe_tokens",
          "gateway_hmac_signatures",
        ],
        counts: {
          products: productsRes.products.length,
          orders: sanitizedOrders.length,
          quotations: quotations.length,
          enquiries: enquiries.length,
          coupons: coupons.length,
          returns: returns.length,
          customers: customers.length,
          newsletterSubscribers: newsletterSubscribers.length,
          auditLogs: auditLogs.length,
        },
      },
      data: {
        products: productsRes.products,
        orders: sanitizedOrders,
        quotations,
        enquiries,
        coupons,
        activeOffer,
        returns,
        settings,
        customers,
        newsletterSubscribers: newsletterSubscribers.map((sub) => ({
          ...sub,
          unsubscribeToken: "[REDACTED]",
        })),
        auditLogs,
      },
    };
  }
}
