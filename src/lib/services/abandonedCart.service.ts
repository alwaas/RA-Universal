import crypto from "crypto";
import { PersistentStore } from "@/lib/storage/persistentStore";

export type AbandonedCartStatus = "abandoned" | "recovered";

export interface AbandonedCartItemSnapshot {
  productId: string;
  sku?: string;
  title: string;
  slug: string;
  imageUrl: string;
  colorName?: string;
  mrp: number;
  sellingPrice: number;
  quantity: number;
}

export interface AbandonedCartRecord {
  id: string;
  recoveryToken: string;
  contact: string;
  contactType: "email" | "phone";
  customerName?: string | null;
  items: AbandonedCartItemSnapshot[];
  subtotal: number;
  status: AbandonedCartStatus;
  createdAt: string;
  updatedAt: string;
  recoveredAt: string | null;
}

const STORAGE_KEY = "abandoned_carts.json";

function normalizeContact(raw: string): { contact: string; contactType: "email" | "phone" } | null {
  const trimmed = (raw || "").trim();
  if (!trimmed) return null;

  if (trimmed.includes("@")) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return null;
    return { contact: trimmed.toLowerCase(), contactType: "email" };
  }

  const digits = trimmed.replace(/^\+?91[\s-]?/, "").replace(/[^0-9]/g, "");
  if (/^[6-9]\d{9}$/.test(digits)) {
    return { contact: digits, contactType: "phone" };
  }

  return null;
}

export class AbandonedCartService {
  private static getStore(): AbandonedCartRecord[] {
    return PersistentStore.read<AbandonedCartRecord[]>(STORAGE_KEY, []);
  }

  private static saveStore(list: AbandonedCartRecord[]): void {
    PersistentStore.write(STORAGE_KEY, list);
  }

  static saveSnapshot(input: {
    contact: string;
    customerName?: string | null;
    items: AbandonedCartItemSnapshot[];
  }): { ok: boolean; record?: AbandonedCartRecord; message: string } {
    const normalized = normalizeContact(input.contact);
    if (!normalized) {
      return {
        ok: false,
        message: "Please provide a valid email address or 10-digit Indian mobile number.",
      };
    }

    if (!Array.isArray(input.items) || input.items.length === 0) {
      return {
        ok: false,
        message: "Cannot save an empty shopping bag.",
      };
    }

    const subtotal = input.items.reduce(
      (sum, item) => sum + Number(item.sellingPrice || 0) * Number(item.quantity || 1),
      0
    );

    const list = this.getStore();
    const existingIdx = list.findIndex(
      (entry) => entry.contact === normalized.contact && entry.status === "abandoned"
    );
    const now = new Date().toISOString();

    if (existingIdx !== -1) {
      const updated: AbandonedCartRecord = {
        ...list[existingIdx],
        customerName: input.customerName || list[existingIdx].customerName,
        items: input.items,
        subtotal,
        updatedAt: now,
      };
      list[existingIdx] = updated;
      this.saveStore(list);
      return {
        ok: true,
        record: updated,
        message: "Saved shopping bag reminder updated.",
      };
    }

    const created: AbandonedCartRecord = {
      id: `abc-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
      recoveryToken: `rec_${crypto.randomBytes(8).toString("hex")}`,
      contact: normalized.contact,
      contactType: normalized.contactType,
      customerName: input.customerName?.trim() || null,
      items: input.items,
      subtotal,
      status: "abandoned",
      createdAt: now,
      updatedAt: now,
      recoveredAt: null,
    };

    list.unshift(created);
    this.saveStore(list.slice(0, 300));
    return {
      ok: true,
      record: created,
      message: "Shopping bag saved! Use your recovery link anytime to restore these items.",
    };
  }

  static getByToken(token: string): AbandonedCartRecord | null {
    const clean = (token || "").trim();
    if (!clean) return null;
    const list = this.getStore();
    return list.find((r) => r.recoveryToken === clean) || null;
  }

  static markRecoveredByContact(contacts: (string | null | undefined)[]): number {
    const normalizedContacts = contacts
      .map((c) => normalizeContact(c || "")?.contact)
      .filter((c): c is string => Boolean(c));

    if (normalizedContacts.length === 0) return 0;

    const list = this.getStore();
    const now = new Date().toISOString();
    let count = 0;

    const next = list.map((entry) => {
      if (entry.status === "abandoned" && normalizedContacts.includes(entry.contact)) {
        count += 1;
        return {
          ...entry,
          status: "recovered" as const,
          recoveredAt: now,
          updatedAt: now,
        };
      }
      return entry;
    });

    if (count > 0) {
      this.saveStore(next);
    }
    return count;
  }

  static getSummary(): {
    abandonedCount: number;
    recoveredCount: number;
    recoverableRevenue: number;
    recentAbandoned: AbandonedCartRecord[];
  } {
    const list = this.getStore();
    const abandoned = list.filter((r) => r.status === "abandoned");
    const recovered = list.filter((r) => r.status === "recovered");
    const recoverableRevenue = abandoned.reduce((sum, r) => sum + (r.subtotal || 0), 0);

    return {
      abandonedCount: abandoned.length,
      recoveredCount: recovered.length,
      recoverableRevenue,
      recentAbandoned: abandoned.slice(0, 25),
    };
  }
}
