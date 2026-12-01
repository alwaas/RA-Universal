"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  FileText,
  Printer,
  CheckCircle2,
  MessageCircle,
  ArrowLeft,
  AlertTriangle,
  Edit3,
  Landmark,
  Truck,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { toast } from "@/lib/store/useToastStore";
import { formatINR } from "@/lib/formatters";
import { calculateGstBreakdown, getProductHSN } from "@/lib/pricing/wholesale";
import type { Quotation, StoreSettings } from "@/types";

export default function WholesaleQuotePage({
  params,
}: {
  params: { quoteNumber: string };
}) {
  const [quote, setQuote] = useState<Quotation | null>(null);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAccepting, setIsAccepting] = useState(false);

  // Revision request state
  const [showRevisionBox, setShowRevisionBox] = useState(false);
  const [revisionRemarks, setRevisionRemarks] = useState("");
  const [isSubmittingRevision, setIsSubmittingRevision] = useState(false);

  // RTGS/NEFT UTR payment submission state
  const [showUtrBox, setShowUtrBox] = useState(false);
  const [utrNumber, setUtrNumber] = useState("");
  const [advancePaidAmount, setAdvancePaidAmount] = useState<number>(0);
  const [isSubmittingUtr, setIsSubmittingUtr] = useState(false);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [quoteRes, settingsRes] = await Promise.all([
          fetch(`/api/quotations/${params.quoteNumber}`),
          fetch("/api/settings"),
        ]);
        const quoteData = await quoteRes.json();
        if (quoteRes.ok && quoteData.success && quoteData.data) {
          setQuote(quoteData.data);
          setAdvancePaidAmount(Math.round(quoteData.data.totalAmount * 0.5));
        } else {
          setError(quoteData.error?.message || "Quotation not found or link has expired.");
        }

        if (settingsRes.ok) {
          const settingsJson = await settingsRes.json();
          if (settingsJson.success && settingsJson.data) {
            setSettings(settingsJson.data);
          }
        }
      } catch {
        setError("Network error loading wholesale quotation.");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [params.quoteNumber]);

  const handlePrint = () => {
    window.print();
  };

  const handleAccept = async () => {
    if (!quote) return;
    try {
      setIsAccepting(true);
      const res = await fetch(`/api/quotations/${params.quoteNumber}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "accept" }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setQuote(data.data);
        toast.success("Quotation accepted! You may now submit advance RTGS/NEFT UTR details below.");
        setShowUtrBox(true);
      } else {
        toast.error(data.error?.message || "Failed to update quotation acceptance.");
      }
    } catch {
      toast.error("Network error submitting acceptance.");
    } finally {
      setIsAccepting(false);
    }
  };

  const handleRequestRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revisionRemarks.trim()) return;
    try {
      setIsSubmittingRevision(true);
      const res = await fetch(`/api/quotations/${params.quoteNumber}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "request_revision", remarks: revisionRemarks }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setQuote(data.data);
        setShowRevisionBox(false);
        toast.success("Revision request submitted to RA Trade Desk.");
      } else {
        toast.error(data.error?.message || "Failed to submit revision request.");
      }
    } catch {
      toast.error("Network error submitting revision.");
    } finally {
      setIsSubmittingRevision(false);
    }
  };

  const handleSubmitUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!utrNumber.trim() || advancePaidAmount <= 0) return;
    try {
      setIsSubmittingUtr(true);
      const res = await fetch(`/api/quotations/${params.quoteNumber}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_utr",
          utrNumber: utrNumber.trim(),
          advancePaidAmount,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setQuote(data.data);
        setShowUtrBox(false);
        toast.success("Payment UTR recorded! Loom scheduling will begin after reconciliation.");
      } else {
        toast.error(data.error?.message || "Failed to record payment reference.");
      }
    } catch {
      toast.error("Network error recording UTR.");
    } finally {
      setIsSubmittingUtr(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-4 space-y-3">
        <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-neutral-500 font-medium">Retrieving official wholesale quotation...</p>
      </div>
    );
  }

  if (error || !quote) {
    return (
      <div className="max-w-md mx-auto py-16 px-4 text-center space-y-4">
        <div className="w-12 h-12 bg-amber-50 text-amber-700 rounded-full flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h1 className="font-serif text-2xl font-bold text-neutral-900">Quotation Not Found</h1>
        <p className="text-xs text-neutral-600 leading-relaxed">
          {error || "The requested quotation link may be invalid or has been archived."}
        </p>
        <div className="pt-2">
          <Link href="/b2b">
            <Button variant="primary" size="sm">
              Request New Wholesale Quote
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const isExpired = new Date(quote.validUntil).getTime() < Date.now();
  const formattedCreated = new Date(quote.createdAt).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const formattedValidUntil = new Date(quote.validUntil).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const waPhone = (settings?.whatsappNumber || process.env.NEXT_PUBLIC_WHATSAPP_PHONE || "919876543210").replace(
    /[^0-9]/g,
    ""
  );
  const whatsappConfirmLink = `https://wa.me/${waPhone}?text=${encodeURIComponent(
    `Namaste RA Heritage Trade Desk,\nRegarding Wholesale Quotation #${quote.quoteNumber} for ₹${quote.totalAmount}.\n` +
      `Business: ${quote.businessName || quote.customerName}\n` +
      (quote.utrNumber ? `UTR Reference: ${quote.utrNumber} (₹${quote.advancePaidAmount})\n` : "") +
      `Status: Confirming proforma quotation terms. Please confirm dispatch schedule.`
  )}`;

  const gstBreakdown = calculateGstBreakdown(
    quote.subtotal,
    quote.gstPercent,
    quote.shippingState,
    settings?.storeState || "Uttar Pradesh",
    false
  );
  const isInterState = quote.isInterState ?? gstBreakdown.isInterState;
  const cgstAmt = quote.cgstAmount ?? gstBreakdown.cgstAmount;
  const sgstAmt = quote.sgstAmount ?? gstBreakdown.sgstAmount;
  const igstAmt = quote.igstAmount ?? gstBreakdown.igstAmount;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:py-12 print:p-0 print:max-w-none">
      {/* Top Action Bar (Hidden when printing) */}
      <div className="bg-white border border-neutral-300 rounded-[8px] p-4 mb-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/b2b"
            className="text-xs text-neutral-600 hover:text-neutral-900 flex items-center gap-1 font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Wholesale Hub</span>
          </Link>
          <span className="text-neutral-300">|</span>
          <span className="text-xs font-mono font-bold text-neutral-900">#{quote.quoteNumber}</span>
          <span
            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
              quote.status === "converted"
                ? "bg-purple-100 text-purple-900 border border-purple-300"
                : quote.status === "accepted"
                ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                : quote.status === "revision_requested"
                ? "bg-orange-100 text-orange-800 border border-orange-300"
                : quote.status === "rejected"
                ? "bg-red-100 text-red-800 border border-red-300"
                : isExpired
                ? "bg-neutral-100 text-neutral-600 border border-neutral-300"
                : "bg-blue-100 text-blue-800 border border-blue-300"
            }`}
          >
            {isExpired && quote.status === "sent" ? "Expired" : quote.status.replace("_", " ")}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {quote.status !== "accepted" && quote.status !== "converted" && !isExpired && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleAccept}
              isLoading={isAccepting}
              className="bg-emerald-700 hover:bg-emerald-800 text-white flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Accept Quotation</span>
            </Button>
          )}

          {quote.status !== "converted" && quote.status !== "rejected" && !isExpired && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setShowUtrBox(!showUtrBox);
                  setShowRevisionBox(false);
                }}
                className="flex items-center gap-1.5 text-amber-900 border-amber-300 bg-amber-50 hover:bg-amber-100"
              >
                <Landmark className="w-3.5 h-3.5" />
                <span>{quote.utrNumber ? "Update Payment UTR" : "Submit Advance UTR"}</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setShowRevisionBox(!showRevisionBox);
                  setShowUtrBox(false);
                }}
                className="flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Request Revision</span>
              </Button>
            </>
          )}

          <a
            href={whatsappConfirmLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-semantic-whatsapp hover:opacity-95 text-white font-semibold text-xs rounded-[6px] transition-opacity"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp Desk</span>
          </a>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handlePrint}
            className="flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            <span>Print / PDF</span>
          </Button>
        </div>
      </div>

      {/* Converted Order Tracking Banner */}
      {quote.convertedOrderNumber && (
        <div className="mb-4 bg-purple-50 border border-purple-300 rounded-[8px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs print:hidden">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-purple-800 block">
              Consignment Converted to Production Order
            </span>
            <p className="font-bold text-neutral-900 text-sm">
              Official Order #{quote.convertedOrderNumber} is active
            </p>
          </div>
          <Link
            href={`/tracking?order=${quote.convertedOrderNumber}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-purple-700 hover:bg-purple-800 text-white font-bold rounded-[6px]"
          >
            <Truck className="w-4 h-4" />
            <span>Track Dispatch Status</span>
          </Link>
        </div>
      )}

      {/* Recorded UTR Confirmation Banner */}
      {quote.utrNumber && (
        <div className="mb-4 bg-emerald-50 border border-emerald-300 rounded-[8px] p-3.5 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2 print:hidden">
          <div>
            <strong>NEFT / RTGS Reference Submitted:</strong>{" "}
            <span className="font-mono font-bold">{quote.utrNumber}</span> &bull; Amount:{" "}
            <strong className="font-mono">{formatINR(quote.advancePaidAmount || 0)}</strong>
          </div>
          <span className="px-2 py-0.5 bg-emerald-200 text-emerald-900 rounded font-bold uppercase text-[10px]">
            {quote.paymentStatus?.replace("_", " ")}
          </span>
        </div>
      )}

      {/* Revision Request Form */}
      {showRevisionBox && (
        <form
          onSubmit={handleRequestRevision}
          className="mb-6 bg-orange-50/70 border border-orange-300 rounded-[8px] p-4 space-y-3 text-xs print:hidden"
        >
          <h3 className="font-bold text-orange-950">Request Quantity, Shade, or Rate Revision</h3>
          <textarea
            rows={2}
            required
            placeholder="e.g. Increase Indigo shade to 80 pcs or confirm freight charges to Surat..."
            value={revisionRemarks}
            onChange={(e) => setRevisionRemarks(e.target.value)}
            className="w-full p-2.5 bg-white border border-orange-300 rounded-[6px] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowRevisionBox(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={isSubmittingRevision}>
              Send Revision Request
            </Button>
          </div>
        </form>
      )}

      {/* Submit RTGS / NEFT UTR Form */}
      {showUtrBox && (
        <form
          onSubmit={handleSubmitUtr}
          className="mb-6 bg-amber-50/70 border border-amber-300 rounded-[8px] p-4 space-y-3 text-xs print:hidden"
        >
          <h3 className="font-bold text-amber-950">Submit NEFT / RTGS / IMPS Payment Proof</h3>
          <p className="text-[11px] text-amber-800">
            Transfer 50% advance ({formatINR(Math.round(quote.totalAmount * 0.5))}) or full invoice value to{" "}
            <strong>{settings?.bankAccountName || "RA HERITAGE WEAVES PVT LTD"}</strong> (
            {settings?.bankName || "SBI"} &bull; A/C {settings?.bankAccountNumber || "398201948210"} &bull; IFSC{" "}
            {settings?.bankIfsc || "SBIN0001234"}), then enter your bank UTR reference below:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="UTR / Transaction Reference No. (min 6 chars)"
              value={utrNumber}
              onChange={(e) => setUtrNumber(e.target.value.toUpperCase())}
              className="px-3 py-2 bg-white border border-amber-300 rounded-[6px] font-mono"
            />
            <input
              type="number"
              required
              min={1}
              placeholder="Amount Transferred (₹)"
              value={advancePaidAmount}
              onChange={(e) => setAdvancePaidAmount(Number(e.target.value))}
              className="px-3 py-2 bg-white border border-amber-300 rounded-[6px] font-mono"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowUtrBox(false)}>
              Close
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={isSubmittingUtr}>
              Record Payment Proof
            </Button>
          </div>
        </form>
      )}

      {/* Printable Proforma Document Sheet */}
      <div className="bg-white text-black p-6 sm:p-10 rounded-[10px] shadow-md border border-neutral-300 font-sans text-xs leading-normal print:shadow-none print:border-none print:p-0 print:m-0">
        {/* Header */}
        <div className="border-b-2 border-neutral-900 pb-4 flex justify-between items-start">
          <div>
            <span className="text-[10px] font-bold tracking-widest uppercase text-accent-gold block">
              Direct Weaver Consignment
            </span>
            <h1 className="font-serif text-2xl font-bold tracking-tight text-neutral-900">
              {(settings?.storeName || "RA HERITAGE WEAVES").toUpperCase()}
            </h1>
            <p className="text-[11px] text-neutral-600 mt-0.5">
              Wholesale Handloom Apparel &amp; Fabric Manufacturing
            </p>
            <p className="text-[10px] text-neutral-500">
              {settings?.storeAddress || "Handloom Complex, Chowk, Varanasi, Uttar Pradesh - 221001, India"}
            </p>
          </div>
          <div className="text-right">
            <span className="inline-block px-2.5 py-1 bg-neutral-900 text-white font-mono font-bold text-xs uppercase tracking-wider">
              PROFORMA INVOICE / QUOTATION
            </span>
            <p className="text-[11px] font-mono font-bold text-neutral-900 mt-1.5">#{quote.quoteNumber}</p>
            <p className="text-[10px] text-neutral-500">Date: {formattedCreated}</p>
            <p className="text-[10px] text-amber-800 font-semibold">Valid Till: {formattedValidUntil}</p>
          </div>
        </div>

        {/* Company & Client Details Grid */}
        <div className="grid grid-cols-2 gap-6 py-5 border-b border-neutral-200">
          <div>
            <h3 className="font-bold text-neutral-900 uppercase text-[10px] tracking-wider mb-1.5">
              SUPPLIER DETAILS:
            </h3>
            <p className="font-bold text-neutral-900">
              {settings?.legalName || "RA Heritage Weaves Pvt. Ltd."}
            </p>
            <p className="text-neutral-600 font-mono">
              GSTIN: {settings?.gstin || "09AAAFR1234A1Z5"}
            </p>
            <p className="text-neutral-600 font-mono">PAN: {settings?.pan || "AAAFR1234A"}</p>
            <p className="text-neutral-600">Phone: {settings?.storePhone || "+91 93351 59036"}</p>
            <p className="text-neutral-600">Email: {settings?.storeEmail || "care@rauniversal.in"}</p>
          </div>

          <div className="text-right sm:text-left sm:pl-6 border-l border-neutral-200">
            <h3 className="font-bold text-neutral-900 uppercase text-[10px] tracking-wider mb-1.5">
              PROSPECTIVE BUYER / CONSIGNEE:
            </h3>
            <p className="font-bold text-neutral-900">
              {quote.businessName ? quote.businessName : quote.customerName}
            </p>
            {quote.businessName && <p className="text-neutral-700">Attn: {quote.customerName}</p>}
            {quote.gstin && (
              <p className="text-neutral-700 font-mono text-[11px]">GSTIN: {quote.gstin}</p>
            )}
            <p className="text-neutral-600">Phone: +91 {quote.phone}</p>
            {quote.email && <p className="text-neutral-600">Email: {quote.email}</p>}
            <p className="text-neutral-600">
              {quote.shippingAddress || "Consignment Dispatch as per PO"}
              {quote.shippingCity ? `, ${quote.shippingCity}` : ""}
              {quote.shippingState ? `, ${quote.shippingState}` : ""}
              {quote.shippingPincode ? ` - ${quote.shippingPincode}` : ""}
            </p>
            <p className="text-[10px] text-neutral-500 mt-0.5">
              Supply Type: {isInterState ? "Inter-State (IGST)" : "Intra-State (CGST + SGST)"} | State Code:{" "}
              {gstBreakdown.stateCode}
            </p>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="py-4 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-neutral-100 border-y border-neutral-300 text-neutral-800 font-bold uppercase tracking-wider text-[10px]">
                <th className="py-2.5 px-3 w-8">#</th>
                <th className="py-2.5 px-3">Item Description &amp; Weave Specs</th>
                <th className="py-2.5 px-3 w-24">SKU</th>
                <th className="py-2.5 px-3 w-16 text-center">HSN</th>
                <th className="py-2.5 px-3 text-center w-16">Qty (Pcs)</th>
                <th className="py-2.5 px-3 text-right w-24">Unit Rate</th>
                <th className="py-2.5 px-3 text-right w-28">Total Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {quote.items.map((item, idx) => (
                <tr key={idx} className="hover:bg-neutral-50/50">
                  <td className="py-3 px-3 text-neutral-500 font-mono">{idx + 1}</td>
                  <td className="py-3 px-3">
                    <p className="font-bold text-neutral-900">{item.title}</p>
                    {item.colorName && (
                      <span className="text-[11px] text-neutral-500">Color / Shade: {item.colorName}</span>
                    )}
                  </td>
                  <td className="py-3 px-3 font-mono text-neutral-700 text-[11px]">{item.sku}</td>
                  <td className="py-3 px-3 font-mono text-center text-neutral-600 text-[11px]">
                    {item.hsnCode || getProductHSN(item.sku)}
                  </td>
                  <td className="py-3 px-3 text-center font-bold text-neutral-900">{item.quantity}</td>
                  <td className="py-3 px-3 text-right font-mono text-neutral-800">
                    {formatINR(item.unitPrice)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-bold text-neutral-900">
                    {formatINR(item.totalAmount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Calculations & Totals Bar */}
        <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pt-3 border-t-2 border-neutral-300">
          <div className="space-y-2 max-w-sm">
            <h4 className="font-bold text-neutral-900 uppercase text-[10px] tracking-wider">
              COMMERCIAL TERMS &amp; SUPPLY PROTOCOL:
            </h4>
            <p className="text-[11px] text-neutral-600 leading-relaxed">{quote.terms}</p>
            <div className="bg-neutral-50 p-2.5 border border-neutral-200 rounded text-[10px] text-neutral-600 space-y-0.5">
              <p className="font-bold text-neutral-800">RTGS / NEFT Settlement Bank:</p>
              <p>Account Name: {settings?.bankAccountName || "RA HERITAGE WEAVES PVT LTD"}</p>
              <p>Bank: {settings?.bankName || "State Bank of India (Chowk, Varanasi)"}</p>
              <p>
                Account No: {settings?.bankAccountNumber || "398201948210"} | IFSC:{" "}
                {settings?.bankIfsc || "SBIN0001234"}
              </p>
            </div>
          </div>

          <div className="w-full sm:w-76 space-y-1.5 text-xs bg-neutral-50/80 p-4 border border-neutral-200 rounded-[6px]">
            <div className="flex justify-between text-neutral-600">
              <span>Subtotal (Taxable Value):</span>
              <span className="font-mono font-semibold text-neutral-900">
                {formatINR(quote.subtotal)}
              </span>
            </div>

            {isInterState ? (
              <div className="flex justify-between text-neutral-600">
                <span>IGST ({quote.gstPercent}% Inter-State):</span>
                <span className="font-mono font-semibold text-neutral-900">{formatINR(igstAmt)}</span>
              </div>
            ) : (
              <>
                <div className="flex justify-between text-neutral-600">
                  <span>CGST ({quote.gstPercent / 2}%):</span>
                  <span className="font-mono font-semibold text-neutral-900">{formatINR(cgstAmt)}</span>
                </div>
                <div className="flex justify-between text-neutral-600">
                  <span>SGST ({quote.gstPercent / 2}%):</span>
                  <span className="font-mono font-semibold text-neutral-900">{formatINR(sgstAmt)}</span>
                </div>
              </>
            )}

            <div className="flex justify-between text-neutral-600 pb-2 border-b border-neutral-200">
              <span>Insured Cargo Freight:</span>
              <span className="font-mono font-semibold text-neutral-900">
                {quote.shippingCost > 0 ? formatINR(quote.shippingCost) : "Included"}
              </span>
            </div>
            <div className="flex justify-between text-sm font-bold text-neutral-900 pt-1">
              <span>Total Proforma Value:</span>
              <span className="font-mono text-base text-brand-primary">
                {formatINR(quote.totalAmount)}
              </span>
            </div>
            <p className="text-[10px] text-neutral-500 text-right pt-0.5">
              100% GST Input Tax Credit Eligible.
            </p>
          </div>
        </div>

        {/* Footer & Signature */}
        <div className="pt-8 mt-6 border-t border-neutral-300 flex justify-between items-end text-[10px] text-neutral-500">
          <div>
            <p>
              Computer-generated legal proforma quotation issued by{" "}
              {settings?.legalName || "RA Heritage Weaves Pvt. Ltd."}.
            </p>
            <p>Subject to Varanasi Jurisdiction. Valid until {formattedValidUntil}.</p>
          </div>
          <div className="text-right">
            <div className="h-10 border-b border-neutral-400 w-44 mb-1" />
            <p className="font-bold text-neutral-800">Authorized Loom Signatory</p>
            <p>{settings?.legalName || "RA Heritage Weaves Pvt. Ltd."}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
