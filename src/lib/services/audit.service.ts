import { PersistentStore } from "@/lib/storage/persistentStore";

export type AuditAction =
  | "ORDER_STATUS_UPDATED"
  | "ORDER_TRACKING_UPDATED"
  | "ORDER_CANCELLED_STOCK_RESTORED"
  | "CUSTOMER_ORDER_CANCELLED"
  | "RAZORPAY_WEBHOOK_PROCESSED"
  | "RETURN_STATUS_UPDATED"
  | "PRODUCT_CREATED"
  | "PRODUCT_UPDATED"
  | "PRODUCT_DELETED"
  | "QUOTATION_CREATED"
  | "QUOTATION_UPDATED"
  | "QUOTATION_CONVERTED"
  | "SETTINGS_UPDATED"
  | "OFFER_UPDATED"
  | "COUPON_CREATED"
  | "COUPON_UPDATED"
  | "COUPON_DELETED"
  | "PASSWORD_ROTATED"
  | "PASSWORD_RESET_COMPLETED"
  | "BACKUP_EXPORTED";

export interface AuditLogEntry {
  id: string;
  action: AuditAction;
  actorId: string;
  actorName: string;
  actorRole: string;
  targetType: "order" | "product" | "quotation" | "settings" | "user";
  targetId: string;
  summary: string;
  createdAt: string;
}

const STORAGE_KEY = "audit_logs.json";
const MAX_AUDIT_RECORDS = 500;

function readLogs(): AuditLogEntry[] {
  const logs = PersistentStore.readJson<AuditLogEntry[]>(STORAGE_KEY);
  return Array.isArray(logs) ? logs : [];
}

export class AuditService {
  static async record(input: Omit<AuditLogEntry, "id" | "createdAt">): Promise<AuditLogEntry> {
    const entry: AuditLogEntry = {
      ...input,
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };

    try {
      const existing = readLogs();
      const updated = [entry, ...existing].slice(0, MAX_AUDIT_RECORDS);
      PersistentStore.writeJson(STORAGE_KEY, updated);
    } catch (err) {
      console.warn("[AuditService] Failed to persist audit entry:", err);
    }

    return entry;
  }

  static async getLogs(limit: number = 50, actionFilter?: string): Promise<AuditLogEntry[]> {
    const logs = readLogs();
    const filtered = actionFilter
      ? logs.filter((l) => l.action === actionFilter)
      : logs;
    return filtered.slice(0, Math.max(1, limit));
  }
}
