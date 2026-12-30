import { PersistentStore } from "@/lib/storage/persistentStore";

export type StockAlertStatus = "waiting" | "notified";

export interface StockAlertEntry {
  id: string;
  productId: string;
  productSlug: string;
  productTitle: string;
  contact: string;
  contactType: "email" | "phone";
  status: StockAlertStatus;
  createdAt: string;
  notifiedAt: string | null;
}

const STORAGE_KEY = "stock_alerts.json";

function normalizeContact(raw: string): { contact: string; contactType: "email" | "phone" } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.includes("@")) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) return null;
    return { contact: trimmed.toLowerCase(), contactType: "email" };
  }

  const digits = trimmed.replace(/^\+?91[\s-]?/, "").replace(/[^0-9]/g, "");
  if (/^[6-9]\d{9}$/.test(digits)) {
    return { contact: digits, contactType: "phone" };
  }

  return null;
}

export class StockAlertService {
  private static getStore(): StockAlertEntry[] {
    return PersistentStore.read<StockAlertEntry[]>(STORAGE_KEY, []);
  }

  private static saveStore(list: StockAlertEntry[]): void {
    PersistentStore.write(STORAGE_KEY, list);
  }

  static subscribe(input: {
    productId: string;
    productSlug: string;
    productTitle: string;
    contact: string;
  }): { ok: boolean; alert?: StockAlertEntry; alreadyRegistered?: boolean; message: string } {
    const normalized = normalizeContact(input.contact);
    if (!normalized) {
      return {
        ok: false,
        message: "Please enter a valid email address or 10-digit Indian mobile number.",
      };
    }

    const list = this.getStore();
    const existing = list.find(
      (a) =>
        a.productId === input.productId &&
        a.contact === normalized.contact &&
        a.status === "waiting"
    );

    if (existing) {
      return {
        ok: true,
        alert: existing,
        alreadyRegistered: true,
        message: `You are already on the priority restock alert list for "${input.productTitle}".`,
      };
    }

    const created: StockAlertEntry = {
      id: `stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      productId: input.productId,
      productSlug: input.productSlug,
      productTitle: input.productTitle,
      contact: normalized.contact,
      contactType: normalized.contactType,
      status: "waiting",
      createdAt: new Date().toISOString(),
      notifiedAt: null,
    };

    list.unshift(created);
    this.saveStore(list);

    return {
      ok: true,
      alert: created,
      alreadyRegistered: false,
      message: `We'll notify ${normalized.contact} as soon as fresh "${input.productTitle}" weave stock arrives.`,
    };
  }

  static getAll(): StockAlertEntry[] {
    return this.getStore();
  }

  static getPendingCountByProduct(): Record<string, number> {
    const list = this.getStore();
    const counts: Record<string, number> = {};
    for (const item of list) {
      if (item.status === "waiting") {
        counts[item.productId] = (counts[item.productId] || 0) + 1;
      }
    }
    return counts;
  }

  static markNotifiedForProduct(productId: string): number {
    const list = this.getStore();
    const now = new Date().toISOString();
    let updatedCount = 0;

    const next = list.map((entry) => {
      if (entry.productId === productId && entry.status === "waiting") {
        updatedCount += 1;
        return { ...entry, status: "notified" as const, notifiedAt: now };
      }
      return entry;
    });

    if (updatedCount > 0) {
      this.saveStore(next);
    }
    return updatedCount;
  }
}
