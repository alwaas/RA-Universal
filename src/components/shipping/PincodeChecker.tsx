"use client";

import React, { useState } from "react";
import { MapPin, Truck, CheckCircle2, AlertCircle } from "lucide-react";
import type { ShippingServiceabilityResult } from "@/lib/services/shipping.service";

interface PincodeCheckerProps {
  itemPrice?: number;
}

export const PincodeChecker: React.FC<PincodeCheckerProps> = ({ itemPrice = 0 }) => {
  const [pincode, setPincode] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ShippingServiceabilityResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = pincode.trim();
    if (!/^[1-9]\d{5}$/.test(clean)) {
      setError("Enter a valid 6-digit Indian PIN code.");
      setResult(null);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const res = await fetch(
        `/api/shipping/serviceability?pincode=${encodeURIComponent(clean)}&cartTotal=${itemPrice}`
      );
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setResult(json.data);
      } else {
        setError(json.error?.message || "Pincode currently not serviceable.");
        setResult(null);
      }
    } catch {
      setError("Network error checking PIN code.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-neutral-50 border border-neutral-200 rounded-[8px] p-3.5 space-y-2.5 text-xs">
      <div className="flex items-center gap-1.5 font-bold text-neutral-800">
        <MapPin className="w-3.5 h-3.5 text-brand-primary" />
        <span>Check Delivery Date, Courier &amp; COD Availability</span>
      </div>

      <form onSubmit={handleCheck} className="flex gap-2">
        <input
          type="text"
          maxLength={6}
          value={pincode}
          onChange={(e) => setPincode(e.target.value.replace(/\D/g, ""))}
          placeholder="Enter 6-digit PIN (e.g. 221001)"
          className="flex-1 h-9 px-3 bg-white border border-neutral-300 rounded-[6px] font-mono text-xs focus:outline-none focus:border-brand-primary"
        />
        <button
          type="submit"
          disabled={loading}
          className="h-9 px-4 bg-neutral-900 hover:bg-neutral-800 text-white font-semibold rounded-[6px] text-xs transition-colors disabled:opacity-50"
        >
          {loading ? "Checking..." : "Check"}
        </button>
      </form>

      {error && (
        <p className="text-[11px] text-red-600 flex items-center gap-1">
          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
          <span>{error}</span>
        </p>
      )}

      {result && (
        <div className="bg-white border border-emerald-200 rounded-[6px] p-2.5 space-y-1 text-[11px] text-neutral-700">
          <p className="font-bold text-emerald-800 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
            <span>Delivery Available: {result.estimatedDeliveryLabel}</span>
          </p>
          <p className="flex items-center gap-1.5 text-neutral-600">
            <Truck className="w-3.5 h-3.5 text-accent-gold flex-shrink-0" />
            <span>
              {result.zoneName} via <strong>{result.recommendedCourier}</strong>
            </span>
          </p>
          <p className="text-[10px] text-neutral-500">
            Cash on Delivery available (up to ₹{result.codMaxLimit.toLocaleString("en-IN")}) &bull;{" "}
            {result.isFreeShipping
              ? "Qualifies for FREE Shipping!"
              : `Free shipping above ₹${result.freeShippingThreshold}`}
          </p>
        </div>
      )}
    </div>
  );
};
