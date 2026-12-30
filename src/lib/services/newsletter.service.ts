import crypto from "crypto";
import { PersistentStore } from "@/lib/storage/persistentStore";

export type NewsletterSegment = "retail" | "wholesale";
export type NewsletterStatus = "active" | "unsubscribed";

export interface NewsletterSubscriber {
  id: string;
  email: string;
  name?: string | null;
  segment: NewsletterSegment;
  status: NewsletterStatus;
  source: string;
  unsubscribeToken: string;
  subscribedAt: string;
  unsubscribedAt: string | null;
}

const NEWSLETTER_FILE = "newsletter_subscribers.json";

export class NewsletterService {
  private static getStore(): NewsletterSubscriber[] {
    return PersistentStore.read<NewsletterSubscriber[]>(NEWSLETTER_FILE, []);
  }

  private static saveStore(list: NewsletterSubscriber[]): void {
    PersistentStore.write(NEWSLETTER_FILE, list);
  }

  static subscribe(input: {
    email: string;
    name?: string | null;
    segment?: NewsletterSegment;
    source?: string;
  }): { subscriber: NewsletterSubscriber; alreadySubscribed: boolean } {
    const cleanEmail = input.email.trim().toLowerCase();
    const segment: NewsletterSegment =
      input.segment === "wholesale" ? "wholesale" : "retail";
    const source = (input.source || "footer").trim().slice(0, 64);

    const list = this.getStore();
    const existingIdx = list.findIndex((s) => s.email === cleanEmail);
    const now = new Date().toISOString();

    if (existingIdx !== -1) {
      const existing = list[existingIdx];
      const wasActive = existing.status === "active";
      list[existingIdx] = {
        ...existing,
        name: input.name !== undefined ? input.name : existing.name,
        segment,
        status: "active",
        unsubscribedAt: null,
        subscribedAt: wasActive ? existing.subscribedAt : now,
      };
      this.saveStore(list);
      return { subscriber: list[existingIdx], alreadySubscribed: wasActive };
    }

    const created: NewsletterSubscriber = {
      id: `sub-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
      email: cleanEmail,
      name: input.name || null,
      segment,
      status: "active",
      source,
      unsubscribeToken: crypto.randomBytes(16).toString("hex"),
      subscribedAt: now,
      unsubscribedAt: null,
    };

    list.unshift(created);
    this.saveStore(list);
    return { subscriber: created, alreadySubscribed: false };
  }

  static unsubscribe(emailOrToken: string): {
    success: boolean;
    subscriber?: NewsletterSubscriber;
    message: string;
  } {
    const target = emailOrToken.trim();
    if (!target) {
      return { success: false, message: "Email or unsubscribe token is required." };
    }

    const list = this.getStore();
    const lowerTarget = target.toLowerCase();
    const idx = list.findIndex(
      (s) => s.email === lowerTarget || s.unsubscribeToken === target
    );

    if (idx === -1) {
      return {
        success: false,
        message: "No subscription matching that email or token was found.",
      };
    }

    if (list[idx].status === "unsubscribed") {
      return {
        success: true,
        subscriber: list[idx],
        message: `${list[idx].email} is already unsubscribed.`,
      };
    }

    list[idx] = {
      ...list[idx],
      status: "unsubscribed",
      unsubscribedAt: new Date().toISOString(),
    };
    this.saveStore(list);

    return {
      success: true,
      subscriber: list[idx],
      message: `${list[idx].email} has been unsubscribed from future newsletters.`,
    };
  }

  static getSubscribers(limit = 200, status?: NewsletterStatus): NewsletterSubscriber[] {
    const list = this.getStore();
    const filtered = status ? list.filter((s) => s.status === status) : list;
    return filtered.slice(0, Math.min(Math.max(limit, 1), 500));
  }

  static getStats(): {
    total: number;
    active: number;
    unsubscribed: number;
    wholesaleActive: number;
    retailActive: number;
  } {
    const list = this.getStore();
    const active = list.filter((s) => s.status === "active");
    return {
      total: list.length,
      active: active.length,
      unsubscribed: list.length - active.length,
      wholesaleActive: active.filter((s) => s.segment === "wholesale").length,
      retailActive: active.filter((s) => s.segment === "retail").length,
    };
  }
}
