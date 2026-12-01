import { desc, eq } from "drizzle-orm";
import { db, isDatabaseAlive } from "@/db";
import { quotations } from "@/db/schema";
import { PersistentStore } from "@/lib/storage/persistentStore";
import { calculateGstBreakdown, getProductHSN } from "@/lib/pricing/wholesale";
import { OrderService } from "@/lib/services/order.service";
import { SettingsService } from "@/lib/services/settings.service";
import type {
  Order,
  Quotation,
  QuotationItem,
  QuotationPaymentStatus,
  QuotationStatus,
} from "@/types";

const STORAGE_KEY = "quotations.json";

export interface CreateQuotationInput {
  enquiryId?: string | null;
  customerName: string;
  businessName?: string | null;
  gstin?: string | null;
  phone: string;
  email?: string | null;
  shippingAddress?: string | null;
  shippingCity?: string | null;
  shippingState?: string | null;
  shippingPincode?: string | null;
  items: QuotationItem[];
  gstPercent?: number;
  shippingCost?: number;
  validDays?: number;
  terms?: string;
  adminNotes?: string | null;
}

function normalizeQuotation(raw: any): Quotation {
  const gstPercent = Number(raw.gstPercent ?? 5);
  const subtotal = Number(raw.subtotal ?? 0);
  const gstCalc = calculateGstBreakdown(subtotal, gstPercent, raw.shippingState, "Uttar Pradesh", false);

  return {
    id: String(raw.id),
    quoteNumber: String(raw.quoteNumber),
    enquiryId: raw.enquiryId ? String(raw.enquiryId) : null,
    customerName: String(raw.customerName || ""),
    businessName: raw.businessName ? String(raw.businessName) : null,
    gstin: raw.gstin ? String(raw.gstin) : null,
    phone: String(raw.phone || ""),
    email: raw.email ? String(raw.email) : null,
    shippingAddress: raw.shippingAddress ? String(raw.shippingAddress) : null,
    shippingCity: raw.shippingCity ? String(raw.shippingCity) : null,
    shippingState: raw.shippingState ? String(raw.shippingState) : null,
    shippingPincode: raw.shippingPincode ? String(raw.shippingPincode) : null,
    items: (Array.isArray(raw.items) ? raw.items : Array.isArray(raw.itemsJson) ? raw.itemsJson : []).map(
      (i: any) => ({
        productId: i.productId,
        sku: String(i.sku || "RA-SKU"),
        hsnCode: i.hsnCode || getProductHSN(i.sku),
        title: String(i.title || "Handloom Item"),
        colorName: i.colorName || null,
        quantity: Number(i.quantity) || 1,
        unitPrice: Number(i.unitPrice) || 0,
        totalAmount: Number(i.totalAmount) || (Number(i.quantity) || 1) * (Number(i.unitPrice) || 0),
      })
    ),
    subtotal,
    gstPercent,
    gstAmount: Number(raw.gstAmount ?? gstCalc.gstAmount),
    cgstAmount: Number(raw.cgstAmount ?? gstCalc.cgstAmount),
    sgstAmount: Number(raw.sgstAmount ?? gstCalc.sgstAmount),
    igstAmount: Number(raw.igstAmount ?? gstCalc.igstAmount),
    isInterState: typeof raw.isInterState === "boolean" ? raw.isInterState : gstCalc.isInterState,
    shippingCost: Number(raw.shippingCost ?? 0),
    totalAmount: Number(raw.totalAmount ?? 0),
    validUntil: raw.validUntil ? new Date(raw.validUntil).toISOString() : new Date().toISOString(),
    terms: String(raw.terms || ""),
    status: (raw.status as QuotationStatus) || "draft",
    paymentStatus: (raw.paymentStatus as QuotationPaymentStatus) || "unpaid",
    advancePaidAmount: Number(raw.advancePaidAmount ?? 0),
    utrNumber: raw.utrNumber ? String(raw.utrNumber) : null,
    buyerRemarks: raw.buyerRemarks ? String(raw.buyerRemarks) : null,
    convertedOrderId: raw.convertedOrderId ? String(raw.convertedOrderId) : null,
    convertedOrderNumber: raw.convertedOrderNumber ? String(raw.convertedOrderNumber) : null,
    adminNotes: raw.adminNotes ? String(raw.adminNotes) : null,
    createdAt: raw.createdAt ? new Date(raw.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: raw.updatedAt ? new Date(raw.updatedAt).toISOString() : new Date().toISOString(),
  };
}

const seedQuotations: Quotation[] = [
  normalizeQuotation({
    id: "qt-1001",
    quoteNumber: "RA-QT-260101",
    enquiryId: "enq-01",
    customerName: "Ramesh Chandra",
    businessName: "Chandra Ethnic Boutique",
    gstin: "09AABCC1234D1Z8",
    phone: "9876543210",
    email: "ramesh@chandraboutique.com",
    shippingAddress: "12, Aminabad High Street",
    shippingCity: "Lucknow",
    shippingState: "Uttar Pradesh",
    shippingPincode: "226018",
    items: [
      {
        productId: "prod-04",
        sku: "RA-DUP-004",
        hsnCode: "6214",
        title: "Chanderi Silk Golden Zari Border Women's Dupatta",
        colorName: "Royal Magenta",
        quantity: 50,
        unitPrice: 699,
        totalAmount: 34950,
      },
      {
        productId: "prod-01",
        sku: "RA-GAM-001",
        hsnCode: "5208",
        title: "Classic Bengal Cotton Gamcha - Heritage Red Check",
        colorName: "Traditional Red",
        quantity: 100,
        unitPrice: 149,
        totalAmount: 14900,
      },
    ],
    subtotal: 49850,
    gstPercent: 5,
    gstAmount: 2492.5,
    cgstAmount: 1246.25,
    sgstAmount: 1246.25,
    igstAmount: 0,
    isInterState: false,
    shippingCost: 800,
    totalAmount: 53143,
    validUntil: new Date(Date.now() + 15 * 86400 * 1000).toISOString(),
    terms: "50% advance for loom reservation, 50% prior to dispatch. Surface cargo delivery via Delhivery Express.",
    status: "sent",
    adminNotes: "Client requested delivery within 14 days for festive retail.",
    createdAt: new Date(Date.now() - 2 * 86400 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 2 * 86400 * 1000).toISOString(),
  }),
  normalizeQuotation({
    id: "qt-1002",
    quoteNumber: "RA-QT-260102",
    enquiryId: "enq-02",
    customerName: "Meenakshi Sundaram",
    businessName: "Dakshin Weaves & Crafts",
    gstin: "33AABCM9876E1Z4",
    phone: "9840123456",
    email: "procurement@dakshinweaves.com",
    shippingAddress: "45, Pondy Bazaar, T. Nagar",
    shippingCity: "Chennai",
    shippingState: "Tamil Nadu",
    shippingPincode: "600017",
    items: [
      {
        productId: "prod-02",
        sku: "RA-GAM-002",
        hsnCode: "5208",
        title: "Sambalpuri Handloom Pure Cotton Men's Gamcha",
        colorName: "Maroon & Black",
        quantity: 60,
        unitPrice: 219,
        totalAmount: 13140,
      },
      {
        productId: "prod-05",
        sku: "RA-DUP-005",
        hsnCode: "6214",
        title: "Kalamkari Handblock Printed Pure Cotton Dupatta",
        colorName: "Indigo Floral",
        quantity: 40,
        unitPrice: 429,
        totalAmount: 17160,
      },
    ],
    subtotal: 30300,
    gstPercent: 5,
    gstAmount: 1515,
    cgstAmount: 0,
    sgstAmount: 0,
    igstAmount: 1515,
    isInterState: true,
    shippingCost: 650,
    totalAmount: 32465,
    validUntil: new Date(Date.now() + 12 * 86400 * 1000).toISOString(),
    terms: "Full payment via RTGS before consignment dispatch. GST input tax invoice issued.",
    status: "accepted",
    adminNotes: "Sample swatch set delivered and approved by client.",
    createdAt: new Date(Date.now() - 4 * 86400 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 1 * 86400 * 1000).toISOString(),
  }),
];

function getStoredQuotations(): Quotation[] {
  const fromDisk = PersistentStore.readJson<any[]>(STORAGE_KEY);
  if (fromDisk && Array.isArray(fromDisk) && fromDisk.length > 0) {
    return fromDisk.map(normalizeQuotation);
  }
  PersistentStore.writeJson(STORAGE_KEY, seedQuotations);
  return seedQuotations;
}

function saveStoredQuotations(quotes: Quotation[]): void {
  PersistentStore.writeJson(STORAGE_KEY, quotes.map(normalizeQuotation));
}

export class QuotationService {
  static generateQuoteNumber(): string {
    const dateStr = new Date().toISOString().slice(2, 10).replace(/-/g, "");
    const random = Math.floor(100 + Math.random() * 900);
    return `RA-QT-${dateStr}-${random}`;
  }

  static async getAll(): Promise<Quotation[]> {
    const fileList = getStoredQuotations();
    const alive = await isDatabaseAlive();
    if (alive && db) {
      try {
        const rows = await db.query.quotations.findMany({
          orderBy: [desc(quotations.createdAt)],
        });
        if (rows && rows.length > 0) {
          const map = new Map<string, Quotation>();
          for (const f of fileList) map.set(f.id, f);
          for (const r of rows) map.set(r.id, normalizeQuotation(r));
          return Array.from(map.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        }
      } catch (err) {
        console.warn("[QuotationService] DB fetch fallback:", err);
      }
    }
    return fileList.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  static async getById(id: string): Promise<Quotation | null> {
    const all = await this.getAll();
    return all.find((q) => q.id === id) || null;
  }

  static async getByNumber(quoteNumber: string): Promise<Quotation | null> {
    const all = await this.getAll();
    const clean = quoteNumber.toUpperCase().trim();
    return all.find((q) => q.quoteNumber.toUpperCase() === clean) || null;
  }

  static async create(input: CreateQuotationInput): Promise<Quotation> {
    const quoteNumber = this.generateQuoteNumber();
    const normalizedItems: QuotationItem[] = input.items.map((i) => ({
      productId: i.productId,
      sku: i.sku || "RA-SKU",
      hsnCode: i.hsnCode || getProductHSN(i.sku),
      title: i.title,
      colorName: i.colorName || null,
      quantity: Number(i.quantity) || 1,
      unitPrice: Number(i.unitPrice) || 0,
      totalAmount: (Number(i.quantity) || 1) * (Number(i.unitPrice) || 0),
    }));

    const subtotal = normalizedItems.reduce((sum, item) => sum + item.totalAmount, 0);
    const settings = await SettingsService.getSettings();
    const gstPercent = input.gstPercent ?? settings.gstRate ?? 5;
    const supplierState = settings.storeState || "Uttar Pradesh";

    const gstCalc = calculateGstBreakdown(
      subtotal,
      gstPercent,
      input.shippingState,
      supplierState,
      false
    );

    const shippingCost = Number(input.shippingCost) || 0;
    const totalAmount = Math.round(subtotal + gstCalc.gstAmount + shippingCost);
    const validDays = input.validDays ?? 15;
    const validUntil = new Date(Date.now() + validDays * 86400 * 1000).toISOString();
    const now = new Date().toISOString();

    let newQuote: Quotation = normalizeQuotation({
      id: `qt-${Date.now()}`,
      quoteNumber,
      enquiryId: input.enquiryId || null,
      customerName: input.customerName.trim(),
      businessName: input.businessName?.trim() || null,
      gstin: input.gstin?.trim().toUpperCase() || null,
      phone: input.phone.trim(),
      email: input.email?.trim() || null,
      shippingAddress: input.shippingAddress?.trim() || null,
      shippingCity: input.shippingCity?.trim() || null,
      shippingState: input.shippingState?.trim() || null,
      shippingPincode: input.shippingPincode?.trim() || null,
      items: normalizedItems,
      subtotal,
      gstPercent,
      gstAmount: gstCalc.gstAmount,
      cgstAmount: gstCalc.cgstAmount,
      sgstAmount: gstCalc.sgstAmount,
      igstAmount: gstCalc.igstAmount,
      isInterState: gstCalc.isInterState,
      shippingCost,
      totalAmount,
      validUntil,
      terms:
        input.terms ||
        "50% advance upon loom booking, 50% prior to dispatch. Delivery time 10-14 working days. Freight extra at actuals.",
      status: "draft",
      paymentStatus: "unpaid",
      advancePaidAmount: 0,
      adminNotes: input.adminNotes?.trim() || null,
      createdAt: now,
      updatedAt: now,
    });

    const alive = await isDatabaseAlive();
    if (alive && db) {
      try {
        const [inserted] = await db
          .insert(quotations)
          .values({
            quoteNumber,
            enquiryId: newQuote.enquiryId || null,
            customerName: newQuote.customerName,
            businessName: newQuote.businessName || null,
            gstin: newQuote.gstin || null,
            phone: newQuote.phone,
            email: newQuote.email || null,
            shippingAddress: newQuote.shippingAddress || null,
            shippingCity: newQuote.shippingCity || null,
            shippingState: newQuote.shippingState || null,
            shippingPincode: newQuote.shippingPincode || null,
            itemsJson: newQuote.items,
            subtotal: newQuote.subtotal.toString(),
            gstPercent: newQuote.gstPercent.toString(),
            gstAmount: newQuote.gstAmount.toString(),
            cgstAmount: (newQuote.cgstAmount || 0).toString(),
            sgstAmount: (newQuote.sgstAmount || 0).toString(),
            igstAmount: (newQuote.igstAmount || 0).toString(),
            isInterState: Boolean(newQuote.isInterState),
            shippingCost: newQuote.shippingCost.toString(),
            totalAmount: newQuote.totalAmount.toString(),
            validUntil: new Date(validUntil),
            terms: newQuote.terms,
            status: newQuote.status,
            paymentStatus: newQuote.paymentStatus || "unpaid",
            advancePaidAmount: "0",
            adminNotes: newQuote.adminNotes || null,
          })
          .returning();

        if (inserted) {
          newQuote = normalizeQuotation(inserted);
        }
      } catch (err) {
        console.warn("[QuotationService] DB insert fallback:", err);
      }
    }

    const current = getStoredQuotations();
    saveStoredQuotations([newQuote, ...current.filter((q) => q.id !== newQuote.id)]);
    return newQuote;
  }

  static async updateStatus(
    id: string,
    status: QuotationStatus,
    adminNotes?: string
  ): Promise<Quotation | null> {
    const list = getStoredQuotations();
    const idx = list.findIndex((q) => q.id === id);
    if (idx === -1) return null;

    const updated = normalizeQuotation({
      ...list[idx],
      status,
      adminNotes: adminNotes !== undefined ? adminNotes : list[idx].adminNotes,
      updatedAt: new Date().toISOString(),
    });

    const alive = await isDatabaseAlive();
    if (alive && db) {
      try {
        await db
          .update(quotations)
          .set({
            status,
            adminNotes: updated.adminNotes,
            updatedAt: new Date(),
          })
          .where(eq(quotations.id, id));
      } catch (err) {
        console.warn("[QuotationService] DB updateStatus fallback:", err);
      }
    }

    list[idx] = updated;
    saveStoredQuotations(list);
    return updated;
  }

  static async requestRevision(id: string, buyerRemarks: string): Promise<Quotation | null> {
    const list = getStoredQuotations();
    const idx = list.findIndex((q) => q.id === id);
    if (idx === -1) return null;

    const updated = normalizeQuotation({
      ...list[idx],
      status: "revision_requested",
      buyerRemarks: buyerRemarks.trim(),
      updatedAt: new Date().toISOString(),
    });

    const alive = await isDatabaseAlive();
    if (alive && db) {
      try {
        await db
          .update(quotations)
          .set({
            status: "revision_requested",
            buyerRemarks: updated.buyerRemarks,
            updatedAt: new Date(),
          })
          .where(eq(quotations.id, id));
      } catch (err) {
        console.warn("[QuotationService] DB requestRevision fallback:", err);
      }
    }

    list[idx] = updated;
    saveStoredQuotations(list);
    return updated;
  }

  static async submitPaymentProof(
    id: string,
    utrNumber: string,
    advancePaidAmount: number
  ): Promise<Quotation | null> {
    const list = getStoredQuotations();
    const idx = list.findIndex((q) => q.id === id);
    if (idx === -1) return null;

    const cleanAmount = Math.max(1, Number(advancePaidAmount) || 0);
    const isFull = cleanAmount >= list[idx].totalAmount;

    const updated = normalizeQuotation({
      ...list[idx],
      status: list[idx].status === "draft" || list[idx].status === "sent" ? "accepted" : list[idx].status,
      paymentStatus: isFull ? "advance_submitted" : "advance_submitted",
      utrNumber: utrNumber.trim().toUpperCase(),
      advancePaidAmount: cleanAmount,
      updatedAt: new Date().toISOString(),
    });

    const alive = await isDatabaseAlive();
    if (alive && db) {
      try {
        await db
          .update(quotations)
          .set({
            status: updated.status,
            paymentStatus: updated.paymentStatus,
            utrNumber: updated.utrNumber,
            advancePaidAmount: cleanAmount.toString(),
            updatedAt: new Date(),
          })
          .where(eq(quotations.id, id));
      } catch (err) {
        console.warn("[QuotationService] DB submitPaymentProof fallback:", err);
      }
    }

    list[idx] = updated;
    saveStoredQuotations(list);
    return updated;
  }

  /**
   * Converts an accepted wholesale quotation into an active Order in OrderService.
   */
  static async convertToOrder(id: string): Promise<{ quotation: Quotation; order: Order } | null> {
    const list = getStoredQuotations();
    const idx = list.findIndex((q) => q.id === id);
    if (idx === -1) return null;

    const quote = list[idx];
    if (quote.convertedOrderId && quote.convertedOrderNumber) {
      const existingOrder = await OrderService.getOrderByNumber(quote.convertedOrderNumber);
      if (existingOrder) {
        return { quotation: quote, order: existingOrder };
      }
    }

    const order = await OrderService.createOrder({
      customerName: quote.customerName,
      customerPhone: quote.phone,
      customerEmail: quote.email,
      buyerBusinessName: quote.businessName,
      buyerGstin: quote.gstin,
      shippingAddress: quote.shippingAddress || "B2B Trade Consignment Dispatch",
      shippingCity: quote.shippingCity || "Varanasi",
      shippingState: quote.shippingState || "Uttar Pradesh",
      shippingPincode: quote.shippingPincode || "221001",
      totalAmount: quote.totalAmount,
      mrpTotal: quote.totalAmount,
      savingsTotal: 0,
      shippingFee: quote.shippingCost,
      paymentGateway: "cod",
      paymentStatus:
        quote.advancePaidAmount && quote.advancePaidAmount >= quote.totalAmount ? "paid" : "pending",
      orderStatus: "confirmed",
      items: quote.items.map((item) => ({
        productId: item.productId || item.sku,
        sku: item.sku,
        title: item.title,
        colorName: item.colorName || undefined,
        quantity: item.quantity,
        sellingPrice: item.unitPrice,
        mrp: item.unitPrice,
      })),
      notes: `Converted from B2B Quotation #${quote.quoteNumber}${
        quote.utrNumber ? ` | RTGS/UTR Ref: ${quote.utrNumber} (Paid ₹${quote.advancePaidAmount || 0})` : ""
      }`,
    });

    const updatedQuote = normalizeQuotation({
      ...quote,
      status: "converted",
      paymentStatus: quote.utrNumber ? "advance_verified" : quote.paymentStatus,
      convertedOrderId: order.id,
      convertedOrderNumber: order.orderNumber,
      updatedAt: new Date().toISOString(),
    });

    const alive = await isDatabaseAlive();
    if (alive && db) {
      try {
        await db
          .update(quotations)
          .set({
            status: "converted",
            paymentStatus: updatedQuote.paymentStatus,
            convertedOrderId: order.id,
            convertedOrderNumber: order.orderNumber,
            updatedAt: new Date(),
          })
          .where(eq(quotations.id, id));
      } catch (err) {
        console.warn("[QuotationService] DB convertToOrder fallback:", err);
      }
    }

    list[idx] = updatedQuote;
    saveStoredQuotations(list);

    return { quotation: updatedQuote, order };
  }

  static async delete(id: string): Promise<boolean> {
    const list = getStoredQuotations();
    const filtered = list.filter((q) => q.id !== id);
    if (filtered.length === list.length) return false;

    const alive = await isDatabaseAlive();
    if (alive && db) {
      try {
        await db.delete(quotations).where(eq(quotations.id, id));
      } catch (err) {
        console.warn("[QuotationService] DB delete fallback:", err);
      }
    }

    saveStoredQuotations(filtered);
    return true;
  }
}
