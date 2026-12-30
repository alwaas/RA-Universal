"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ShieldCheck,
  Truck,
  HeartHandshake,
  MessageCircle,
  ZoomIn,
  X,
  AlertCircle,
  RefreshCw,
  Heart,
  CreditCard,
  Building2,
  Sparkles,
  Layers,
  Scissors,
  Info,
  Bell,
} from "lucide-react";
import { PriceDisplay } from "@/components/product/PriceDisplay";
import { ColorSelector } from "@/components/product/ColorSelector";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useCartStore } from "@/lib/store/useCartStore";
import { useWishlistStore } from "@/lib/store/useWishlistStore";
import { toast } from "@/lib/store/useToastStore";
import { ProductReviews } from "@/components/product/ProductReviews";
import { RelatedProducts } from "@/components/product/RelatedProducts";
import { BuyNowInterceptModal } from "@/components/cart/BuyNowInterceptModal";
import { PincodeChecker } from "@/components/shipping/PincodeChecker";
import { getCategoryDefinition } from "@/lib/constants/categories";
import { formatINR } from "@/lib/formatters";
import { getWholesaleUnitPrice } from "@/lib/pricing/wholesale";
import type { Product, ProductColor } from "@/types";

export default function ProductDetailPage({
  params,
}: {
  params: { slug: string };
}) {
  const [product, setProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Active displayed image & color selection
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [activeImageUrl, setActiveImageUrl] = useState<string>("");
  const [selectedColor, setSelectedColor] = useState<ProductColor | undefined>(undefined);
  const [showInterceptModal, setShowInterceptModal] = useState(false);

  // Zoom state for desktop & mobile
  const [isZooming, setIsZooming] = useState(false);
  const [zoomCoords, setZoomCoords] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [isMobileModalOpen, setIsMobileModalOpen] = useState(false);

  const router = useRouter();
  const imageContainerRef = useRef<HTMLDivElement>(null);
  const [isMounted, setIsMounted] = useState(false);
  const addItem = useCartStore((state) => state.addItem);
  const addBulkItems = useCartStore((state) => state.addBulkItems);
  const [showBulkMatrix, setShowBulkMatrix] = useState(false);
  const [bulkColorQtys, setBulkColorQtys] = useState<Record<string, number>>({});
  const [notifyContact, setNotifyContact] = useState("");
  const [isSubscribingNotify, setIsSubscribingNotify] = useState(false);
  const [notifyFeedback, setNotifyFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const { isInWishlist, toggleWishlist, loadWishlist, isLoaded } = useWishlistStore();

  useEffect(() => {
    setIsMounted(true);
    if (!isLoaded) loadWishlist();
  }, [isLoaded, loadWishlist]);

  const inWishlist = isMounted && product ? isInWishlist(product.id) : false;

  const handleToggleWishlist = async () => {
    if (!product) return;
    const added = await toggleWishlist(product.id);
    if (added) {
      toast.success(`Saved "${product.title}" to Wishlist!`);
    } else {
      toast.info(`Removed "${product.title}" from Wishlist`);
    }
  };

  // Dynamic Multi-Angle Photo Gallery (prioritizes photos matching the selected color)
  const galleryImages: Product["images"] = useMemo(() => {
    if (!product || product.images.length === 0) {
      return [
        {
          id: "primary-photo",
          imageUrl: activeImageUrl,
          altText: product?.title || "Product photo",
          isPrimary: true,
          displayOrder: 0,
        },
      ];
    }

    if (!selectedColor) return product.images;

    // Photos specifically tagged with this color variant
    const colorSpecific = product.images.filter(
      (img) => img.colorName && img.colorName.toLowerCase() === selectedColor.name.toLowerCase()
    );

    if (colorSpecific.length > 0) {
      // Color-specific angles + general photos (without color tag)
      const generalPhotos = product.images.filter((img) => !img.colorName);
      return [...colorSpecific, ...generalPhotos];
    }

    // Fallback if no colorName tag: if color has imageUrl, bring that photo to the front
    if (selectedColor.imageUrl) {
      const match = product.images.find((img) => img.imageUrl === selectedColor.imageUrl);
      if (match) {
        const others = product.images.filter((img) => img.imageUrl !== selectedColor.imageUrl);
        return [match, ...others];
      }
    }

    return product.images;
  }, [product, selectedColor, activeImageUrl]);

  // Fetch product from API to support dynamic database & maintenance checks
  useEffect(() => {
    let isMounted = true;
    async function loadProduct() {
      try {
        setIsLoading(true);
        setError(null);
        const res = await fetch(`/api/products/${params.slug}`);
        const data = await res.json();

        if (!isMounted) return;

        if (res.ok && data.success && data.data) {
          const prod: Product = data.data;
          setProduct(prod);

          const primaryIdx = prod.images.findIndex((img) => img.isPrimary);
          const initialIdx = primaryIdx >= 0 ? primaryIdx : 0;
          setActiveImageIndex(initialIdx);

          const defaultImg =
            prod.colors[0]?.imageUrl ||
            prod.images[initialIdx]?.imageUrl ||
            prod.images[0]?.imageUrl ||
            "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800";
          setActiveImageUrl(defaultImg);

          setSelectedColor(prod.colors[0]);
        } else {
          setError(data.error?.message || "Product not found or unavailable");
        }
      } catch (err: any) {
        if (!isMounted) return;
        setError(err.message || "Failed to load product details from server.");
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadProduct();
    return () => {
      isMounted = false;
    };
  }, [params.slug]);

  // Color selection triggers dynamic image switch (Requirement 14 & Multi-Angle Photos)
  const handleSelectColor = (color: ProductColor) => {
    setSelectedColor(color);

    if (product) {
      // Find the first image associated with this color variant
      const matchingColorImg = product.images.find(
        (img) => img.colorName && img.colorName.toLowerCase() === color.name.toLowerCase()
      );

      const targetUrl = matchingColorImg?.imageUrl || color.imageUrl || product.images[0]?.imageUrl;

      if (targetUrl) {
        setActiveImageUrl(targetUrl);
        const idx = product.images.findIndex((img) => img.imageUrl === targetUrl);
        setActiveImageIndex(idx >= 0 ? idx : 0);
      }
    }
  };

  // Thumbnail click in gallery
  const handleSelectThumbnail = (index: number, url: string) => {
    setActiveImageIndex(index);
    setActiveImageUrl(url);
  };

  // Desktop Mouse Move Magnifier Handler
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!imageContainerRef.current) return;
    const rect = imageContainerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomCoords({ x, y });
  };

  // 1. Loading State (Pulse Skeletons)
  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="h-4 w-32 bg-neutral-200 rounded animate-pulse mb-6" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
          <div className="flex flex-col-reverse md:flex-row gap-4">
            <div className="flex md:flex-col gap-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="w-16 h-20 bg-neutral-200 rounded animate-pulse" />
              ))}
            </div>
            <div className="flex-1 aspect-[3/4] bg-neutral-200 rounded-[8px] animate-pulse" />
          </div>
          <div className="space-y-4">
            <div className="h-4 w-24 bg-neutral-200 rounded animate-pulse" />
            <div className="h-8 w-3/4 bg-neutral-200 rounded animate-pulse" />
            <div className="h-10 w-1/2 bg-neutral-200 rounded animate-pulse" />
            <div className="h-20 w-full bg-neutral-200 rounded animate-pulse" />
            <div className="h-12 w-full bg-neutral-200 rounded animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  // 2. Error State / Maintenance Mode
  if (error || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-full bg-red-100 flex items-center justify-center text-red-600">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h1 className="font-serif text-2xl font-bold text-neutral-900">
          Product Temporarily Unavailable
        </h1>
        <p className="text-sm text-neutral-600 max-w-md mx-auto">
          {error || "The requested handloom item could not be found or the catalogue service is undergoing maintenance."}
        </p>
        <div className="pt-4 flex items-center justify-center gap-3">
          <Link
            href="/shop"
            className="px-5 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold rounded-[6px] transition-colors"
          >
            Return to Collection
          </Link>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.location.reload()}
            className="flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </Button>
        </div>
      </div>
    );
  }

  const isOutOfStock = product.stockCount <= 0 || product.badge?.slug === "out-of-stock";
  const activeImageObj = galleryImages.find((img) => img.imageUrl === activeImageUrl) || galleryImages[activeImageIndex] || galleryImages[0];

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addItem(product, selectedColor?.name);
    toast.success(`Added "${product.title}" to cart!`);
  };

  const handleBuyNow = () => {
    if (isOutOfStock) return;
    addItem(product, selectedColor?.name);
    router.push("/checkout");
  };

  const handleStockAlertSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifyContact.trim()) return;
    setIsSubscribingNotify(true);
    setNotifyFeedback(null);
    try {
      const res = await fetch("/api/stock-alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          contact: notifyContact.trim(),
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setNotifyFeedback({
          type: "success",
          text: json.message || "You will be notified when fresh stock arrives!",
        });
        setNotifyContact("");
        toast.success("Back-in-stock reminder saved!");
      } else {
        setNotifyFeedback({
          type: "error",
          text: json?.error?.message || "Please enter a valid email or 10-digit mobile number.",
        });
      }
    } catch {
      setNotifyFeedback({
        type: "error",
        text: "Network error registering stock alert.",
      });
    } finally {
      setIsSubscribingNotify(false);
    }
  };

  const orderItem = [
    {
      productId: product.id,
      sku: product.sku,
      title: product.title,
      color: selectedColor?.name,
      quantity: 1,
      price: product.sellingPrice,
      mrp: product.mrp,
      imageUrl: activeImageUrl,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Schema.org JSON-LD Structured Data (Product + BreadcrumbList) */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([
            {
              "@context": "https://schema.org",
              "@type": "Product",
              name: product.title,
              image: galleryImages.map((img) => img.imageUrl),
              description: product.description,
              sku: product.sku,
              brand: {
                "@type": "Brand",
                name: "RA Universal Handlooms",
              },
              offers: {
                "@type": "Offer",
                price: product.sellingPrice,
                priceCurrency: "INR",
                availability: isOutOfStock
                  ? "https://schema.org/OutOfStock"
                  : "https://schema.org/InStock",
                url: `https://rauniversal.in/product/${product.slug}`,
              },
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: "4.9",
                reviewCount: "28",
              },
            },
            {
              "@context": "https://schema.org",
              "@type": "BreadcrumbList",
              itemListElement: [
                {
                  "@type": "ListItem",
                  position: 1,
                  name: "Home",
                  item: "https://rauniversal.in",
                },
                {
                  "@type": "ListItem",
                  position: 2,
                  name: "Shop",
                  item: "https://rauniversal.in/shop",
                },
                {
                  "@type": "ListItem",
                  position: 3,
                  name: getCategoryDefinition(product.category)?.name || "Handlooms",
                  item: `https://rauniversal.in/shop?category=${product.category}`,
                },
                {
                  "@type": "ListItem",
                  position: 4,
                  name: product.title,
                  item: `https://rauniversal.in/product/${product.slug}`,
                },
              ],
            },
          ]),
        }}
      />

      {/* Back Link */}
      <Link
        href="/shop"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-brand-primary mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Collection</span>
      </Link>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
        {/* ================================================================== */}
        {/* LEFT: MEESHO/MYNTRA MULTI-PHOTO GALLERY & MAGNIFIER (Req 13 & 14) */}
        {/* ================================================================== */}
        <div className="flex flex-col-reverse md:flex-row gap-3 sm:gap-4 select-none">
          {/* Vertical/Horizontal Thumbnails Strip (Meesho/Myntra style) */}
          <div className="flex md:flex-col gap-2 overflow-x-auto md:overflow-y-auto max-h-[520px] pb-2 md:pb-0 no-scrollbar">
            {galleryImages.map((img, idx) => {
              const isSelected = activeImageUrl === img.imageUrl || (activeImageIndex === idx && !selectedColor?.imageUrl);
              return (
                <button
                  key={img.id || `${img.imageUrl}-${idx}`}
                  type="button"
                  onClick={() => handleSelectThumbnail(idx, img.imageUrl)}
                  onMouseEnter={() => handleSelectThumbnail(idx, img.imageUrl)}
                  className={`relative w-14 h-18 sm:w-16 sm:h-20 flex-shrink-0 aspect-[3/4] rounded-[6px] overflow-hidden border-2 transition-all ${
                    isSelected
                      ? "border-brand-primary ring-2 ring-brand-primary/25 shadow-sm"
                      : "border-neutral-200 hover:border-neutral-400 opacity-80 hover:opacity-100"
                  }`}
                  aria-label={`View photo ${idx + 1}`}
                >
                  <Image
                    src={img.imageUrl}
                    alt={img.altText || `${product.title} photo ${idx + 1}`}
                    fill
                    unoptimized={img.imageUrl.startsWith("data:") || img.imageUrl.startsWith("/uploads/")}
                    sizes="80px"
                    className="object-cover object-center"
                  />
                </button>
              );
            })}
          </div>

          {/* Main Hero Photo Container with Desktop Magnifier Lens & Touch Zoom */}
          <div
            ref={imageContainerRef}
            onMouseEnter={() => setIsZooming(true)}
            onMouseLeave={() => setIsZooming(false)}
            onMouseMove={handleMouseMove}
            onClick={() => setIsMobileModalOpen(true)}
            className="relative flex-1 aspect-[3/4] bg-neutral-100 rounded-[8px] overflow-hidden border border-neutral-300 cursor-crosshair group shadow-sm"
          >
            {/* Corner Badge */}
            {product.badge && (
              <div className="absolute top-3 left-0 z-10 pointer-events-none">
                <Badge color={product.badge.badgeColor} className="rounded-l-none pl-3 pr-2.5 py-1 text-xs">
                  {product.badge.name}
                </Badge>
              </div>
            )}

            {/* Floating Wishlist Button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleToggleWishlist();
              }}
              aria-label={inWishlist ? "Remove from wishlist" : "Save to wishlist"}
              className={`absolute top-3 right-3 z-30 p-2.5 rounded-full backdrop-blur-md transition-all shadow-md ${
                inWishlist
                  ? "bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200"
                  : "bg-white/90 text-neutral-600 hover:text-rose-600 hover:bg-white border border-neutral-200/80"
              }`}
            >
              <Heart
                className={`w-5 h-5 transition-transform ${
                  inWishlist ? "fill-rose-500 text-rose-500 scale-110" : ""
                }`}
              />
            </button>

            {/* Base Image */}
            <Image
              src={activeImageUrl}
              alt={product.title}
              fill
              priority
              unoptimized={activeImageUrl.startsWith("data:") || activeImageUrl.startsWith("/uploads/")}
              sizes="(max-width: 768px) 100vw, 50vw"
              className={`object-cover object-center transition-transform duration-200 ${
                isZooming ? "scale-105" : "scale-100"
              }`}
            />

            {/* Desktop Cursor Magnifier Overlay (Meesho/Myntra Weave Inspector) */}
            {isZooming && (
              <div
                className="hidden md:block absolute inset-0 pointer-events-none bg-no-repeat z-20"
                style={{
                  backgroundImage: `url(${activeImageUrl})`,
                  backgroundPosition: `${zoomCoords.x}% ${zoomCoords.y}%`,
                  backgroundSize: "240%",
                }}
              />
            )}

            {/* Out of Stock Overlay */}
            {isOutOfStock && (
              <div className="absolute inset-0 bg-neutral-900/50 flex items-center justify-center z-30 pointer-events-none">
                <span className="bg-neutral-900 text-white text-sm font-bold px-4 py-1.5 rounded">
                  OUT OF STOCK
                </span>
              </div>
            )}

            {/* Active Angle / Color Pill Indicator */}
            {activeImageObj?.altText && (
              <div className="absolute bottom-3 left-3 z-30 pointer-events-none bg-neutral-900/75 backdrop-blur-sm text-white px-2.5 py-1 rounded-full text-[10px] font-medium tracking-wide">
                <span>{activeImageObj.altText}</span>
                {activeImageObj.colorName && (
                  <span className="text-amber-300 ml-1.5 font-semibold">({activeImageObj.colorName})</span>
                )}
              </div>
            )}

            {/* Visual Magnifier Prompt */}
            <div className="absolute bottom-3 right-3 z-30 pointer-events-none bg-neutral-900/75 backdrop-blur-sm text-white px-2.5 py-1 rounded-full text-[10px] font-medium flex items-center gap-1 opacity-90 group-hover:opacity-100 transition-opacity">
              <ZoomIn className="w-3 h-3" />
              <span className="hidden md:inline">Hover to inspect handloom weave</span>
              <span className="md:hidden">Tap to enlarge</span>
            </div>
          </div>
        </div>

        {/* ================================================================== */}
        {/* RIGHT: PRODUCT DETAILS & BUY NOW INTERCEPT FLOW */}
        {/* ================================================================== */}
        <div className="flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-accent-gold">
                {getCategoryDefinition(product.category)?.name || "Authentic Handloom Collection"}
              </span>
              {product.sku && (
                <span className="text-xs font-mono font-semibold bg-neutral-100 text-neutral-700 border border-neutral-300/80 px-2.5 py-0.5 rounded">
                  Product ID: {product.sku}
                </span>
              )}
            </div>

            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-neutral-900 leading-snug">
              {product.title}
            </h1>

            {/* Pricing */}
            <div className="py-2.5 border-y border-neutral-200">
              <PriceDisplay
                mrp={product.mrp}
                sellingPrice={product.sellingPrice}
                size="lg"
              />
              <p className="text-[11px] text-neutral-500 mt-1">
                Inclusive of all taxes. Free shipping on orders above ₹799 across India.
              </p>
            </div>

            {/* Dynamic Color Swatches (Synchronized with Gallery Photos - Req 14) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-neutral-800">
                <span>Color Variant:</span>
                <span className="text-brand-primary font-bold">
                  {selectedColor?.name || "Standard"}
                </span>
              </div>
              <ColorSelector
                colors={product.colors}
                selectedColorId={selectedColor?.id}
                onSelectColor={handleSelectColor}
              />
              <p className="text-[11px] text-neutral-500 italic">
                Tip: Click any color swatch to dynamically switch the displayed product photo.
              </p>
            </div>

            {/* Detailed Textile Specifications Card */}
            <div className="bg-neutral-50 border border-neutral-200 rounded-[8px] p-3.5 space-y-2 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-neutral-800 uppercase tracking-wide border-b border-neutral-200 pb-1.5">
                <Layers className="w-3.5 h-3.5 text-accent-gold" />
                <span>Textile Specifications</span>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-1 text-neutral-700">
                <div>
                  <span className="text-neutral-500 block text-[11px]">Fabric Composition:</span>
                  <span className="font-semibold text-neutral-900">{product.fabric}</span>
                </div>
                <div>
                  <span className="text-neutral-500 block text-[11px]">Dimensions:</span>
                  <span className="font-semibold text-neutral-900">{product.dimensions || "Standard Indian Handloom Size"}</span>
                </div>
                <div>
                  <span className="text-neutral-500 block text-[11px]">Weave Technique:</span>
                  <span className="font-semibold text-neutral-900">{product.weaveType || "Traditional Handloom Weave"}</span>
                </div>
                <div>
                  <span className="text-neutral-500 block text-[11px]">Origin Cluster:</span>
                  <span className="font-semibold text-neutral-900">{product.originCluster || "Varanasi / Bengal Weavers"}</span>
                </div>
              </div>
              <div className="pt-2 border-t border-neutral-200">
                <span className="text-neutral-500 block text-[11px]">Care Instructions:</span>
                <span className="text-neutral-800 text-[11px]">{product.careInstructions || "Gentle cold handwash with mild detergent, shade dry, warm iron if needed."}</span>
              </div>
            </div>

            {/* B2B Wholesale & Volume Pricing Box */}
            <div className="bg-amber-50/70 border border-amber-200/80 rounded-[8px] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-amber-900 font-bold text-xs uppercase tracking-wide">
                  <Building2 className="w-4 h-4 text-amber-700" />
                  <span>Wholesale & Bulk Trade Rates</span>
                </div>
                <span className="text-[11px] font-mono font-semibold bg-white border border-amber-300 text-amber-900 px-2 py-0.5 rounded">
                  MOQ: {product.moq || 25} Pcs
                </span>
              </div>

              {/* Tiers Grid */}
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="bg-white border border-amber-200 rounded p-2">
                  <span className="text-[10px] text-neutral-500 block">25 – 49 Pcs</span>
                  <span className="font-bold text-neutral-900 font-mono">
                    {formatINR(Math.round(product.sellingPrice * 0.85))}
                  </span>
                  <span className="text-[10px] text-emerald-700 block font-semibold">15% Off</span>
                </div>
                <div className="bg-white border border-amber-200 rounded p-2">
                  <span className="text-[10px] text-neutral-500 block">50 – 99 Pcs</span>
                  <span className="font-bold text-neutral-900 font-mono">
                    {formatINR(Math.round(product.sellingPrice * 0.78))}
                  </span>
                  <span className="text-[10px] text-emerald-700 block font-semibold">22% Off</span>
                </div>
                <div className="bg-white border border-amber-300 rounded p-2 bg-amber-100/40">
                  <span className="text-[10px] text-neutral-500 block">100+ Pcs</span>
                  <span className="font-bold text-neutral-900 font-mono">
                    {formatINR(Math.round(product.sellingPrice * 0.70))}
                  </span>
                  <span className="text-[10px] text-emerald-700 block font-semibold">30% Off</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <p className="text-[11px] text-amber-800">
                  Tax invoice with GST input credit available for registered businesses.
                </p>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <button
                    type="button"
                    disabled={isOutOfStock}
                    onClick={() => setShowBulkMatrix(!showBulkMatrix)}
                    className="text-xs font-bold text-amber-900 bg-white border border-amber-400 hover:bg-amber-100 px-2.5 py-1 rounded transition-colors disabled:opacity-50"
                  >
                    {showBulkMatrix ? "Hide Bulk Matrix" : "Bulk Order Matrix"}
                  </button>
                  <Link
                    href={`/b2b?sku=${product.sku || ""}&title=${encodeURIComponent(product.title)}&cat=${product.category}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-brand-primary hover:underline"
                  >
                    <span>Inquire Wholesale</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              {/* Multi-Color Bulk Order Matrix */}
              {showBulkMatrix && !isOutOfStock && (
                <div className="mt-2 pt-3 border-t border-amber-300/70 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] text-amber-950 font-semibold">
                    <span>Enter piece count across shades to unlock wholesale slabs:</span>
                  </div>
                  <div className="space-y-1.5">
                    {(product.colors.length > 0
                      ? product.colors
                      : [{ id: "std", name: "Standard", hexCode: "#800020" }]
                    ).map((color) => {
                      const val = bulkColorQtys[color.name] || 0;
                      return (
                        <div
                          key={color.id}
                          className="flex items-center justify-between bg-white border border-amber-200 rounded px-2.5 py-1.5 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-neutral-300 flex-shrink-0"
                              style={{ backgroundColor: color.hexCode }}
                            />
                            <span className="font-medium text-neutral-800">{color.name}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setBulkColorQtys((prev) => ({
                                  ...prev,
                                  [color.name]: Math.max(0, (prev[color.name] || 0) + 10),
                                }))
                              }
                              className="px-1.5 py-0.5 text-[10px] font-bold bg-amber-100 hover:bg-amber-200 text-amber-900 rounded"
                            >
                              +10
                            </button>
                            <input
                              type="number"
                              min={0}
                              placeholder="0"
                              value={val === 0 ? "" : val}
                              onChange={(e) =>
                                setBulkColorQtys((prev) => ({
                                  ...prev,
                                  [color.name]: Math.max(0, parseInt(e.target.value || "0", 10) || 0),
                                }))
                              }
                              className="w-16 px-2 py-1 text-center font-mono text-xs border border-neutral-300 rounded focus:outline-none focus:border-brand-primary"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {(() => {
                    const totalMatrixQty = Object.values(bulkColorQtys).reduce((s, q) => s + q, 0);
                    const pricing = getWholesaleUnitPrice(
                      product.sellingPrice,
                      Math.max(1, totalMatrixQty),
                      product.wholesaleTiers
                    );
                    const lotSubtotal = totalMatrixQty * pricing.unitPrice;
                    return (
                      <div className="bg-white border border-amber-300 rounded p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="text-[11px]">
                          <p className="font-bold text-neutral-900">
                            Lot Total: {totalMatrixQty} pcs &bull; Rate: {formatINR(pricing.unitPrice)}/pc
                            {pricing.discountPercent > 0 && (
                              <span className="ml-1.5 text-emerald-700">
                                ({pricing.discountPercent}% B2B Off)
                              </span>
                            )}
                          </p>
                          <p className="text-neutral-500">
                            Est. Lot Value: <strong className="font-mono text-neutral-900">{formatINR(lotSubtotal)}</strong>
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={totalMatrixQty <= 0}
                          onClick={() => {
                            const entries = Object.entries(bulkColorQtys)
                              .filter(([, q]) => q > 0)
                              .map(([colorName, quantity]) => ({ colorName, quantity }));
                            if (entries.length === 0) return;
                            addBulkItems(product, entries);
                            toast.success(
                              `Added ${totalMatrixQty} pcs bulk lot (${formatINR(pricing.unitPrice)}/pc) to Bag!`
                            );
                          }}
                          className="bg-brand-primary text-white text-xs font-bold"
                        >
                          Add Bulk Lot to Bag
                        </Button>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>

            {/* Narrative */}
            <div className="space-y-1 text-xs sm:text-sm text-neutral-700 leading-relaxed pt-1">
              <p className="text-neutral-600">{product.description}</p>
            </div>

            {/* Trust Markers */}
            <div className="grid grid-cols-2 gap-3 pt-2 text-xs text-neutral-600">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-accent-gold flex-shrink-0" />
                <span>100% Handloom Weave</span>
              </div>
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-accent-gold flex-shrink-0" />
                <span>Pan-India Dispatch</span>
              </div>
              <div className="flex items-center gap-2">
                <HeartHandshake className="w-4 h-4 text-accent-gold flex-shrink-0" />
                <span>Direct Artisan Pay</span>
              </div>
              <div className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-semantic-whatsapp flex-shrink-0" />
                <span>WhatsApp Assistance</span>
              </div>
            </div>

            {/* Pincode Delivery & COD Serviceability Checker */}
            <PincodeChecker itemPrice={product.sellingPrice} />
          </div>

          {/* Action Buttons */}
          <div className="space-y-3 pt-4 border-t border-neutral-200">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Button
                variant="outline"
                size="lg"
                disabled={isOutOfStock}
                onClick={handleAddToCart}
                className="w-full text-sm font-semibold"
              >
                Add to Cart
              </Button>

              <Button
                variant="buynow"
                size="lg"
                disabled={isOutOfStock}
                onClick={handleBuyNow}
                className="w-full text-sm font-bold shadow-sm"
              >
                Buy Now
              </Button>
            </div>

            {isOutOfStock && (
              <form
                onSubmit={handleStockAlertSubmit}
                className="p-4 rounded-[8px] bg-amber-50 border border-amber-300 space-y-2.5"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
                  <Bell className="w-4 h-4 text-brand-primary flex-shrink-0" />
                  <span>Currently Out of Stock &mdash; Get Priority Restock Alert</span>
                </div>
                <p className="text-[11px] text-amber-900">
                  Enter your email or 10-digit WhatsApp mobile number and we&apos;ll alert you as soon as the weavers finish the next batch.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    required
                    value={notifyContact}
                    onChange={(e) => setNotifyContact(e.target.value)}
                    placeholder="Email or 10-digit mobile number"
                    aria-label="Contact for restock alert"
                    className="flex-1 px-3 py-2 text-xs bg-white border border-amber-300 rounded-[6px] focus:outline-none focus:border-brand-primary"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    isLoading={isSubscribingNotify}
                    className="whitespace-nowrap"
                  >
                    Notify Me
                  </Button>
                </div>
                {notifyFeedback && (
                  <p
                    className={`text-[11px] font-medium ${
                      notifyFeedback.type === "success" ? "text-emerald-800" : "text-red-700"
                    }`}
                  >
                    {notifyFeedback.text}
                  </p>
                )}
              </form>
            )}

            <div className="pt-2 text-center space-y-1.5">
              <button
                type="button"
                onClick={() => setShowInterceptModal(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-semantic-whatsapp transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-semantic-whatsapp" />
                <span>Prefer ordering directly via WhatsApp chat? Click here</span>
              </button>
              <p className="text-[11px] text-neutral-500">
                ⚡ Instant online checkout with Razorpay (UPI / Debit / Credit Cards / Netbanking) & Cash on Delivery (COD).
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Customer Reviews & Star Ratings Section (Phase 3) */}
      <ProductReviews
        productSlug={params.slug}
        productId={product.id}
        productTitle={product.title}
      />

      {/* Artisans Also Recommend / Related Handlooms (Phase 3) */}
      <RelatedProducts
        currentCategory={product.category}
        currentProductId={product.id}
      />

      {/* FULLSCREEN TOUCH ZOOM MODAL FOR MOBILE & TABLET (Req 13) */}
      {isMobileModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-neutral-950/95 flex flex-col justify-between p-4"
        >
          <div className="flex items-center justify-between text-white pb-3 border-b border-neutral-800">
            <span className="text-xs font-semibold tracking-wide">
              {product.title} ({activeImageIndex + 1}/{galleryImages.length})
            </span>
            <button
              onClick={() => setIsMobileModalOpen(false)}
              className="p-1.5 text-neutral-300 hover:text-white"
              aria-label="Close enlarged view"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="relative flex-1 w-full max-h-[75vh] my-auto">
            <Image
              src={activeImageUrl}
              alt={product.title}
              fill
              sizes="100vw"
              className="object-contain"
            />
          </div>

          {/* Bottom Thumbnails Strip in Mobile Modal */}
          <div className="flex items-center justify-center gap-2 overflow-x-auto py-2 no-scrollbar">
            {galleryImages.map((img, idx) => (
              <button
                key={`modal-${img.id || idx}`}
                onClick={() => handleSelectThumbnail(idx, img.imageUrl)}
                className={`relative w-12 h-16 rounded overflow-hidden border-2 flex-shrink-0 ${
                  activeImageUrl === img.imageUrl
                    ? "border-accent-gold"
                    : "border-neutral-700 opacity-60"
                }`}
              >
                <Image src={img.imageUrl} alt="" fill sizes="48px" className="object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Checkout Intercept Modal */}
      <BuyNowInterceptModal
        isOpen={showInterceptModal}
        onClose={() => setShowInterceptModal(false)}
        items={orderItem}
      />
    </div>
  );
}
