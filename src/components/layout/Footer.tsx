"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  MessageCircle,
  ShieldCheck,
  Truck,
  HeartHandshake,
  Mail,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
} from "lucide-react";

export const Footer: React.FC = () => {
  const [email, setEmail] = useState("");
  const [segment, setSegment] = useState<"retail" | "wholesale">("retail");
  const [mode, setMode] = useState<"subscribe" | "unsubscribe">("subscribe");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) return;

    setSubmitting(true);
    setFeedback(null);

    try {
      const endpoint =
        mode === "subscribe" ? "/api/newsletter" : "/api/newsletter/unsubscribe";
      const payload =
        mode === "subscribe"
          ? { email: cleanEmail, segment, source: "footer" }
          : { emailOrToken: cleanEmail };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (res.ok && json.success) {
        setFeedback({
          type: "success",
          text:
            json.message ||
            (mode === "subscribe"
              ? "Subscribed to RA Universal updates!"
              : "You have been unsubscribed."),
        });
        setEmail("");
      } else {
        setFeedback({
          type: "error",
          text: json?.error?.message || "Unable to update subscription right now.",
        });
      }
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while updating newsletter preference.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-neutral-900 text-neutral-300 pt-12 pb-8 border-t border-neutral-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Trust Markers Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pb-10 border-b border-neutral-800">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-accent-gold flex-shrink-0" />
            <div>
              <h4 className="text-sm font-semibold text-white">100% Handloom</h4>
              <p className="text-xs text-neutral-400 mt-0.5">
                Authentic natural weaves directly from regional artisans.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Truck className="w-6 h-6 text-accent-gold flex-shrink-0" />
            <div>
              <h4 className="text-sm font-semibold text-white">Pan-India Delivery</h4>
              <p className="text-xs text-neutral-400 mt-0.5">
                Free shipping across India on orders above ₹499.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <HeartHandshake className="w-6 h-6 text-accent-gold flex-shrink-0" />
            <div>
              <h4 className="text-sm font-semibold text-white">Direct Weaver Pay</h4>
              <p className="text-xs text-neutral-400 mt-0.5">
                Fair wages supporting rural Indian handloom communities.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <MessageCircle className="w-6 h-6 text-semantic-whatsapp flex-shrink-0" />
            <div>
              <h4 className="text-sm font-semibold text-white">WhatsApp Support</h4>
              <p className="text-xs text-neutral-400 mt-0.5">
                Instant personalized order tracking and sizing assistance.
              </p>
            </div>
          </div>
        </div>

        {/* Newsletter Opt-In & Unsubscribe Bar */}
        <div className="py-8 border-b border-neutral-800">
          <div className="bg-neutral-800/70 border border-neutral-700/80 rounded-[10px] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-lg">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-accent-gold">
                <Mail className="w-3.5 h-3.5" />
                <span>Handloom Dispatch &amp; B2B Rate Alerts</span>
              </div>
              <h4 className="font-serif text-lg sm:text-xl font-bold text-white">
                {mode === "subscribe"
                  ? "Receive New Loom Drops & Seasonal Wholesale Catalogues"
                  : "Manage or Unsubscribe Email Preferences"}
              </h4>
              <p className="text-xs text-neutral-400">
                {mode === "subscribe"
                  ? "Opt in for retail festive offers or monthly B2B lot sheets. Zero spam, unsubscribe in one click anytime."
                  : "Enter your subscribed email address below to opt out immediately from all RA Universal dispatches."}
              </p>
            </div>

            <form onSubmit={handleNewsletterSubmit} className="w-full lg:w-auto lg:min-w-[420px] space-y-2.5">
              {mode === "subscribe" && (
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="text-neutral-400">Alert preference:</span>
                  <button
                    type="button"
                    onClick={() => setSegment("retail")}
                    className={`px-2.5 py-1 rounded border font-semibold transition-colors ${
                      segment === "retail"
                        ? "bg-accent-gold text-neutral-950 border-accent-gold"
                        : "bg-neutral-900 text-neutral-300 border-neutral-700 hover:border-neutral-500"
                    }`}
                  >
                    B2C Retail Deals
                  </button>
                  <button
                    type="button"
                    onClick={() => setSegment("wholesale")}
                    className={`px-2.5 py-1 rounded border font-semibold transition-colors ${
                      segment === "wholesale"
                        ? "bg-accent-gold text-neutral-950 border-accent-gold"
                        : "bg-neutral-900 text-neutral-300 border-neutral-700 hover:border-neutral-500"
                    }`}
                  >
                    B2B Wholesale Lots
                  </button>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    mode === "subscribe"
                      ? "Enter your email address..."
                      : "Enter email to unsubscribe..."
                  }
                  aria-label="Newsletter email address"
                  className="flex-1 px-3.5 py-2.5 rounded-[6px] bg-neutral-900 border border-neutral-700 text-white placeholder-neutral-500 text-xs focus:outline-none focus:ring-2 focus:ring-accent-gold"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className={`px-4 py-2.5 rounded-[6px] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 min-h-[44px] sm:min-h-0 ${
                    mode === "subscribe"
                      ? "bg-accent-gold hover:bg-amber-400 text-neutral-950"
                      : "bg-neutral-700 hover:bg-neutral-600 text-white"
                  }`}
                >
                  <span>
                    {submitting
                      ? "Processing..."
                      : mode === "subscribe"
                      ? "Subscribe"
                      : "Confirm Unsubscribe"}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === "subscribe" ? "unsubscribe" : "subscribe");
                    setFeedback(null);
                  }}
                  className="text-neutral-400 hover:text-white underline"
                >
                  {mode === "subscribe"
                    ? "Want to opt out? Unsubscribe here"
                    : "Back to subscribe"}
                </button>
                <Link href="/privacy-policy" className="text-neutral-400 hover:text-white">
                  Privacy Policy
                </Link>
              </div>

              {feedback && (
                <div
                  className={`p-2.5 rounded-[6px] text-[11px] flex items-center gap-2 ${
                    feedback.type === "success"
                      ? "bg-emerald-950/60 border border-emerald-700 text-emerald-200"
                      : "bg-red-950/60 border border-red-700 text-red-200"
                  }`}
                >
                  {feedback.type === "success" ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}
            </form>
          </div>
        </div>

        {/* Links Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 py-10">
          <div>
            <span className="font-serif text-xl font-bold text-white tracking-tight">
              RA Universal
            </span>
            <p className="mt-3 text-xs text-neutral-400 leading-relaxed">
              Celebrating India&apos;s rich textile heritage. Bringing breathable Men&apos;s Gamchas and graceful Women&apos;s Dupattas &amp; Scarves directly from the loom to your wardrobe.
            </p>
          </div>

          <div>
            <h5 className="text-xs font-bold uppercase tracking-wider text-white mb-3">
              Collections
            </h5>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/shop?category=mens_gamcha" className="hover:text-white transition-colors">
                  Men&apos;s Cotton Gamchas
                </Link>
              </li>
              <li>
                <Link href="/shop?category=womens_dupatta" className="hover:text-white transition-colors">
                  Women&apos;s Dupattas &amp; Scarves
                </Link>
              </li>
              <li>
                <Link href="/shop?badge=best-selling" className="hover:text-white transition-colors">
                  Best Selling Weaves
                </Link>
              </li>
              <li>
                <Link href="/shop?badge=sale" className="hover:text-white transition-colors">
                  Festival Deals &amp; Offers
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h5 className="text-xs font-bold uppercase tracking-wider text-white mb-3">
              Company &amp; Wholesale
            </h5>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/about" className="hover:text-white transition-colors">
                  About Our Brand
                </Link>
              </li>
              <li>
                <Link href="/b2b" className="hover:text-white transition-colors">
                  B2B Bulk Wholesale
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white transition-colors">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href="/admin/login" className="hover:text-white transition-colors">
                  Admin Portal Login
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h5 className="text-xs font-bold uppercase tracking-wider text-white mb-3">
              Customer Support
            </h5>
            <ul className="space-y-2 text-xs mb-4">
              <li>
                <Link href="/tracking" className="hover:text-white transition-colors">
                  Track Order Pipeline
                </Link>
              </li>
              <li>
                <Link href="/returns" className="hover:text-white transition-colors">
                  7-Day Return / Replacement
                </Link>
              </li>
              <li>
                <Link href="/account/wishlist" className="hover:text-white transition-colors">
                  My Saved Wishlist
                </Link>
              </li>
            </ul>
            <a
              href="https://wa.me/917388553867"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-semantic-whatsapp text-white text-xs font-bold rounded hover:opacity-95 transition-opacity"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Chat on WhatsApp</span>
            </a>
          </div>
        </div>

        {/* Bottom Bar & Legal Compliance Links */}
        <div className="pt-8 border-t border-neutral-800 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <p>© {new Date().getFullYear()} RA Universal Handlooms. Handcrafted in India. All rights reserved.</p>

          <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-neutral-400">
            <Link href="/privacy-policy" className="hover:text-white transition-colors">
              Privacy Policy
            </Link>
            <span>•</span>
            <Link href="/terms" className="hover:text-white transition-colors">
              Terms &amp; Conditions
            </Link>
            <span>•</span>
            <Link href="/shipping-policy" className="hover:text-white transition-colors">
              Shipping &amp; Delivery
            </Link>
            <span>•</span>
            <Link href="/return-refund-policy" className="hover:text-white transition-colors">
              Returns &amp; Refunds
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
