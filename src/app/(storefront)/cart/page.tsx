"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Trash2,
  ShoppingBag,
  Plus,
  Minus,
  MessageCircle,
  ArrowRight,
  BookmarkCheck,
  Copy,
  CheckCircle2,
} from "lucide-react";
import { useCartStore } from "@/lib/store/useCartStore";
import { formatINR } from "@/lib/formatters";
import { Button } from "@/components/ui/Button";
import { toast } from "@/lib/store/useToastStore";
import { BuyNowInterceptModal } from "@/components/cart/BuyNowInterceptModal";
import type { Product } from "@/types";

export default function CartPage() {
  const [isMounted, setIsMounted] = useState(false);
  const {
    items,
    addItem,
    removeItem,
    updateQuantity,
    getTotalCount,
    getTotalMrp,
    getTotalSellingPrice,
    getTotalSavings,
  } = useCartStore();

  const [showInterceptModal, setShowInterceptModal] = useState(false);
  const [freeShippingThreshold, setFreeShippingThreshold] = useState(499);
  const [baseShippingFee, setBaseShippingFee] = useState(49);
  const [recoveryContact, setRecoveryContact] = useState("");
  const [isSavingRecovery, setIsSavingRecovery] = useState(false);
  const [savedRecoveryUrl, setSavedRecoveryUrl] = useState<string | null>(null);

  useEffect(() => {
    setIsMounted(true);

    fetch("/api/settings")
      .then((res) => res.json())
      .then((json) => {
        if (json.success && json.data) {
          if (typeof json.data.freeShippingThreshold === "number") {
            setFreeShippingThreshold(json.data.freeShippingThreshold);
          }
          if (typeof json.data.shippingFee === "number") {
            setBaseShippingFee(json.data.shippingFee);
          }
        }
      })
      .catch(() => {});

    const params = new URLSearchParams(window.location.search);
    const recoverToken = params.get("recover");
    if (recoverToken) {
      fetch(`/api/cart/recovery?token=${encodeURIComponent(recoverToken)}`)
        .then((r) => r.json())
        .then((json) => {
          if (json.success && json.data?.items && Array.isArray(json.data.items)) {
            let restored = 0;
            for (const snap of json.data.items) {
              const syntheticProduct: Product = {
                id: snap.productId,
                sku: snap.sku,
                title: snap.title,
                slug: snap.slug,
                description: snap.title,
                category: "handloom_products",
                fabric: "Handloom Cotton",
                mrp: snap.mrp || snap.sellingPrice,
                sellingPrice: snap.sellingPrice,
                discountPercentage: 0,
                status: "active",
                stockCount: 50,
                images: snap.imageUrl
                  ? [{ id: "rec-img", imageUrl: snap.imageUrl, isPrimary: true }]
                  : [],
                colors: [],
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              };
              addItem(syntheticProduct, snap.colorName, snap.quantity);
              restored += snap.quantity;
            }
            if (restored > 0) {
              toast.success(`Restored ${restored} saved piece(s) into your Shopping Bag!`);
            }
          }
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalCount = getTotalCount();
  const totalMrp = getTotalMrp();
  const totalSellingPrice = getTotalSellingPrice();
  const totalSavings = getTotalSavings();

  const remainingForFreeDelivery = Math.max(0, freeShippingThreshold - totalSellingPrice);
  const deliveryProgress =
    freeShippingThreshold <= 0
      ? 100
      : Math.min(100, Math.round((totalSellingPrice / freeShippingThreshold) * 100));

  const orderItems = items.map((i) => ({
    title: i.title,
    color: i.colorName,
    quantity: i.quantity,
    price: i.sellingPrice,
  }));

  const handleSaveBagForLater = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryContact.trim() || items.length === 0) return;
    setIsSavingRecovery(true);

    try {
      const res = await fetch("/api/cart/recovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contact: recoveryContact.trim(),
          items: items.map((i) => ({
            productId: i.productId,
            sku: i.sku,
            title: i.title,
            slug: i.slug,
            imageUrl: i.imageUrl,
            colorName: i.colorName,
            mrp: i.mrp,
            sellingPrice: i.sellingPrice,
            quantity: i.quantity,
          })),
        }),
      });
      const json = await res.json();
      if (res.ok && json.success && json.recoveryPath) {
        const absoluteUrl = `${window.location.origin}${json.recoveryPath}`;
        setSavedRecoveryUrl(absoluteUrl);
        toast.success(json.message || "Bag recovery link created!");
      } else {
        toast.error(json?.error?.message || "Please enter a valid email or 10-digit mobile number.");
      }
    } catch {
      toast.error("Network error while saving your shopping bag.");
    } finally {
      setIsSavingRecovery(false);
    }
  };

  if (!isMounted) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 animate-pulse space-y-6">
        <div className="h-8 bg-neutral-200 rounded w-48" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            <div className="h-28 bg-neutral-100 rounded-lg" />
            <div className="h-28 bg-neutral-100 rounded-lg" />
          </div>
          <div className="h-56 bg-neutral-100 rounded-lg" />
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-20 h-20 bg-neutral-100 rounded-full flex items-center justify-center mx-auto text-neutral-400">
          <ShoppingBag className="w-10 h-10" />
        </div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-neutral-900">
          Your Shopping Bag is Empty
        </h1>
        <p className="text-sm text-neutral-500 max-w-sm mx-auto">
          Explore our collection of authentic Men&apos;s cotton gamchas and handcrafted Women&apos;s dupattas.
        </p>
        <div className="pt-2">
          <Link href="/shop">
            <Button variant="primary" size="lg" className="inline-flex items-center gap-2">
              <span>Explore Collection</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <h1 className="font-serif text-2xl sm:text-3xl font-bold text-neutral-900 mb-6 pb-3 border-b border-neutral-200">
        Shopping Bag ({totalCount} items)
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: Cart Items List */}
        <div className="lg:col-span-2 space-y-4">
          {/* Free Shipping Alert */}
          <div className="bg-brand-secondary p-4 border border-neutral-300 rounded-[8px] space-y-2">
            <div className="text-xs font-semibold text-neutral-800 flex justify-between">
              <span>
                {remainingForFreeDelivery === 0 ? (
                  <span className="text-semantic-success font-bold">
                    🎉 You have qualified for FREE Pan-India Delivery!
                  </span>
                ) : (
                  <>
                    Add <strong className="text-brand-primary">{formatINR(remainingForFreeDelivery)}</strong> more to get <strong>FREE Delivery</strong>
                  </>
                )}
              </span>
              <span>{deliveryProgress}%</span>
            </div>
            <div className="w-full bg-neutral-200 h-2 rounded-full overflow-hidden">
              <div
                className="bg-semantic-success h-full transition-all duration-300"
                style={{ width: `${deliveryProgress}%` }}
              />
            </div>
          </div>

          {/* Items Container */}
          <div className="bg-white border border-neutral-300 rounded-[8px] divide-y divide-neutral-200 overflow-hidden">
            {items.map((item) => (
              <div key={item.id} className="p-4 sm:p-5 flex gap-4 items-center">
                <div className="relative w-20 h-24 sm:w-24 sm:h-28 bg-neutral-100 rounded overflow-hidden flex-shrink-0">
                  <Image
                    src={item.imageUrl}
                    alt={item.title}
                    fill
                    className="object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <Link href={`/product/${item.slug}`}>
                    <h3 className="font-semibold text-sm sm:text-base text-neutral-900 truncate hover:text-brand-primary">
                      {item.title}
                    </h3>
                  </Link>

                  {item.colorName && (
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Color: <span className="font-medium text-neutral-800">{item.colorName}</span>
                    </p>
                  )}

                  <div className="flex flex-wrap items-baseline gap-2 mt-1.5">
                    <span className="text-base font-bold text-neutral-900">
                      {formatINR(item.sellingPrice)}
                    </span>
                    {item.mrp > item.sellingPrice && (
                      <span className="text-xs line-through text-neutral-400">
                        {formatINR(item.mrp)}
                      </span>
                    )}
                    {item.wholesaleDiscountPercent && item.wholesaleDiscountPercent > 0 ? (
                      <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded border border-amber-300">
                        B2B -{item.wholesaleDiscountPercent}%
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-4 mt-3">
                    <div className="flex items-center border border-neutral-300 rounded">
                      <button
                        onClick={() => updateQuantity(item.id, -1)}
                        aria-label="Decrease quantity"
                        className="p-1.5 hover:bg-neutral-100 transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5 text-neutral-700" />
                      </button>
                      <span className="px-3 py-1 text-xs font-bold text-neutral-900">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => updateQuantity(item.id, 1)}
                        aria-label="Increase quantity"
                        className="p-1.5 hover:bg-neutral-100 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5 text-neutral-700" />
                      </button>
                    </div>

                    <button
                      onClick={() => removeItem(item.id)}
                      className="inline-flex items-center gap-1 text-xs text-neutral-500 hover:text-semantic-error transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>

                <div className="text-right hidden sm:block">
                  <span className="text-sm font-bold text-neutral-900">
                    {formatINR(item.sellingPrice * item.quantity)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Order Summary Card & Save Bag Recovery */}
        <div className="space-y-4">
          <div className="bg-white border border-neutral-300 rounded-[8px] p-5 shadow-sm space-y-4">
            <h2 className="font-serif text-lg font-bold text-neutral-900 pb-2 border-b border-neutral-200">
              Order Summary
            </h2>

            <div className="space-y-2 text-xs sm:text-sm text-neutral-700">
              <div className="flex justify-between">
                <span>Total MRP:</span>
                <span>{formatINR(totalMrp)}</span>
              </div>
              {totalSavings > 0 && (
                <div className="flex justify-between text-semantic-success font-semibold">
                  <span>Discount Savings:</span>
                  <span>- {formatINR(totalSavings)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Delivery Charges:</span>
                <span>
                  {remainingForFreeDelivery === 0 ? (
                    <span className="text-semantic-success font-bold">FREE</span>
                  ) : (
                    formatINR(baseShippingFee)
                  )}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-neutral-900 pt-2 border-t border-neutral-200">
                <span>Total Payable:</span>
                <span>
                  {formatINR(
                    totalSellingPrice + (remainingForFreeDelivery === 0 ? 0 : baseShippingFee)
                  )}
                </span>
              </div>
            </div>

            <Link href="/checkout" className="block w-full">
              <Button
                variant="primary"
                size="lg"
                className="w-full flex items-center justify-center gap-2 bg-brand-primary text-white hover:bg-brand-primary/95 shadow-sm"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>

            <button
              type="button"
              onClick={() => setShowInterceptModal(true)}
              className="w-full text-center text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center justify-center gap-1.5 py-1.5 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Or Confirm via WhatsApp Intent</span>
            </button>

            <div className="p-3 bg-neutral-50 rounded border border-neutral-200 text-[11px] text-neutral-600 space-y-1">
              <p className="font-semibold text-neutral-800">Secure 256-bit Encrypted Checkout</p>
              <p>Supports Google Pay, PhonePe, UPI, RuPay Cards, Netbanking &amp; Cash on Delivery (COD).</p>
            </div>
          </div>

          {/* Save Bag & Abandoned Cart Recovery Widget */}
          <form
            onSubmit={handleSaveBagForLater}
            className="bg-white border border-neutral-300 rounded-[8px] p-4 shadow-sm space-y-2.5"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-neutral-900">
              <BookmarkCheck className="w-4 h-4 text-brand-primary flex-shrink-0" />
              <span>Save Bag for Later / Cross-Device Link</span>
            </div>
            <p className="text-[11px] text-neutral-500">
              Planning a bulk order later? Save these {totalCount} piece(s) to get a shareable restore link.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={recoveryContact}
                onChange={(e) => setRecoveryContact(e.target.value)}
                placeholder="Email or 10-digit WhatsApp no."
                aria-label="Contact for saved bag recovery"
                className="flex-1 min-w-0 px-3 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-[6px] focus:outline-none focus:border-brand-primary"
              />
              <Button
                type="submit"
                variant="outline"
                size="sm"
                isLoading={isSavingRecovery}
                className="whitespace-nowrap"
              >
                Save Bag
              </Button>
            </div>

            {savedRecoveryUrl && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-[6px] space-y-1.5 text-[11px] text-emerald-900">
                <div className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                  <span>Recovery Link Ready!</span>
                </div>
                <div className="flex items-center justify-between gap-2 bg-white border border-emerald-200 rounded px-2 py-1">
                  <span className="font-mono text-[10px] truncate">{savedRecoveryUrl}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(savedRecoveryUrl);
                      toast.info("Recovery link copied!");
                    }}
                    className="text-brand-primary font-bold flex items-center gap-1 flex-shrink-0"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>
      </div>

      <BuyNowInterceptModal
        isOpen={showInterceptModal}
        onClose={() => setShowInterceptModal(false)}
        items={orderItems}
      />
    </div>
  );
}
