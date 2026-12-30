"use client";

import React, { useState, useEffect, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Plus,
  Edit2,
  Trash2,
  Check,
  ExternalLink,
  Package,
  Tag,
  Gift,
  MessageSquare,
  AlertCircle,
  CheckCircle2,
  X,
  Phone,
  Mail,
  Upload,
  ShieldCheck,
  Key,
  Lock,
  Image as ImageIcon,
  Star,
  RefreshCw,
  Server,
  ShoppingCart,
  Users,
  Printer,
  FileText,
  CheckSquare,
  Square,
  Search,
  Copy,
  Download,
  Eye,
  MapPin,
  Percent,
  Truck,
  BarChart3,
  RotateCcw,
  Settings,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { AmazonInvoice } from "@/components/admin/AmazonInvoice";
import { AdminReportsTab } from "@/components/admin/AdminReportsTab";
import { AdminReturnsTab } from "@/components/admin/AdminReturnsTab";
import { AdminSettingsTab } from "@/components/admin/AdminSettingsTab";
import { AdminQuotationsTab } from "@/components/admin/AdminQuotationsTab";
import { toast } from "@/lib/store/useToastStore";
import { formatINR } from "@/lib/formatters";
import { generateOrdersCsv } from "@/lib/export/ordersCsv";
import { CATEGORIES, getCategoryDefinition, normalizeCategory } from "@/lib/constants/categories";
import type { Product, ProductCategory, BadgeColor, Order, OrderStatus, CustomerProfile, Coupon } from "@/types";

interface OfferState {
  id: string;
  title: string;
  description: string;
  couponCode: string;
  isPopupActive: boolean;
}

interface EnquiryItem {
  id: string;
  type: "b2b" | "whatsapp_order";
  fullName: string;
  businessName?: string | null;
  gstin?: string | null;
  phone: string;
  email?: string | null;
  estimatedVolume?: string | null;
  message: string;
  status: "new" | "contacted" | "closed";
  createdAt: string;
}

function AdminDashboardContent() {
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("tab") || "products";

  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Multi-angle photo and color interfaces for product form
  interface FormColorItem {
    id?: string;
    name: string;
    hexCode: string;
    imageUrl?: string;
  }

  interface FormImageItem {
    id?: string;
    imageUrl: string;
    altText?: string; // Angle name: e.g. "Front View", "Back View", "Side / Border Angle", "Texture / Weave Detail", "Model Pose"
    colorName?: string; // Associated color name, or "" for General
    isPrimary: boolean;
  }

  // Create form state with multi-color & multi-angle support
  const [newProductForm, setNewProductForm] = useState({
    title: "",
    sku: "",
    category: "scarves_dupattas" as ProductCategory,
    fabric: "100% Pure Handloom Cotton",
    description: "Authentic handwoven textile crafted by traditional artisans.",
    mrp: 1000,
    sellingPrice: 599,
    stockCount: 15,
    colors: [
      { name: "Traditional Red", hexCode: "#DC2626", imageUrl: "" },
    ] as FormColorItem[],
    images: [
      {
        imageUrl: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800",
        altText: "Front View",
        colorName: "Traditional Red",
        isPrimary: true,
      },
    ] as FormImageItem[],
  });

  const [selectedUploadColor, setSelectedUploadColor] = useState<string>("Traditional Red");
  const [selectedAngleLabel, setSelectedAngleLabel] = useState<string>("Front View");
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [customImageUrlInput, setCustomImageUrlInput] = useState("");

  // Orders & Invoicing state
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [orderSearchQuery, setOrderSearchQuery] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>("all");
  const [selectedOrderIds, setSelectedOrderIds] = useState<Set<string>>(new Set());
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [ordersToPrint, setOrdersToPrint] = useState<Order[]>([]);

  // Customers state
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [isLoadingCustomers, setIsLoadingCustomers] = useState(false);
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");

  // Health and Password Rotation state (Req 5, 6, 10)
  const [healthData, setHealthData] = useState<any>(null);
  const [isLoadingHealth, setIsLoadingHealth] = useState(false);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [isRotatingPassword, setIsRotatingPassword] = useState(false);

  // Offers state
  const [offer, setOffer] = useState<OfferState | null>(null);
  const [isTogglingOffer, setIsTogglingOffer] = useState(false);
  const [isSavingOffer, setIsSavingOffer] = useState(false);
  const [offerForm, setOfferForm] = useState({
    title: "",
    couponCode: "",
    description: "",
  });

  // Enquiries state
  const [enquiries, setEnquiries] = useState<EnquiryItem[]>([]);
  const [isLoadingEnquiries, setIsLoadingEnquiries] = useState(false);
  const [enquiryStatusFilter, setEnquiryStatusFilter] = useState<string>("all");

  // Coupons state (Phase 2)
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [isLoadingCoupons, setIsLoadingCoupons] = useState(false);
  const [isCouponModalOpen, setIsCouponModalOpen] = useState(false);
  const [couponForm, setCouponForm] = useState({
    code: "",
    title: "",
    description: "",
    discountType: "percentage" as "percentage" | "flat",
    discountValue: 10,
    minOrderAmount: 499,
    maxDiscountAmount: 200,
  });

  // Tracking Modal State
  const [editingTrackingOrder, setEditingTrackingOrder] = useState<Order | null>(null);
  const [trackingForm, setTrackingForm] = useState({
    courier: "Delhivery",
    awbNumber: "",
  });

  // Real-Time Sync state & tracker refs
  const [isManualSyncing, setIsManualSyncing] = useState(false);
  const [isExportingBackup, setIsExportingBackup] = useState(false);
  const prevEnquiriesCountRef = React.useRef<number>(0);
  const prevOrdersCountRef = React.useRef<number>(0);
  const prevCustomersCountRef = React.useRef<number>(0);
  const initialLoadDoneRef = React.useRef<boolean>(false);

  // Load products
  const fetchProducts = async (isSilent = false) => {
    try {
      if (!isSilent) setIsLoading(true);
      const res = await fetch("/api/admin/products");
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setProducts(data.data);
      }
    } catch {
      if (!isSilent) setFeedback({ type: "error", text: "Failed to load products list from API." });
    } finally {
      if (!isSilent) setIsLoading(false);
    }
  };

  // Load active offer
  const fetchOffer = async () => {
    try {
      const res = await fetch("/api/offers/active");
      const data = await res.json();
      if (data.success && data.data) {
        setOffer(data.data);
        setOfferForm({
          title: data.data.title || "",
          couponCode: data.data.couponCode || "",
          description: data.data.description || "",
        });
      }
    } catch {
      console.warn("Could not fetch active offer");
    }
  };

  // Load enquiries
  const fetchEnquiries = async (isSilent = false) => {
    try {
      if (!isSilent) setIsLoadingEnquiries(true);
      const res = await fetch("/api/admin/enquiries");
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        const fresh: EnquiryItem[] = data.data;
        if (initialLoadDoneRef.current && fresh.length > prevEnquiriesCountRef.current) {
          const newCount = fresh.length - prevEnquiriesCountRef.current;
          const newest = fresh[0];
          toast.success(
            `🔔 ${newCount} New B2B Wholesale Enquiry from ${newest.fullName}${newest.businessName ? ` (${newest.businessName})` : ""}!`,
            7000
          );
        }
        prevEnquiriesCountRef.current = fresh.length;
        setEnquiries(fresh);
      }
    } catch {
      console.warn("Could not fetch enquiries");
    } finally {
      if (!isSilent) setIsLoadingEnquiries(false);
    }
  };

  // Load Admin Diagnostic Health
  const fetchAdminHealth = async (isSilent = false) => {
    try {
      if (!isSilent) setIsLoadingHealth(true);
      const res = await fetch("/api/admin/health");
      const data = await res.json();
      if (res.ok && data.success) {
        setHealthData(data.data);
      }
    } catch {
      console.warn("Failed to load admin health diagnostics");
    } finally {
      if (!isSilent) setIsLoadingHealth(false);
    }
  };

  const fetchAuditLogs = async () => {
    try {
      setIsLoadingAudit(true);
      const res = await fetch("/api/admin/audit?limit=40");
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.data)) {
        setAuditLogs(data.data);
      }
    } catch {
      console.warn("Failed to load audit logs");
    } finally {
      setIsLoadingAudit(false);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      setIsExportingBackup(true);
      const res = await fetch("/api/admin/backup");
      if (!res.ok) {
        toast.error("Failed to generate sanitized backup snapshot.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `ra-universal-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast.success("Sanitized JSON store backup downloaded!");
      fetchAuditLogs();
    } catch {
      toast.error("Network error while exporting store backup.");
    } finally {
      setIsExportingBackup(false);
    }
  };

  // Load Orders
  const fetchOrders = async (isSilent = false) => {
    try {
      if (!isSilent) setIsLoadingOrders(true);
      const res = await fetch("/api/orders");
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.data)) {
        const fresh: Order[] = data.data;
        if (initialLoadDoneRef.current && fresh.length > prevOrdersCountRef.current) {
          const newest = fresh[0];
          toast.success(
            `🛍️ New Order #${newest.orderNumber} received from ${newest.customerName}! (₹${newest.totalAmount})`,
            7000
          );
        }
        prevOrdersCountRef.current = fresh.length;
        setOrders(fresh);
      }
    } catch {
      console.warn("Could not fetch orders");
    } finally {
      if (!isSilent) setIsLoadingOrders(false);
    }
  };

  // Load Customers
  const fetchCustomers = async (isSilent = false) => {
    try {
      if (!isSilent) setIsLoadingCustomers(true);
      const res = await fetch("/api/admin/customers");
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.data)) {
        const fresh: CustomerProfile[] = data.data;
        if (initialLoadDoneRef.current && fresh.length > prevCustomersCountRef.current) {
          const newest = fresh[0];
          toast.info(
            `👤 New Customer registered: ${newest.fullName} (${newest.phone})`,
            6000
          );
        }
        prevCustomersCountRef.current = fresh.length;
        setCustomers(fresh);
      }
    } catch {
      console.warn("Could not fetch customers");
    } finally {
      if (!isSilent) setIsLoadingCustomers(false);
    }
  };

  // Load Coupons
  const fetchCoupons = async (isSilent = false) => {
    try {
      if (!isSilent) setIsLoadingCoupons(true);
      const res = await fetch("/api/admin/coupons");
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setCoupons(data.data);
      }
    } catch {
      console.warn("Could not fetch coupons");
    } finally {
      if (!isSilent) setIsLoadingCoupons(false);
    }
  };

  // Synchronize all sections
  const syncAll = async (isSilent = false) => {
    if (!isSilent) setIsManualSyncing(true);
    await Promise.all([
      fetchProducts(isSilent),
      fetchOrders(isSilent),
      fetchEnquiries(isSilent),
      fetchCustomers(isSilent),
      fetchCoupons(isSilent),
      fetchOffer(),
    ]);
    if (!isSilent) {
      setTimeout(() => setIsManualSyncing(false), 400);
      toast.success("All sections synchronized live!");
    }
  };

  // Update Enquiry Status
  const handleUpdateEnquiryStatus = async (
    enquiryId: string,
    newStatus: "new" | "contacted" | "closed"
  ) => {
    try {
      setEnquiries((prev) =>
        prev.map((e) => (e.id === enquiryId ? { ...e, status: newStatus } : e))
      );

      const res = await fetch("/api/admin/enquiries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: enquiryId, status: newStatus }),
      });

      if (res.ok) {
        toast.success(`Enquiry marked as "${newStatus.toUpperCase()}"!`);
      } else {
        toast.error("Failed to update enquiry status.");
        fetchEnquiries();
      }
    } catch {
      toast.error("Network error updating enquiry.");
      fetchEnquiries();
    }
  };

  // Delete Enquiry
  const handleDeleteEnquiry = async (enquiryId: string) => {
    if (!confirm("Are you sure you want to delete this enquiry record?")) return;

    try {
      setEnquiries((prev) => prev.filter((e) => e.id !== enquiryId));
      const res = await fetch(`/api/admin/enquiries?id=${enquiryId}`, {
        method: "DELETE",
      });

      if (res.ok) {
        toast.success("Enquiry deleted successfully.");
      } else {
        toast.error("Failed to delete enquiry.");
        fetchEnquiries();
      }
    } catch {
      toast.error("Network error deleting enquiry.");
      fetchEnquiries();
    }
  };

  // Coupon Management Handlers (Phase 2)
  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponForm.code.trim()) {
      toast.error("Coupon code is required");
      return;
    }

    try {
      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: couponForm.code.toUpperCase().trim(),
          title: couponForm.title.trim() || `Discount ${couponForm.code}`,
          description: couponForm.description.trim() || undefined,
          discountType: couponForm.discountType,
          discountValue: Number(couponForm.discountValue),
          minOrderAmount: Number(couponForm.minOrderAmount) || 0,
          maxDiscountAmount:
            couponForm.discountType === "percentage" && couponForm.maxDiscountAmount
              ? Number(couponForm.maxDiscountAmount)
              : undefined,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(`Coupon "${couponForm.code.toUpperCase()}" created successfully!`);
        setIsCouponModalOpen(false);
        setCouponForm({
          code: "",
          title: "",
          description: "",
          discountType: "percentage",
          discountValue: 10,
          minOrderAmount: 499,
          maxDiscountAmount: 200,
        });
        fetchCoupons();
      } else {
        toast.error(data.error?.message || "Failed to create coupon.");
      }
    } catch (err: any) {
      toast.error(err.message || "Network error creating coupon");
    }
  };

  const handleToggleCoupon = async (couponId: string, currentActive: boolean) => {
    try {
      const res = await fetch(`/api/admin/coupons/${couponId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !currentActive }),
      });
      if (res.ok) {
        toast.success(`Coupon ${!currentActive ? "activated" : "deactivated"}!`);
        setCoupons((prev) =>
          prev.map((c) => (c.id === couponId ? { ...c, isActive: !currentActive } : c))
        );
      }
    } catch {
      toast.error("Failed to toggle coupon.");
    }
  };

  const handleDeleteCoupon = async (couponId: string) => {
    if (!confirm("Are you sure you want to delete this coupon?")) return;
    try {
      const res = await fetch(`/api/admin/coupons/${couponId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast.success("Coupon deleted!");
        setCoupons((prev) => prev.filter((c) => c.id !== couponId));
      }
    } catch {
      toast.error("Failed to delete coupon.");
    }
  };

  // Update Order Status & Courier Tracking (Phase 2)
  const handleUpdateOrderStatus = async (
    orderId: string,
    newStatus: OrderStatus,
    trackingCourier?: string,
    trackingNumber?: string
  ) => {
    try {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                orderStatus: newStatus,
                ...(trackingCourier !== undefined ? { trackingCourier } : {}),
                ...(trackingNumber !== undefined ? { trackingNumber } : {}),
              }
            : o
        )
      );

      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderStatus: newStatus,
          trackingCourier,
          trackingNumber,
        }),
      });

      if (res.ok) {
        toast.success(`Order status updated to "${newStatus.toUpperCase()}"!`);
      } else {
        toast.error("Failed to update order status.");
        fetchOrders();
      }
    } catch {
      toast.error("Network error while updating order status.");
      fetchOrders();
    }
  };

  const handleSaveTracking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTrackingOrder) return;
    await handleUpdateOrderStatus(
      editingTrackingOrder.id,
      editingTrackingOrder.orderStatus,
      trackingForm.courier,
      trackingForm.awbNumber
    );
    setEditingTrackingOrder(null);
  };

  // Multi-select & Bulk Print helpers
  const handleToggleSelectOrder = (orderId: string) => {
    setSelectedOrderIds((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) {
        next.delete(orderId);
      } else {
        next.add(orderId);
      }
      return next;
    });
  };

  const handleSelectAllOrders = () => {
    if (selectedOrderIds.size === filteredOrders.length) {
      setSelectedOrderIds(new Set());
    } else {
      setSelectedOrderIds(new Set(filteredOrders.map((o) => o.id)));
    }
  };

  const handleSinglePrintInvoice = (order: Order) => {
    setOrdersToPrint([order]);
    setIsInvoiceModalOpen(true);
  };

  const handleBulkPrintInvoices = () => {
    const selected = orders.filter((o) => selectedOrderIds.has(o.id));
    if (selected.length === 0) {
      toast.warning("Please select at least one order to generate tax invoices.");
      return;
    }
    setOrdersToPrint(selected);
    setIsInvoiceModalOpen(true);
  };

  const handleExportOrdersCsv = () => {
    const targetOrders =
      selectedOrderIds.size > 0
        ? filteredOrders.filter((o) => selectedOrderIds.has(o.id))
        : filteredOrders;
    if (targetOrders.length === 0) {
      toast.warning("No orders match the current filter to export.");
      return;
    }
    const csvContent = generateOrdersCsv(targetOrders);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `ra-universal-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${targetOrders.length} order(s) to CSV!`);
  };

  const filteredOrders = orders.filter((order) => {
    if (!order) return false;
    if (orderStatusFilter !== "all" && order.orderStatus !== orderStatusFilter) {
      return false;
    }
    if (orderSearchQuery.trim()) {
      const q = orderSearchQuery.toLowerCase().trim();
      const matchNum = (order.orderNumber || "").toLowerCase().includes(q);
      const matchName = (order.customerName || "").toLowerCase().includes(q);
      const matchPhone = (order.customerPhone || "").includes(q);
      const matchCity = (order.shippingCity || "").toLowerCase().includes(q);
      const matchSku = Array.isArray(order.items)
        ? order.items.some(
            (i) =>
              (i?.sku || "").toLowerCase().includes(q) ||
              (i?.title || "").toLowerCase().includes(q)
          )
        : false;
      return matchNum || matchName || matchPhone || matchCity || matchSku;
    }
    return true;
  });

  const filteredCustomers = customers.filter((cust) => {
    if (!cust) return false;
    if (!customerSearchQuery.trim()) return true;
    const q = customerSearchQuery.toLowerCase();
    return (
      (cust.fullName || "").toLowerCase().includes(q) ||
      (cust.phone || "").includes(q) ||
      (cust.email && cust.email.toLowerCase().includes(q)) ||
      (cust.addressCity && cust.addressCity.toLowerCase().includes(q)) ||
      (cust.addressPincode && cust.addressPincode.includes(q))
    );
  });

  const filteredEnquiries = enquiries.filter((enq) => {
    if (!enq) return false;
    if (enquiryStatusFilter !== "all" && enq.status !== enquiryStatusFilter) {
      return false;
    }
    return true;
  });

  useEffect(() => {
    syncAll(false).then(() => {
      initialLoadDoneRef.current = true;
    });
    if (activeTab === "security") {
      fetchAdminHealth(false);
      fetchAuditLogs();
    }

    const interval = setInterval(() => {
      syncAll(true);
    }, 4000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  // Handle Server-Side Multi-File Image Upload with Color & Angle Mapping
  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    targetForm: "create" | "edit" = "create"
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const targetColor = selectedUploadColor;
    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      formData.append("files", files[i]);
    }

    try {
      setIsUploadingImage(true);
      toast.info("Uploading product photos to server...", 2000);
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const newUrls: string[] =
          data.data.urls ||
          (data.data.url ? [data.data.url] : data.data.imageUrl ? [data.data.imageUrl] : []);

        if (newUrls.length > 0) {
          const defaultAngles = [
            "Front View",
            "Back View",
            "Side / Border Angle",
            "Texture / Weave Detail",
            "Model Pose",
          ];

          if (targetForm === "create") {
            setNewProductForm((prev) => {
              const newImages: FormImageItem[] = newUrls.map((url, idx) => ({
                imageUrl: url,
                altText:
                  newUrls.length === 1 && selectedAngleLabel
                    ? selectedAngleLabel
                    : defaultAngles[idx % defaultAngles.length] || `Angle ${prev.images.length + idx + 1}`,
                colorName: targetColor || (prev.colors[0]?.name || ""),
                isPrimary: prev.images.length === 0 && idx === 0,
              }));

              const nextImages = [...prev.images, ...newImages];
              // Automatically sync the color's primary photo if currently empty
              const nextColors = prev.colors.map((c) => {
                if (
                  (!c.imageUrl || c.imageUrl === "") &&
                  (c.name === targetColor || (!targetColor && c === prev.colors[0]))
                ) {
                  return { ...c, imageUrl: newUrls[0] };
                }
                return c;
              });

              return {
                ...prev,
                images: nextImages,
                colors: nextColors,
              };
            });
          } else if (targetForm === "edit" && editingProduct) {
            setEditingProduct((prev) => {
              if (!prev) return null;
              const newImages = newUrls.map((url, idx) => ({
                id: `img-new-${Date.now()}-${idx}`,
                imageUrl: url,
                altText:
                  newUrls.length === 1 && selectedAngleLabel
                    ? selectedAngleLabel
                    : defaultAngles[idx % defaultAngles.length] || `Angle ${prev.images.length + idx + 1}`,
                colorName: targetColor || (prev.colors[0]?.name || ""),
                isPrimary: prev.images.length === 0 && idx === 0,
              }));

              return {
                ...prev,
                images: [...prev.images, ...newImages],
              };
            });
          }

          toast.success(`Successfully uploaded ${newUrls.length} photo(s)!`);
          setFeedback({
            type: "success",
            text: `Successfully uploaded ${newUrls.length} photo(s) for ${
              targetColor ? `color "${targetColor}"` : "product"
            } (${data.data.provider || "server storage"})!`,
          });
        }
      } else {
        toast.error(data.error?.message || "Failed to upload image(s)");
        setFeedback({ type: "error", text: data.error?.message || "Failed to upload image(s)" });
      }
    } catch {
      toast.error("Network error occurred during image upload");
      setFeedback({ type: "error", text: "Network error occurred during image upload" });
    } finally {
      setIsUploadingImage(false);
      e.target.value = "";
    }
  };

  const handleAddImageUrl = (targetForm: "create" | "edit" = "create") => {
    if (!customImageUrlInput || !customImageUrlInput.trim()) return;
    const trimmed = customImageUrlInput.trim();
    const targetColor = selectedUploadColor;

    if (targetForm === "create") {
      setNewProductForm((prev) => {
        const newImg: FormImageItem = {
          imageUrl: trimmed,
          altText: selectedAngleLabel || "Front View",
          colorName: targetColor || (prev.colors[0]?.name || ""),
          isPrimary: prev.images.length === 0,
        };
        const nextImages = [...prev.images, newImg];
        const nextColors = prev.colors.map((c) => {
          if (
            (!c.imageUrl || c.imageUrl === "") &&
            (c.name === targetColor || (!targetColor && c === prev.colors[0]))
          ) {
            return { ...c, imageUrl: trimmed };
          }
          return c;
        });
        return {
          ...prev,
          images: nextImages,
          colors: nextColors,
        };
      });
    } else if (targetForm === "edit" && editingProduct) {
      setEditingProduct((prev) => {
        if (!prev) return null;
        const newImg = {
          id: `img-url-${Date.now()}`,
          imageUrl: trimmed,
          altText: selectedAngleLabel || "Front View",
          colorName: targetColor || (prev.colors[0]?.name || ""),
          isPrimary: prev.images.length === 0,
        };
        return {
          ...prev,
          images: [...prev.images, newImg],
        };
      });
    }
    setCustomImageUrlInput("");
  };

  const handleSetPrimaryImage = (index: number, targetForm: "create" | "edit" = "create") => {
    if (targetForm === "create") {
      setNewProductForm((prev) => ({
        ...prev,
        images: prev.images.map((img, i) => ({ ...img, isPrimary: i === index })),
      }));
    } else if (targetForm === "edit" && editingProduct) {
      setEditingProduct((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          images: prev.images.map((img, i) => ({ ...img, isPrimary: i === index })),
        };
      });
    }
  };

  const handleRemoveImage = (index: number, targetForm: "create" | "edit" = "create") => {
    if (targetForm === "create") {
      setNewProductForm((prev) => {
        const filtered = prev.images.filter((_, i) => i !== index);
        if (filtered.length > 0 && !filtered.some((img) => img.isPrimary)) {
          filtered[0].isPrimary = true;
        }
        return { ...prev, images: filtered };
      });
    } else if (targetForm === "edit" && editingProduct) {
      setEditingProduct((prev) => {
        if (!prev) return null;
        const filtered = prev.images.filter((_, i) => i !== index);
        if (filtered.length > 0 && !filtered.some((img) => img.isPrimary)) {
          filtered[0].isPrimary = true;
        }
        return { ...prev, images: filtered };
      });
    }
  };

  const handleUpdateImageColor = (
    index: number,
    colorName: string,
    targetForm: "create" | "edit" = "create"
  ) => {
    if (targetForm === "create") {
      setNewProductForm((prev) => ({
        ...prev,
        images: prev.images.map((img, i) => (i === index ? { ...img, colorName } : img)),
      }));
    } else if (targetForm === "edit" && editingProduct) {
      setEditingProduct((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          images: prev.images.map((img, i) => (i === index ? { ...img, colorName } : img)),
        };
      });
    }
  };

  const handleUpdateImageAngle = (
    index: number,
    altText: string,
    targetForm: "create" | "edit" = "create"
  ) => {
    if (targetForm === "create") {
      setNewProductForm((prev) => ({
        ...prev,
        images: prev.images.map((img, i) => (i === index ? { ...img, altText } : img)),
      }));
    } else if (targetForm === "edit" && editingProduct) {
      setEditingProduct((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          images: prev.images.map((img, i) => (i === index ? { ...img, altText } : img)),
        };
      });
    }
  };

  // Color variant management helpers
  const handleAddColor = (targetForm: "create" | "edit" = "create") => {
    const defaultColorNames = [
      "Forest Green",
      "Indigo Blue",
      "Mustard Ochre",
      "Royal Maroon",
      "Jet Black",
      "Ivory White",
    ];
    if (targetForm === "create") {
      setNewProductForm((prev) => {
        const nextIdx = prev.colors.length;
        const nextName =
          defaultColorNames[nextIdx % defaultColorNames.length] || `Color ${nextIdx + 1}`;
        const nextHex =
          ["#15803D", "#1D4ED8", "#CA8A04", "#800000", "#171717", "#F5F5DC"][nextIdx % 6] ||
          "#4B5563";
        return {
          ...prev,
          colors: [...prev.colors, { name: nextName, hexCode: nextHex, imageUrl: "" }],
        };
      });
    } else if (targetForm === "edit" && editingProduct) {
      setEditingProduct((prev) => {
        if (!prev) return null;
        const nextIdx = prev.colors.length;
        const nextName =
          defaultColorNames[nextIdx % defaultColorNames.length] || `Color ${nextIdx + 1}`;
        const nextHex =
          ["#15803D", "#1D4ED8", "#CA8A04", "#800000", "#171717", "#F5F5DC"][nextIdx % 6] ||
          "#4B5563";
        return {
          ...prev,
          colors: [
            ...prev.colors,
            { id: `c-${Date.now()}`, name: nextName, hexCode: nextHex, imageUrl: "" },
          ],
        };
      });
    }
  };

  const handleRemoveColor = (index: number, targetForm: "create" | "edit" = "create") => {
    if (targetForm === "create") {
      setNewProductForm((prev) => {
        if (prev.colors.length <= 1) return prev;
        const removed = prev.colors[index].name;
        return {
          ...prev,
          colors: prev.colors.filter((_, i) => i !== index),
          images: prev.images.map((img) =>
            img.colorName === removed ? { ...img, colorName: "" } : img
          ),
        };
      });
    } else if (targetForm === "edit" && editingProduct) {
      setEditingProduct((prev) => {
        if (!prev || prev.colors.length <= 1) return prev;
        const removed = prev.colors[index].name;
        return {
          ...prev,
          colors: prev.colors.filter((_, i) => i !== index),
          images: prev.images.map((img) =>
            img.colorName === removed ? { ...img, colorName: "" } : img
          ),
        };
      });
    }
  };

  const handleColorChange = (
    index: number,
    field: "name" | "hexCode" | "imageUrl",
    value: string,
    targetForm: "create" | "edit" = "create"
  ) => {
    if (targetForm === "create") {
      setNewProductForm((prev) => {
        const oldName = prev.colors[index]?.name;
        const updated = prev.colors.map((c, i) => (i === index ? { ...c, [field]: value } : c));
        let updatedImages = prev.images;
        if (field === "name" && oldName) {
          updatedImages = prev.images.map((img) =>
            img.colorName === oldName ? { ...img, colorName: value } : img
          );
          if (selectedUploadColor === oldName) setSelectedUploadColor(value);
        }
        return { ...prev, colors: updated, images: updatedImages };
      });
    } else if (targetForm === "edit" && editingProduct) {
      setEditingProduct((prev) => {
        if (!prev) return null;
        const oldName = prev.colors[index]?.name;
        const updated = prev.colors.map((c, i) => (i === index ? { ...c, [field]: value } : c));
        let updatedImages = prev.images;
        if (field === "name" && oldName) {
          updatedImages = prev.images.map((img) =>
            img.colorName === oldName ? { ...img, colorName: value } : img
          );
          if (selectedUploadColor === oldName) setSelectedUploadColor(value);
        }
        return { ...prev, colors: updated, images: updatedImages };
      });
    }
  };

  // Handle Admin Password Rotation
  const handleRotatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setFeedback({ type: "error", text: "New password and confirmation do not match." });
      return;
    }
    if (passwordForm.newPassword.length < 8) {
      setFeedback({ type: "error", text: "New password must be at least 8 characters long." });
      return;
    }

    try {
      setIsRotatingPassword(true);
      const res = await fetch("/api/admin/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Admin password successfully updated!");
        setFeedback({ type: "success", text: "Admin password successfully updated and rotated!" });
        setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
        fetchAdminHealth();
      } else {
        toast.error(data.error?.message || "Failed to rotate password.");
        setFeedback({ type: "error", text: data.error?.message || "Failed to rotate password." });
      }
    } catch {
      toast.error("Network error occurred while updating password.");
      setFeedback({ type: "error", text: "Network error occurred while updating password." });
    } finally {
      setIsRotatingPassword(false);
    }
  };

  // Quick Toggle Product Status
  const handleToggleStatus = async (product: Product) => {
    const nextStatus = product.status === "active" ? "inactive" : "active";
    try {
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      if (res.ok) {
        setProducts((prev) =>
          prev.map((p) => (p.id === product.id ? { ...p, status: nextStatus } : p))
        );
        toast.success(`Product "${product.title}" is now ${nextStatus}.`);
        setFeedback({
          type: "success",
          text: `Product "${product.title}" is now ${nextStatus}.`,
        });
      }
    } catch {
      toast.error("Failed to update product status on server.");
      setFeedback({ type: "error", text: "Failed to update product status on server." });
    }
  };

  // Create Product Submit
  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newProductForm.sellingPrice > newProductForm.mrp) {
      toast.error("Selling Price cannot exceed MRP.");
      setFeedback({ type: "error", text: "Validation Error: Selling Price cannot exceed MRP." });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);

    try {
      const finalImages =
        newProductForm.images.length > 0
          ? newProductForm.images
          : [
              {
                imageUrl: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800",
                isPrimary: true,
                altText: "Front View",
                colorName: newProductForm.colors[0]?.name || "",
              },
            ];

      const primaryImg =
        finalImages.find((img) => img.isPrimary)?.imageUrl || finalImages[0]?.imageUrl;

      const finalColors = newProductForm.colors.map((c) => {
        const matchingImg = finalImages.find(
          (img) => img.colorName && img.colorName.toLowerCase() === c.name.toLowerCase()
        );
        return {
          name: c.name,
          hexCode: c.hexCode,
          imageUrl: c.imageUrl || matchingImg?.imageUrl || primaryImg,
          inStock: true,
        };
      });

      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: newProductForm.sku?.trim() || undefined,
          title: newProductForm.title,
          category: newProductForm.category,
          fabric: newProductForm.fabric,
          description: newProductForm.description,
          mrp: Number(newProductForm.mrp),
          sellingPrice: Number(newProductForm.sellingPrice),
          stockCount: Number(newProductForm.stockCount),
          images: finalImages.map((img, idx) => ({
            imageUrl: img.imageUrl,
            altText: img.altText || `Angle ${idx + 1}`,
            colorName: img.colorName || null,
            displayOrder: idx,
            isPrimary: img.isPrimary,
          })),
          colors: finalColors,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setIsCreateModalOpen(false);
        toast.success(`Product "${newProductForm.title}" published successfully!`);
        setFeedback({ type: "success", text: `Product "${newProductForm.title}" created successfully!` });
        fetchProducts();
      } else {
        toast.error(data.error?.message || "Failed to create product.");
        setFeedback({ type: "error", text: data.error?.message || "Failed to create product." });
      }
    } catch {
      toast.error("Network error occurred while creating product.");
      setFeedback({ type: "error", text: "Network error occurred while creating product." });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Update Product Submit
  const handleUpdateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    if (editingProduct.sellingPrice > editingProduct.mrp) {
      toast.error("Selling Price cannot exceed MRP.");
      setFeedback({ type: "error", text: "Validation Error: Selling Price cannot exceed MRP." });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);

    try {
      const finalImages =
        editingProduct.images && editingProduct.images.length > 0 ? editingProduct.images : [];
      const primaryImg =
        finalImages.find((img) => img.isPrimary)?.imageUrl || finalImages[0]?.imageUrl || "";

      const finalColors = (editingProduct.colors || []).map((c) => {
        const matchingImg = finalImages.find(
          (img) => img.colorName && img.colorName.toLowerCase() === c.name.toLowerCase()
        );
        return {
          name: c.name,
          hexCode: c.hexCode,
          imageUrl: c.imageUrl || matchingImg?.imageUrl || primaryImg,
          inStock: c.inStock ?? true,
        };
      });

      const res = await fetch(`/api/admin/products/${editingProduct.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: editingProduct.sku?.trim() || undefined,
          title: editingProduct.title,
          fabric: editingProduct.fabric,
          category: editingProduct.category,
          description: editingProduct.description,
          mrp: Number(editingProduct.mrp),
          sellingPrice: Number(editingProduct.sellingPrice),
          stockCount: Number(editingProduct.stockCount),
          status: editingProduct.status,
          images: finalImages.map((img, idx) => ({
            imageUrl: img.imageUrl,
            altText: img.altText || `Angle ${idx + 1}`,
            colorName: img.colorName || null,
            displayOrder: idx,
            isPrimary: img.isPrimary,
          })),
          colors: finalColors,
        }),
      });

      if (res.ok) {
        setEditingProduct(null);
        toast.success(`Product "${editingProduct.title}" updated successfully!`);
        setFeedback({ type: "success", text: `Product "${editingProduct.title}" updated successfully!` });
        fetchProducts();
      } else {
        const data = await res.json();
        toast.error(data.error?.message || "Failed to update product.");
        setFeedback({ type: "error", text: data.error?.message || "Failed to update product." });
      }
    } catch {
      toast.error("Network error occurred while updating product.");
      setFeedback({ type: "error", text: "Network error occurred while updating product." });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Product Submit
  const handleDeleteProduct = async (productId: string) => {
    try {
      const res = await fetch(`/api/admin/products/${productId}`, {
        method: "DELETE",
      });

      if (res.ok) {
        setProducts((prev) => prev.filter((p) => p.id !== productId));
        setDeletingProductId(null);
        toast.success("Product deleted from catalogue");
        setFeedback({ type: "success", text: "Product deleted from catalogue." });
      } else {
        toast.error("Failed to delete product from server.");
        setFeedback({ type: "error", text: "Failed to delete product from server." });
      }
    } catch {
      toast.error("Network error while deleting product.");
      setFeedback({ type: "error", text: "Network error while deleting product." });
    }
  };

  // Toggle Offer Active State
  const handleToggleOffer = async () => {
    if (!offer) return;
    setIsTogglingOffer(true);
    const nextState = !offer.isPopupActive;

    try {
      const res = await fetch(`/api/admin/offers/${offer.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPopupActive: nextState }),
      });

      if (res.ok) {
        setOffer({ ...offer, isPopupActive: nextState });
        toast.success(`Promotional banner is now ${nextState ? "active" : "disabled"}!`);
        setFeedback({
          type: "success",
          text: `Offer popup is now ${nextState ? "activated" : "deactivated"}.`,
        });
      }
    } catch {
      setFeedback({ type: "error", text: "Failed to update offer popup status." });
    } finally {
      setIsTogglingOffer(false);
    }
  };

  // Save Offer Copy & Coupon Details
  const handleSaveOfferDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offer) return;
    setIsSavingOffer(true);

    try {
      const res = await fetch(`/api/admin/offers/${offer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: offerForm.title,
          couponCode: offerForm.couponCode,
          description: offerForm.description,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setOffer(json.data);
        setOfferForm({
          title: json.data.title,
          couponCode: json.data.couponCode,
          description: json.data.description,
        });
        toast.success("Offer popup details updated & saved!");
      } else {
        toast.error(json?.error?.message || "Failed to update offer details.");
      }
    } catch {
      toast.error("Network error while saving offer details.");
    } finally {
      setIsSavingOffer(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-300">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-neutral-900">
            Administrative Control Panel
          </h1>
          <p className="text-xs sm:text-sm text-neutral-600 mt-0.5">
            Manage handloom catalogue, corner badges, promotional popups, and wholesale leads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Live Synced Status Pill */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold shadow-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Live Synced</span>
            <button
              type="button"
              onClick={() => syncAll(false)}
              disabled={isManualSyncing}
              title="Manual Live Refresh All Sections"
              className="ml-1 p-1 hover:bg-emerald-100 rounded text-emerald-700 transition-all active:scale-95"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isManualSyncing ? "animate-spin" : ""}`} />
            </button>
          </div>

          <Link
            href="/shop"
            target="_blank"
            className="text-xs font-semibold text-brand-primary flex items-center gap-1 hover:underline"
          >
            <span>View Live Shop</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          {activeTab === "products" && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsCreateModalOpen(true)}
              className="flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Product</span>
            </Button>
          )}

          {activeTab === "orders" && (
            <Button
              variant="primary"
              size="sm"
              onClick={handleBulkPrintInvoices}
              className="flex items-center gap-1.5 bg-neutral-900 hover:bg-neutral-800 text-white"
            >
              <Printer className="w-4 h-4" />
              <span>Print Selected Bills ({selectedOrderIds.size})</span>
            </Button>
          )}

          {activeTab === "coupons" && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsCouponModalOpen(true)}
              className="flex items-center gap-1.5 bg-purple-700 hover:bg-purple-800 text-white"
            >
              <Plus className="w-4 h-4" />
              <span>Create Coupon</span>
            </Button>
          )}
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-neutral-200 overflow-x-auto pb-2 text-xs font-semibold">
        <Link
          href="/admin?tab=products"
          className={`flex items-center gap-2 px-3.5 py-2 rounded-[6px] transition-colors whitespace-nowrap ${
            activeTab === "products"
              ? "bg-neutral-900 text-white"
              : "bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50"
          }`}
        >
          <Package className="w-4 h-4 text-accent-gold" />
          <span>Products Catalogue ({products.length})</span>
        </Link>

        <Link
          href="/admin?tab=orders"
          className={`flex items-center gap-2 px-3.5 py-2 rounded-[6px] transition-colors whitespace-nowrap ${
            activeTab === "orders"
              ? "bg-neutral-900 text-white"
              : "bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50"
          }`}
        >
          <ShoppingCart className="w-4 h-4 text-blue-500" />
          <span>Orders ({orders.length})</span>
          {orders.filter((o) => o?.orderStatus === "pending").length > 0 && (
            <span className="px-1.5 py-0.5 bg-amber-500 text-white rounded-full text-[10px] font-bold">
              {orders.filter((o) => o?.orderStatus === "pending").length}
            </span>
          )}
        </Link>

        <Link
          href="/admin?tab=customers"
          className={`flex items-center gap-2 px-3.5 py-2 rounded-[6px] transition-colors whitespace-nowrap ${
            activeTab === "customers"
              ? "bg-neutral-900 text-white"
              : "bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50"
          }`}
        >
          <Users className="w-4 h-4 text-emerald-500" />
          <span>Customers ({customers.length})</span>
        </Link>

        <Link
          href="/admin?tab=coupons"
          className={`flex items-center gap-2 px-3.5 py-2 rounded-[6px] transition-colors whitespace-nowrap ${
            activeTab === "coupons"
              ? "bg-neutral-900 text-white"
              : "bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50"
          }`}
        >
          <Percent className="w-4 h-4 text-purple-600" />
          <span>Coupons & Promos ({coupons.length})</span>
        </Link>

        <Link
          href="/admin?tab=offers"
          className={`flex items-center gap-2 px-3.5 py-2 rounded-[6px] transition-colors whitespace-nowrap ${
            activeTab === "offers"
              ? "bg-neutral-900 text-white"
              : "bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50"
          }`}
        >
          <Gift className="w-4 h-4 text-brand-primary" />
          <span>Offer Popups</span>
        </Link>

        <Link
          href="/admin?tab=tags"
          className={`flex items-center gap-2 px-3.5 py-2 rounded-[6px] transition-colors whitespace-nowrap ${
            activeTab === "tags"
              ? "bg-neutral-900 text-white"
              : "bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50"
          }`}
        >
          <Tag className="w-4 h-4 text-semantic-warning" />
          <span>Badges & Tags</span>
        </Link>

        <Link
          href="/admin?tab=enquiries"
          className={`flex items-center gap-2 px-3.5 py-2 rounded-[6px] transition-colors whitespace-nowrap ${
            activeTab === "enquiries"
              ? "bg-neutral-900 text-white"
              : "bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50"
          }`}
        >
          <MessageSquare className="w-4 h-4 text-semantic-whatsapp" />
          <span>B2B Enquiries ({enquiries.length})</span>
        </Link>

        <Link
          href="/admin?tab=quotations"
          className={`flex items-center gap-2 px-3.5 py-2 rounded-[6px] transition-colors whitespace-nowrap ${
            activeTab === "quotations"
              ? "bg-neutral-900 text-white"
              : "bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50"
          }`}
        >
          <FileText className="w-4 h-4 text-accent-gold" />
          <span>B2B Quotations</span>
        </Link>

        <Link
          href="/admin?tab=reports"
          className={`flex items-center gap-2 px-3.5 py-2 rounded-[6px] transition-colors whitespace-nowrap ${
            activeTab === "reports"
              ? "bg-neutral-900 text-white"
              : "bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50"
          }`}
        >
          <BarChart3 className="w-4 h-4 text-blue-500" />
          <span>Sales & Analytics</span>
        </Link>

        <Link
          href="/admin?tab=returns"
          className={`flex items-center gap-2 px-3.5 py-2 rounded-[6px] transition-colors whitespace-nowrap ${
            activeTab === "returns"
              ? "bg-neutral-900 text-white"
              : "bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50"
          }`}
        >
          <RotateCcw className="w-4 h-4 text-amber-500" />
          <span>Returns & Replacements</span>
        </Link>

        <Link
          href="/admin?tab=settings"
          className={`flex items-center gap-2 px-3.5 py-2 rounded-[6px] transition-colors whitespace-nowrap ${
            activeTab === "settings"
              ? "bg-neutral-900 text-white"
              : "bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50"
          }`}
        >
          <Settings className="w-4 h-4 text-neutral-500" />
          <span>Store Settings</span>
        </Link>

        <Link
          href="/admin?tab=security"
          className={`flex items-center gap-2 px-3.5 py-2 rounded-[6px] transition-colors whitespace-nowrap ${
            activeTab === "security"
              ? "bg-neutral-900 text-white"
              : "bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50"
          }`}
        >
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>Security & System Health</span>
        </Link>
      </div>

      {/* Action Feedback Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-[8px] flex items-center justify-between text-xs sm:text-sm ${
            feedback.type === "success"
              ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
              : "bg-red-50 border border-red-200 text-red-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            onClick={() => setFeedback(null)}
            className="p-1 hover:opacity-70 transition-opacity"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 1: PRODUCTS CATALOGUE CRUD */}
      {/* ================================================================== */}
      {activeTab === "products" && (
        <div className="space-y-6">
          {/* KPI Overview Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-[8px] border border-neutral-300 space-y-1 shadow-sm">
              <span className="text-xs font-semibold text-neutral-500 uppercase">Total Items</span>
              <p className="text-2xl font-bold text-neutral-900">{products.length}</p>
            </div>

            <div className="bg-white p-4 rounded-[8px] border border-neutral-300 space-y-1 shadow-sm">
              <span className="text-xs font-semibold text-neutral-500 uppercase">Active on Shop</span>
              <p className="text-2xl font-bold text-semantic-success">
                {products.filter((p) => p.status === "active").length}
              </p>
            </div>

            <div className="bg-white p-4 rounded-[8px] border border-neutral-300 space-y-1 shadow-sm">
              <span className="text-xs font-semibold text-neutral-500 uppercase">Men&apos;s Gamchas</span>
              <p className="text-2xl font-bold text-brand-primary">
                {products.filter((p) => normalizeCategory(p.category) === "mens_gamcha").length}
              </p>
            </div>

            <div className="bg-white p-4 rounded-[8px] border border-neutral-300 space-y-1 shadow-sm">
              <span className="text-xs font-semibold text-neutral-500 uppercase">Women&apos;s Dupattas</span>
              <p className="text-2xl font-bold text-accent-gold">
                {products.filter((p) => normalizeCategory(p.category) === "womens_dupatta").length}
              </p>
            </div>
          </div>

          {/* Products Table Card */}
          <div className="bg-white border border-neutral-300 rounded-[8px] overflow-hidden shadow-sm">
            <div className="p-4 border-b border-neutral-200 flex justify-between items-center">
              <h2 className="font-serif text-lg font-bold text-neutral-900">
                Catalogue Inventory ({products.length})
              </h2>
              <span className="text-xs text-neutral-500 hidden sm:inline">
                Click status pill to toggle active/inactive in live storefront
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-neutral-100 border-b border-neutral-200 text-neutral-700 font-semibold uppercase tracking-wider">
                    <th className="py-3 px-4">Item</th>
                    <th className="py-3 px-4">SKU / Unique ID</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Price (MRP / Sale)</th>
                    <th className="py-3 px-4">Discount</th>
                    <th className="py-3 px-4">Corner Badge</th>
                    <th className="py-3 px-4">Stock</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 text-neutral-800">
                  {isLoading ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-neutral-500">
                        <div className="flex items-center justify-center gap-2">
                          <div className="w-4 h-4 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
                          <span>Loading product catalogue...</span>
                        </div>
                      </td>
                    </tr>
                  ) : products.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-neutral-500">
                        No products available in catalogue. Click &quot;Add New Product&quot; to begin.
                      </td>
                    </tr>
                  ) : (
                    products.map((product) => (
                      <tr key={product.id} className="hover:bg-neutral-50 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="relative w-10 h-12 bg-neutral-100 rounded overflow-hidden flex-shrink-0">
                              <Image
                                src={product.images[0]?.imageUrl || "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800"}
                                alt={product.title}
                                fill
                                className="object-cover"
                              />
                            </div>
                            <div className="max-w-xs">
                              <p className="font-semibold text-neutral-900 line-clamp-1">{product.title}</p>
                              <p className="text-[11px] text-neutral-500 truncate">{product.fabric}</p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-4 font-mono font-bold text-neutral-800">
                          {product.sku || "—"}
                        </td>

                        <td className="py-3 px-4 font-medium text-xs text-neutral-800">
                          {getCategoryDefinition(product.category).name}
                        </td>

                        <td className="py-3 px-4">
                          <span className="font-bold text-neutral-900">{formatINR(product.sellingPrice)}</span>{" "}
                          <span className="text-neutral-400 line-through text-[11px]">{formatINR(product.mrp)}</span>
                        </td>

                        <td className="py-3 px-4">
                          <span className="font-bold text-semantic-success">
                            {product.discountPercentage}% OFF
                          </span>
                        </td>

                        <td className="py-3 px-4">
                          {product.badge ? (
                            <Badge color={product.badge.badgeColor}>{product.badge.name}</Badge>
                          ) : (
                            <span className="text-neutral-400">—</span>
                          )}
                        </td>

                        <td className="py-3 px-4 font-semibold">
                          {product.stockCount === 0 ? (
                            <span className="text-semantic-error">0 (Out of stock)</span>
                          ) : (
                            product.stockCount
                          )}
                        </td>

                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(product)}
                            className={`px-2.5 py-1 text-[11px] font-bold rounded-full transition-colors ${
                              product.status === "active"
                                ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                                : "bg-neutral-200 text-neutral-600 hover:bg-neutral-300"
                            }`}
                          >
                            {product.status === "active" ? "Active" : "Inactive"}
                          </button>
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              title="Edit Product"
                              onClick={() => setEditingProduct(product)}
                              className="p-1.5 text-neutral-600 hover:text-brand-primary rounded hover:bg-neutral-100 transition-colors"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              title="Delete Product"
                              onClick={() => setDeletingProductId(product.id)}
                              className="p-1.5 text-neutral-600 hover:text-semantic-error rounded hover:bg-neutral-100 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 2: PROMOTIONAL POPUP OFFERS */}
      {/* ================================================================== */}
      {activeTab === "offers" && (
        <div className="bg-white border border-neutral-300 rounded-[8px] p-6 space-y-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-200">
            <div>
              <h2 className="font-serif text-xl font-bold text-neutral-900">
                First-Visit Welcome Offer Configuration
              </h2>
              <p className="text-xs text-neutral-500 mt-1">
                Controls the dismissible promotional modal that greets first-time website visitors.
              </p>
            </div>

            {offer && (
              <Button
                variant={offer.isPopupActive ? "primary" : "outline"}
                size="md"
                onClick={handleToggleOffer}
                isLoading={isTogglingOffer}
              >
                {offer.isPopupActive ? "Active (Click to Deactivate)" : "Disabled (Click to Activate)"}
              </Button>
            )}
          </div>

          {offer && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              <form onSubmit={handleSaveOfferDetails} className="space-y-4">
                <Input
                  label="Offer Headline *"
                  required
                  value={offerForm.title}
                  onChange={(e) => setOfferForm({ ...offerForm, title: e.target.value })}
                  placeholder="First Order Free Delivery Across India"
                />

                <Input
                  label="Coupon Code *"
                  required
                  value={offerForm.couponCode}
                  onChange={(e) =>
                    setOfferForm({ ...offerForm, couponCode: e.target.value.toUpperCase() })
                  }
                  placeholder="FIRSTFREE"
                />

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Description Copy *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={offerForm.description}
                    onChange={(e) =>
                      setOfferForm({ ...offerForm, description: e.target.value })
                    }
                    className="w-full p-2.5 text-xs bg-white border border-neutral-300 rounded-[6px] focus:outline-none focus:border-brand-primary"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-neutral-700">Popup Status:</span>
                    <Badge color={offer.isPopupActive ? "green" : "gray"}>
                      {offer.isPopupActive ? "Live on Storefront" : "Deactivated"}
                    </Badge>
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    isLoading={isSavingOffer}
                  >
                    Save Offer Copy
                  </Button>
                </div>
              </form>

              {/* Live Offer Preview Box */}
              <div className="bg-brand-secondary/40 border-2 border-dashed border-brand-primary/40 rounded-[12px] p-6 text-center space-y-3">
                <Gift className="w-8 h-8 text-brand-primary mx-auto" />
                <span className="text-[10px] font-bold text-accent-gold uppercase tracking-widest block">
                  Live Modal Preview
                </span>
                <h4 className="font-serif text-lg font-bold text-neutral-900">
                  {offerForm.title || offer.title}
                </h4>
                <div className="p-2.5 bg-white border border-brand-primary/30 rounded inline-block">
                  <span className="font-mono font-bold text-brand-primary tracking-wider">
                    {offerForm.couponCode || offer.couponCode}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-600 max-w-xs mx-auto">
                  {offerForm.description || offer.description}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB: COUPONS & DISCOUNT CODES (Phase 2) */}
      {/* ================================================================== */}
      {activeTab === "coupons" && (
        <div className="space-y-6">
          {/* Coupon Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-[8px] border border-neutral-300 shadow-sm space-y-1">
              <span className="text-[11px] font-semibold text-neutral-500 uppercase">Total Coupons</span>
              <p className="text-2xl font-bold text-neutral-900">{coupons.length}</p>
            </div>
            <div className="bg-white p-4 rounded-[8px] border border-neutral-300 shadow-sm space-y-1">
              <span className="text-[11px] font-semibold text-neutral-500 uppercase">Active Promos</span>
              <p className="text-2xl font-bold text-emerald-600">{coupons.filter((c) => c.isActive).length}</p>
            </div>
            <div className="bg-white p-4 rounded-[8px] border border-neutral-300 shadow-sm space-y-1">
              <span className="text-[11px] font-semibold text-neutral-500 uppercase">Percentage Discounts</span>
              <p className="text-2xl font-bold text-purple-600">
                {coupons.filter((c) => c.discountType === "percentage").length}
              </p>
            </div>
            <div className="bg-white p-4 rounded-[8px] border border-neutral-300 shadow-sm space-y-1">
              <span className="text-[11px] font-semibold text-neutral-500 uppercase">Flat Reductions</span>
              <p className="text-2xl font-bold text-blue-600">
                {coupons.filter((c) => c.discountType === "flat").length}
              </p>
            </div>
          </div>

          {/* Coupons Table Card */}
          <div className="bg-white border border-neutral-300 rounded-[8px] overflow-hidden shadow-sm">
            <div className="p-4 border-b border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg font-bold text-neutral-900">
                  Promotional Coupon Codes ({coupons.length})
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Dynamic discount codes validated server-side during multi-step checkout.
                </p>
              </div>

              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsCouponModalOpen(true)}
                className="flex items-center gap-1.5 bg-neutral-900 hover:bg-neutral-800 text-white self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" />
                <span>Add Promo Code</span>
              </Button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-neutral-100 border-b border-neutral-200 text-neutral-700 font-semibold uppercase tracking-wider">
                    <th className="py-3 px-4">Coupon Code</th>
                    <th className="py-3 px-4">Title & Details</th>
                    <th className="py-3 px-4">Discount Value</th>
                    <th className="py-3 px-4">Min Order</th>
                    <th className="py-3 px-4">Max Cap</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 text-neutral-800">
                  {isLoadingCoupons ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-neutral-500">
                        Loading coupons...
                      </td>
                    </tr>
                  ) : coupons.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-neutral-500">
                        No coupons found. Create your first discount promo above!
                      </td>
                    </tr>
                  ) : (
                    coupons.map((coupon) => (
                      <tr key={coupon.id} className="hover:bg-neutral-50 transition-colors">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="font-mono font-bold text-xs bg-purple-50 text-purple-700 border border-purple-200 px-2 py-1 rounded">
                            {coupon.code}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-bold text-neutral-900">{coupon.title}</p>
                          {coupon.description && (
                            <p className="text-[11px] text-neutral-500 mt-0.5">{coupon.description}</p>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-bold text-neutral-800">
                          {coupon.discountType === "percentage"
                            ? `${coupon.discountValue}% OFF`
                            : `₹${coupon.discountValue} FLAT`}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-mono">
                          {coupon.minOrderAmount ? `₹${coupon.minOrderAmount}` : "None"}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-mono text-neutral-500">
                          {coupon.maxDiscountAmount ? `₹${coupon.maxDiscountAmount}` : "No Limit"}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleToggleCoupon(coupon.id, coupon.isActive)}
                            className={`px-2.5 py-1 text-[11px] font-bold rounded-full transition-colors ${
                              coupon.isActive
                                ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                                : "bg-neutral-200 text-neutral-600 hover:bg-neutral-300"
                            }`}
                          >
                            {coupon.isActive ? "Active" : "Disabled"}
                          </button>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-right">
                          <button
                            type="button"
                            title="Delete Coupon"
                            onClick={() => handleDeleteCoupon(coupon.id)}
                            className="p-1.5 text-neutral-500 hover:text-red-600 rounded hover:bg-neutral-100 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 3: CORNER BADGES & TAGS */}
      {/* ================================================================== */}
      {activeTab === "tags" && (
        <div className="bg-white border border-neutral-300 rounded-[8px] p-6 space-y-6 shadow-sm">
          <div className="pb-4 border-b border-neutral-200">
            <h2 className="font-serif text-xl font-bold text-neutral-900">
              Corner Badges & Merchandising Tags
            </h2>
            <p className="text-xs text-neutral-500 mt-1">
              Admin-configurable tags pinned to the top-left corner of product cards.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 border border-neutral-200 rounded-[8px] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-neutral-900 text-sm">Sale Tag</span>
                <Badge color="red">Sale</Badge>
              </div>
              <p className="text-xs text-neutral-500">Pinned on promotional or deeply discounted handlooms.</p>
              <span className="text-[10px] font-mono text-neutral-400">Slug: sale</span>
            </div>

            <div className="p-4 border border-neutral-200 rounded-[8px] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-neutral-900 text-sm">Best Selling</span>
                <Badge color="yellow">Best Selling</Badge>
              </div>
              <p className="text-xs text-neutral-500">Highlights popular high-converting handloom dupattas.</p>
              <span className="text-[10px] font-mono text-neutral-400">Slug: best-selling</span>
            </div>

            <div className="p-4 border border-neutral-200 rounded-[8px] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-neutral-900 text-sm">Low Stock Tag</span>
                <Badge color="orange">Only 2-3 Left</Badge>
              </div>
              <p className="text-xs text-neutral-500">Creates purchase urgency for limited cluster runs.</p>
              <span className="text-[10px] font-mono text-neutral-400">Slug: only-2-3-left</span>
            </div>

            <div className="p-4 border border-neutral-200 rounded-[8px] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-neutral-900 text-sm">Out of Stock</span>
                <Badge color="gray">Out of Stock</Badge>
              </div>
              <p className="text-xs text-neutral-500">Automatically disables Add to Cart and Buy Now buttons.</p>
              <span className="text-[10px] font-mono text-neutral-400">Slug: out-of-stock</span>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 4: B2B ENQUIRIES & WHATSAPP LEADS */}
      {/* ================================================================== */}
      {activeTab === "enquiries" && (
        <div className="bg-white border border-neutral-300 rounded-[8px] overflow-hidden shadow-sm">
          <div className="p-4 border-b border-neutral-200 flex flex-wrap justify-between items-center gap-4">
            <div>
              <h2 className="font-serif text-lg font-bold text-neutral-900 flex items-center gap-2">
                <span>Customer & Wholesale Enquiries ({enquiries.length})</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Synced
                </span>
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                B2B wholesale quotation requests and WhatsApp checkout intent logs. Auto-refreshes in real-time.
              </p>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setEnquiryStatusFilter("all")}
                className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
                  enquiryStatusFilter === "all"
                    ? "bg-primary-900 text-white"
                    : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                }`}
              >
                All ({enquiries.length})
              </button>
              <button
                type="button"
                onClick={() => setEnquiryStatusFilter("new")}
                className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
                  enquiryStatusFilter === "new"
                    ? "bg-blue-600 text-white"
                    : "bg-blue-50 text-blue-700 hover:bg-blue-100"
                }`}
              >
                New ({enquiries.filter((e) => e.status === "new").length})
              </button>
              <button
                type="button"
                onClick={() => setEnquiryStatusFilter("contacted")}
                className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
                  enquiryStatusFilter === "contacted"
                    ? "bg-amber-600 text-white"
                    : "bg-amber-50 text-amber-700 hover:bg-amber-100"
                }`}
              >
                Contacted ({enquiries.filter((e) => e.status === "contacted").length})
              </button>
              <button
                type="button"
                onClick={() => setEnquiryStatusFilter("closed")}
                className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
                  enquiryStatusFilter === "closed"
                    ? "bg-emerald-600 text-white"
                    : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                }`}
              >
                Closed ({enquiries.filter((e) => e.status === "closed").length})
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-neutral-100 border-b border-neutral-200 text-neutral-700 font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Name & Contact</th>
                  <th className="py-3 px-4">Business / Volume</th>
                  <th className="py-3 px-4">Message / Requirements</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 text-neutral-800">
                {isLoadingEnquiries ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-neutral-500">
                      Loading inquiries...
                    </td>
                  </tr>
                ) : filteredEnquiries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-neutral-500">
                      {enquiryStatusFilter === "all"
                        ? "No customer enquiries captured yet. Submissions from /b2b and /contact will appear here in real-time."
                        : `No enquiries found with status "${enquiryStatusFilter}".`}
                    </td>
                  </tr>
                ) : (
                  filteredEnquiries.map((enq) => {
                    const cleanPhone = enq.phone.replace(/[^0-9]/g, "").slice(-10);
                    const whatsappMsg = `Namaste ${enq.fullName}, we received your ${
                      enq.type === "b2b" ? "B2B wholesale quotation enquiry" : "order enquiry"
                    } on RA Universal (${enq.businessName ? enq.businessName + " - " : ""}${
                      enq.estimatedVolume ? enq.estimatedVolume + " pcs" : ""
                    }). Let's discuss pricing and catalogue options!`;
                    const whatsappUrl = `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(
                      whatsappMsg
                    )}`;

                    return (
                      <tr key={enq.id} className="hover:bg-neutral-50 transition-colors">
                        <td className="py-3 px-4 whitespace-nowrap text-neutral-500">
                          <div>{new Date(enq.createdAt).toLocaleDateString("en-IN")}</div>
                          <div className="text-[10px] text-neutral-400">
                            {new Date(enq.createdAt).toLocaleTimeString("en-IN", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap font-semibold">
                          <Badge color={enq.type === "b2b" ? "yellow" : "green"}>
                            {enq.type === "b2b" ? "B2B Wholesale" : "WhatsApp Order"}
                          </Badge>
                        </td>

                        <td className="py-3 px-4">
                          <p className="font-bold text-neutral-900">{enq.fullName}</p>
                          <a
                            href={`tel:${enq.phone}`}
                            className="text-neutral-600 hover:text-primary-800 flex items-center gap-1 mt-0.5"
                          >
                            <Phone className="w-3 h-3 text-neutral-400" />
                            <span>+91 {enq.phone}</span>
                          </a>
                          {enq.email && (
                            <a
                              href={`mailto:${enq.email}`}
                              className="text-neutral-500 hover:text-neutral-800 flex items-center gap-1 mt-0.5"
                            >
                              <Mail className="w-3 h-3 text-neutral-400" />
                              <span>{enq.email}</span>
                            </a>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          <p className="font-medium text-neutral-900">{enq.businessName || "—"}</p>
                          {enq.estimatedVolume ? (
                            <span className="inline-block mt-0.5 px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold text-[10px]">
                              Qty: {enq.estimatedVolume} pcs
                            </span>
                          ) : (
                            <span className="text-neutral-400 text-[11px]">Retail / Direct</span>
                          )}
                        </td>

                        <td className="py-3 px-4 max-w-xs">
                          <p className="line-clamp-3 text-neutral-700 whitespace-pre-wrap">{enq.message}</p>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          <select
                            value={enq.status}
                            onChange={(e) =>
                              handleUpdateEnquiryStatus(
                                enq.id,
                                e.target.value as "new" | "contacted" | "closed"
                              )
                            }
                            className={`text-xs font-semibold rounded px-2.5 py-1 border transition-colors cursor-pointer ${
                              enq.status === "new"
                                ? "bg-blue-50 text-blue-800 border-blue-300"
                                : enq.status === "contacted"
                                ? "bg-amber-50 text-amber-800 border-amber-300"
                                : "bg-emerald-50 text-emerald-800 border-emerald-300"
                            }`}
                          >
                            <option value="new">🔵 New</option>
                            <option value="contacted">🟡 Contacted</option>
                            <option value="closed">🟢 Closed</option>
                          </select>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                              href={`/admin?tab=quotations&enquiryId=${enq.id}`}
                              className="px-2 py-1 text-[11px] font-semibold text-brand-primary bg-amber-50 hover:bg-amber-100 rounded border border-amber-300 transition-colors flex items-center gap-1"
                              title="Create Wholesale Quotation from this Enquiry"
                            >
                              <FileText className="w-3 h-3" />
                              <span>Quote</span>
                            </Link>
                            <a
                              href={whatsappUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 rounded border border-emerald-200 transition-colors"
                              title="Chat on WhatsApp"
                              aria-label="Chat on WhatsApp"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                            </a>
                            <a
                              href={`tel:${enq.phone}`}
                              className="p-1.5 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded border border-neutral-200 transition-colors"
                              title="Call customer"
                              aria-label="Call customer"
                            >
                              <Phone className="w-3.5 h-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => handleDeleteEnquiry(enq.id)}
                              className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded border border-red-200 transition-colors"
                              title="Delete enquiry"
                              aria-label="Delete enquiry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB: SECURITY & SYSTEM HEALTH (Req 5, 6, 10) */}
      {/* ================================================================== */}
      {activeTab === "security" && (
        <div className="space-y-6">
          {/* Health Diagnostics Card */}
          <div className="bg-white border border-neutral-300/80 rounded-[8px] p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
              <div className="flex items-center gap-2">
                <Server className="w-5 h-5 text-brand-primary" />
                <h2 className="font-serif text-lg font-bold text-neutral-900">
                  Real-Time Infrastructure Health
                </h2>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchAdminHealth(false)}
                isLoading={isLoadingHealth}
                className="flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingHealth ? "animate-spin" : ""}`} />
                <span>Refresh Diagnostics</span>
              </Button>
            </div>

            {healthData ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="p-4 rounded-[6px] bg-neutral-50 border border-neutral-200 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-neutral-500 font-semibold">Database & Storage Engine</span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                          healthData.diagnostics?.database?.status === "connected"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {healthData.diagnostics?.database?.status === "connected"
                          ? "Live PostgreSQL"
                          : "Persistent File Engine"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          healthData.diagnostics?.database?.status === "connected"
                            ? "bg-emerald-500"
                            : "bg-amber-500"
                        }`}
                      />
                      <span className="font-bold text-neutral-900 uppercase">
                        {healthData.diagnostics?.database?.status === "connected"
                          ? "CONNECTED"
                          : "FALLBACK PERSISTENCE ACTIVE"}
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-500">
                      {healthData.diagnostics?.database?.status === "connected"
                        ? `Query Latency: ${healthData.diagnostics.database.latencyMs} ms (${healthData.diagnostics?.database?.connectionTarget})`
                        : "Engine: Resilient Atomic File Store (.data/*.json) - 100% Operational"}
                    </p>
                  </div>

                  <div className="p-4 rounded-[6px] bg-neutral-50 border border-neutral-200 space-y-1">
                    <span className="text-neutral-500 font-semibold">Image Asset Storage</span>
                    <p className="font-bold text-neutral-900 capitalize">
                      {healthData.diagnostics?.storage?.provider || "Local / Public"}
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      {healthData.diagnostics?.storage?.isCloudinaryConfigured
                        ? "Cloudinary secure server-side configured"
                        : "Using local public/uploads directory"}
                    </p>
                  </div>

                  <div className="p-4 rounded-[6px] bg-neutral-50 border border-neutral-200 space-y-1">
                    <span className="text-neutral-500 font-semibold">Environment & Memory</span>
                    <p className="font-bold text-neutral-900">
                      Node: {healthData.environment}
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      RSS Memory: {healthData.diagnostics?.memoryUsageMb} MB | Uptime: {healthData.uptimeSeconds}s
                    </p>
                  </div>
                </div>

                {healthData.diagnostics?.database?.status !== "connected" && (
                  <div className="p-4 bg-amber-50/90 border border-amber-200 rounded-[8px] text-xs space-y-2">
                    <div className="flex items-center gap-2 text-amber-900 font-bold">
                      <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                      <span>Production Database Status & Connection Guide</span>
                    </div>
                    <p className="text-amber-800 leading-relaxed text-[11px]">
                      Localhost port 5432 PostgreSQL is currently offline. The entire e-commerce platform is operating smoothly on <strong>Resilient Persistent Storage</strong> (<code className="bg-amber-100/70 px-1 py-0.5 rounded text-[10px] font-mono">.data/*.json</code>), ensuring all orders, products, customers, and B2B leads are permanently stored.
                    </p>
                    <div className="pt-2 border-t border-amber-200/60 text-neutral-700 text-[11px] space-y-1">
                      <p className="font-semibold text-neutral-900">How to connect a live Cloud PostgreSQL database for Production / Vercel:</p>
                      <ol className="list-decimal list-inside space-y-0.5 text-neutral-600">
                        <li>Create a free PostgreSQL instance on <a href="https://neon.tech" target="_blank" rel="noreferrer" className="text-primary-800 underline font-medium">Neon</a>, <a href="https://supabase.com" target="_blank" rel="noreferrer" className="text-primary-800 underline font-medium">Supabase</a>, or <a href="https://vercel.com/storage/postgres" target="_blank" rel="noreferrer" className="text-primary-800 underline font-medium">Vercel Postgres</a>.</li>
                        <li>Copy your connection URI and set <code className="bg-neutral-100 px-1 py-0.5 rounded font-mono text-[10px]">DATABASE_URL=&quot;postgresql://...&quot;</code> in your <code className="bg-neutral-100 px-1 py-0.5 rounded font-mono text-[10px]">.env.local</code> (or Vercel Environment Variables).</li>
                        <li>Run <code className="bg-neutral-100 px-1 py-0.5 rounded font-mono text-[10px]">npm run db:push</code> to synchronize all schemas, then click <strong>&quot;Refresh Diagnostics&quot;</strong> above!</li>
                      </ol>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-xs text-neutral-500 py-3">
                Click &quot;Refresh Diagnostics&quot; to probe current PostgreSQL and server metrics.
              </div>
            )}
          </div>

          {/* Admin Password Rotation Card (Req 10) */}
          <div className="bg-white border border-neutral-300/80 rounded-[8px] p-6 shadow-sm space-y-4">
            <div className="pb-3 border-b border-neutral-200">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-accent-gold" />
                <h2 className="font-serif text-lg font-bold text-neutral-900">
                  Rotate Administrator Password
                </h2>
              </div>
              <p className="text-xs text-neutral-600 mt-1">
                Protect your production store by rotating the initial bootstrap credentials. Passwords are encrypted with bcrypt (12 rounds) in the database.
              </p>
            </div>

            <form onSubmit={handleRotatePassword} className="max-w-md space-y-4">
              <Input
                label="Current Password"
                type="password"
                required
                placeholder="Enter existing admin password"
                value={passwordForm.currentPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
              />

              <Input
                label="New Password"
                type="password"
                required
                placeholder="Minimum 8 characters"
                value={passwordForm.newPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
              />

              <Input
                label="Confirm New Password"
                type="password"
                required
                placeholder="Repeat new password"
                value={passwordForm.confirmPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
              />

                <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isRotatingPassword}
                className="w-full flex items-center justify-center gap-1.5"
              >
                <Key className="w-4 h-4" />
                <span>Update Admin Password</span>
              </Button>
            </form>
          </div>

          {/* Database Backup & Disaster Recovery Export Card */}
          <div className="bg-white border border-neutral-300/80 rounded-[8px] p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Download className="w-5 h-5 text-brand-primary" />
                <h2 className="font-serif text-lg font-bold text-neutral-900">
                  Database Backup &amp; Recovery Export
                </h2>
              </div>
              <p className="text-xs text-neutral-600 max-w-2xl">
                Download a complete, sanitized JSON snapshot of products, orders, B2B quotations, coupons, enquiries, settings, and customer directories. Password hashes and gateway signatures are automatically scrubbed.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadBackup}
              isLoading={isExportingBackup}
              className="flex items-center gap-1.5 flex-shrink-0 border-brand-primary text-brand-primary hover:bg-brand-cream/40"
            >
              <Download className="w-4 h-4" />
              <span>Export JSON Backup</span>
            </Button>
          </div>

          {/* Security & Admin Audit Trail Card */}
          <div className="bg-white border border-neutral-300/80 rounded-[8px] p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
              <div>
                <h2 className="font-serif text-lg font-bold text-neutral-900">
                  Admin Activity &amp; Security Audit Trail
                </h2>
                <p className="text-xs text-neutral-500">
                  Immutable log of order updates, stock cancellations, product changes, and quotation approvals.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={fetchAuditLogs}
                isLoading={isLoadingAudit}
                className="flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </Button>
            </div>

            {auditLogs.length === 0 ? (
              <p className="text-xs text-neutral-500 py-4">
                No admin mutation audit logs recorded yet. Changes to orders, products, quotations, or settings will appear here automatically.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-neutral-100 border-b border-neutral-200 text-neutral-700 font-semibold uppercase tracking-wider text-[10px]">
                      <th className="py-2.5 px-3">Timestamp</th>
                      <th className="py-2.5 px-3">Action</th>
                      <th className="py-2.5 px-3">Actor</th>
                      <th className="py-2.5 px-3">Target</th>
                      <th className="py-2.5 px-3">Summary</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-neutral-50">
                        <td className="py-2.5 px-3 text-[11px] text-neutral-500 whitespace-nowrap font-mono">
                          {new Date(log.createdAt).toLocaleString("en-IN")}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded bg-neutral-100 border border-neutral-300 font-mono text-[10px] font-bold text-neutral-800">
                            {log.action}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-neutral-800">
                          {log.actorName} ({log.actorRole})
                        </td>
                        <td className="py-2.5 px-3 text-[11px] font-mono text-neutral-600">
                          {log.targetType}:{String(log.targetId).slice(0, 14)}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-neutral-700">{log.summary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB: SALES REPORTS & ANALYTICS (Phase 2 & 4) */}
      {/* ================================================================== */}
      {activeTab === "reports" && <AdminReportsTab />}

      {/* ================================================================== */}
      {/* TAB: RETURNS & REPLACEMENTS (Phase 3) */}
      {/* ================================================================== */}
      {activeTab === "returns" && <AdminReturnsTab />}

      {/* ================================================================== */}
      {/* TAB: STORE & LOGISTICS SETTINGS (Phase 2 & 4) */}
      {/* ================================================================== */}
      {activeTab === "settings" && <AdminSettingsTab />}

      {/* ================================================================== */}
      {/* TAB: B2B WHOLESALE QUOTATIONS & PROFORMA (Phase 6) */}
      {/* ================================================================== */}
      {activeTab === "quotations" && <AdminQuotationsTab />}

      {/* ================================================================== */}
      {/* TAB 6: ORDERS MANAGEMENT & AMAZON INVOICING */}
      {/* ================================================================== */}
      {activeTab === "orders" && (
        <div className="space-y-6">
          {/* Order Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-7 gap-3">
            <div className="bg-white p-3.5 rounded-[8px] border border-neutral-300 space-y-1 shadow-sm">
              <span className="text-[11px] font-semibold text-neutral-500 uppercase">Total Orders</span>
              <p className="text-xl font-bold text-neutral-900">{orders.length}</p>
            </div>
            <div className="bg-white p-3.5 rounded-[8px] border border-neutral-300 space-y-1 shadow-sm">
              <span className="text-[11px] font-semibold text-neutral-500 uppercase">Pending</span>
              <p className="text-xl font-bold text-amber-600">
                {orders.filter((o) => o?.orderStatus === "pending").length}
              </p>
            </div>
            <div className="bg-white p-3.5 rounded-[8px] border border-neutral-300 space-y-1 shadow-sm">
              <span className="text-[11px] font-semibold text-neutral-500 uppercase">Confirmed</span>
              <p className="text-xl font-bold text-blue-600">
                {orders.filter((o) => o?.orderStatus === "confirmed").length}
              </p>
            </div>
            <div className="bg-white p-3.5 rounded-[8px] border border-neutral-300 space-y-1 shadow-sm">
              <span className="text-[11px] font-semibold text-neutral-500 uppercase">Packed</span>
              <p className="text-xl font-bold text-indigo-600">
                {orders.filter((o) => o?.orderStatus === "packed").length}
              </p>
            </div>
            <div className="bg-white p-3.5 rounded-[8px] border border-neutral-300 space-y-1 shadow-sm">
              <span className="text-[11px] font-semibold text-neutral-500 uppercase">Shipped</span>
              <p className="text-xl font-bold text-purple-600">
                {orders.filter((o) => o?.orderStatus === "shipped").length}
              </p>
            </div>
            <div className="bg-white p-3.5 rounded-[8px] border border-neutral-300 space-y-1 shadow-sm">
              <span className="text-[11px] font-semibold text-neutral-500 uppercase">Delivered</span>
              <p className="text-xl font-bold text-emerald-600">
                {orders.filter((o) => o?.orderStatus === "delivered").length}
              </p>
            </div>
            <div className="bg-white p-3.5 rounded-[8px] border border-neutral-300 space-y-1 shadow-sm col-span-2 sm:col-span-1">
              <span className="text-[11px] font-semibold text-neutral-500 uppercase">Total Revenue</span>
              <p className="text-xl font-bold text-neutral-900 font-mono">
                {formatINR(orders.reduce((sum, o) => sum + (Number(o?.totalAmount) || 0), 0))}
              </p>
            </div>
          </div>

          {/* Orders Main Card */}
          <div className="bg-white border border-neutral-300 rounded-[8px] overflow-hidden shadow-sm">
            {/* Header, Search & Filter Bar */}
            <div className="p-4 border-b border-neutral-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg font-bold text-neutral-900">
                  Customer Orders ({filteredOrders.length})
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Select orders to print batch Amazon A4 tax invoices with auto page-breaks.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Search */}
                <div className="relative w-full sm:w-60">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-neutral-400" />
                  <input
                    type="text"
                    placeholder="Search order #, name, SKU, city..."
                    value={orderSearchQuery}
                    onChange={(e) => setOrderSearchQuery(e.target.value)}
                    className="w-full h-9 pl-8 pr-3 text-xs bg-white border border-neutral-300 rounded-[6px] focus:outline-none focus:border-brand-primary"
                  />
                </div>

                {/* Status Filter */}
                <select
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value)}
                  className="h-9 px-3 text-xs bg-white border border-neutral-300 rounded-[6px] font-medium text-neutral-800 focus:outline-none focus:border-brand-primary"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="packed">Packed</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled</option>
                </select>

                {/* Bulk Print Action */}
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={handleBulkPrintInvoices}
                  disabled={selectedOrderIds.size === 0}
                  className={`flex items-center gap-1.5 transition-all ${
                    selectedOrderIds.size > 0
                      ? "bg-neutral-900 text-white hover:bg-neutral-800 shadow"
                      : "bg-neutral-200 text-neutral-500 cursor-not-allowed"
                  }`}
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Selected Invoices ({selectedOrderIds.size})</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleExportOrdersCsv}
                  className="flex items-center gap-1.5 text-xs border-emerald-300 text-emerald-800 hover:bg-emerald-50"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    Export CSV ({selectedOrderIds.size > 0 ? selectedOrderIds.size : filteredOrders.length})
                  </span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSelectAllOrders}
                  className="text-xs"
                >
                  {selectedOrderIds.size === filteredOrders.length && filteredOrders.length > 0
                    ? "Deselect All"
                    : "Select All"}
                </Button>
              </div>
            </div>

            {/* Orders Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-neutral-100 border-b border-neutral-200 text-neutral-700 font-semibold uppercase tracking-wider">
                    <th className="py-3 px-3 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={
                          filteredOrders.length > 0 && selectedOrderIds.size === filteredOrders.length
                        }
                        onChange={handleSelectAllOrders}
                        className="rounded border-neutral-300 text-brand-primary focus:ring-brand-primary w-4 h-4 cursor-pointer"
                      />
                    </th>
                    <th className="py-3 px-4">Order # & Date</th>
                    <th className="py-3 px-4">Customer & Delivery Address</th>
                    <th className="py-3 px-4">Items Ordered & SKU</th>
                    <th className="py-3 px-4">Total Amount</th>
                    <th className="py-3 px-4">Order Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 text-neutral-800">
                  {isLoadingOrders ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-neutral-500">
                        <div className="flex items-center justify-center gap-2">
                          <div className="w-4 h-4 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
                          <span>Loading customer orders...</span>
                        </div>
                      </td>
                    </tr>
                  ) : filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-neutral-500">
                        <ShoppingCart className="w-8 h-8 text-neutral-400 mx-auto mb-2" />
                        <p className="font-semibold text-neutral-700">No customer orders found</p>
                        <p className="text-[11px] text-neutral-500 mt-0.5">
                          Orders placed via the website or WhatsApp will appear here automatically.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((order) => {
                      const isSelected = selectedOrderIds.has(order.id);
                      const formattedDate = order.createdAt
                        ? new Date(order.createdAt).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "N/A";

                      const statusColors: Record<string, string> = {
                        pending: "bg-amber-100 text-amber-800 border-amber-300",
                        confirmed: "bg-blue-100 text-blue-800 border-blue-300",
                        packed: "bg-indigo-100 text-indigo-800 border-indigo-300",
                        shipped: "bg-purple-100 text-purple-800 border-purple-300",
                        delivered: "bg-emerald-100 text-emerald-800 border-emerald-300",
                        cancelled: "bg-red-100 text-red-800 border-red-300",
                      };

                      return (
                        <tr
                          key={order.id}
                          className={`hover:bg-neutral-50 transition-colors ${
                            isSelected ? "bg-amber-50/50" : ""
                          }`}
                        >
                          <td className="py-3 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleSelectOrder(order.id)}
                              className="rounded border-neutral-300 text-brand-primary focus:ring-brand-primary w-4 h-4 cursor-pointer"
                            />
                          </td>

                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-neutral-900 text-xs">
                                #{order.orderNumber || order.id?.slice(0, 8)}
                              </span>
                              <button
                                type="button"
                                title="Copy Order ID"
                                onClick={() => {
                                  navigator.clipboard.writeText(order.orderNumber || "");
                                  toast.info(`Copied #${order.orderNumber || ""} to clipboard!`);
                                }}
                                className="text-neutral-400 hover:text-neutral-700 p-0.5"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <span className="text-[11px] text-neutral-500 block mt-0.5">
                              {formattedDate}
                            </span>
                          </td>

                          <td className="py-3 px-4 max-w-xs">
                            <p className="font-bold text-neutral-900">{order.customerName || "Customer"}</p>
                            <p className="text-[11px] text-neutral-600 flex items-center gap-1 mt-0.5">
                              <Phone className="w-3 h-3 text-neutral-400" />
                              <a
                                href={`tel:${order.customerPhone || ""}`}
                                className="hover:underline text-neutral-800 font-medium"
                              >
                                +91 {order.customerPhone || "N/A"}
                              </a>
                            </p>
                            <p className="text-[11px] text-neutral-500 mt-0.5 line-clamp-2">
                              {typeof order.shippingAddress === "object" && order.shippingAddress !== null
                                ? Object.values(order.shippingAddress).filter((v) => typeof v === "string").join(", ")
                                : order.shippingAddress || "Standard Delivery"}
                              {order.shippingCity ? `, ${order.shippingCity}` : ""}
                              {order.shippingPincode ? ` (${order.shippingPincode})` : ""}
                            </p>
                            {order.trackingNumber && (
                              <span className="text-[10px] bg-neutral-100 text-neutral-700 px-1.5 py-0.5 rounded font-mono inline-flex items-center gap-1 mt-1 border border-neutral-200">
                                <Truck className="w-3 h-3 text-brand-primary" />
                                <span>{order.trackingCourier || "Courier"}: {order.trackingNumber}</span>
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-4">
                            <div className="space-y-1 max-w-sm">
                              {(Array.isArray(order.items) ? order.items : []).map((item, idx) => (
                                <div key={idx} className="text-[11px] text-neutral-800 flex items-start gap-1">
                                  <span className="font-mono font-bold text-neutral-900 bg-neutral-100 px-1 rounded text-[10px]">
                                    {item?.sku || "RA-SKU"}
                                  </span>
                                  <span className="truncate">
                                    {item?.title || "Item"} {item?.colorName ? `(${item.colorName})` : ""} × {item?.quantity || 1}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <span className="font-mono font-bold text-sm text-neutral-900">
                              {formatINR(Number(order.totalAmount) || 0)}
                            </span>
                            <span className="block text-[10px] text-neutral-500 uppercase font-medium">
                              {order.paymentStatus === "paid"
                                ? "Paid"
                                : order.paymentGateway === "cod"
                                ? "Cash on Delivery"
                                : "WhatsApp COD"}
                            </span>
                          </td>

                          <td className="py-3 px-4">
                            <select
                              value={order.orderStatus || "pending"}
                              onChange={(e) =>
                                handleUpdateOrderStatus(order.id, e.target.value as OrderStatus)
                              }
                              className={`h-7 px-2 text-xs font-semibold rounded border capitalize focus:outline-none ${
                                statusColors[order.orderStatus || "pending"] || "bg-neutral-100 text-neutral-800 border-neutral-300"
                              }`}
                            >
                              <option value="pending">Pending</option>
                              <option value="confirmed">Confirmed</option>
                              <option value="packed">Packed</option>
                              <option value="shipped">Shipped</option>
                              <option value="delivered">Delivered</option>
                              <option value="cancelled">Cancelled</option>
                            </select>
                          </td>

                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Courier Tracking Button */}
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTrackingOrder(order);
                                  setTrackingForm({
                                    courier: order.trackingCourier || "Delhivery",
                                    awbNumber: order.trackingNumber || "",
                                  });
                                }}
                                className="px-2 py-1 bg-white hover:bg-neutral-100 text-neutral-700 border border-neutral-300 rounded-[4px] font-semibold text-[11px] flex items-center gap-1 shadow-xs transition-colors"
                                title="Update Courier / AWB Tracking"
                              >
                                <Truck className="w-3.5 h-3.5 text-neutral-500" />
                                <span>Track</span>
                              </button>

                              {/* Print Amazon Bill Button */}
                              <button
                                type="button"
                                onClick={() => handleSinglePrintInvoice(order)}
                                className="px-2.5 py-1 bg-neutral-900 hover:bg-neutral-800 text-white rounded-[4px] font-semibold text-[11px] flex items-center gap-1 shadow-sm transition-colors"
                                title="Generate Amazon Standard Tax Bill PDF"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>Bill</span>
                              </button>

                              {/* WhatsApp Direct Contact */}
                              <a
                                href={`https://wa.me/91${(order.customerPhone || "").replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                                  `Namaste ${order.customerName || "Customer"},\nRegarding your RA Heritage order #${order.orderNumber || ""} for ${formatINR(
                                    Number(order.totalAmount) || 0
                                  )}.\nWe are preparing your authentic handloom parcel for dispatch!`
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-[4px] transition-colors"
                                title="Chat with customer on WhatsApp"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 7: CUSTOMER DIRECTORY & DISPATCH ADDRESSES */}
      {/* ================================================================== */}
      {activeTab === "customers" && (
        <div className="space-y-6">
          {/* Customer Metrics Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-[8px] border border-neutral-300 space-y-1 shadow-sm">
              <span className="text-xs font-semibold text-neutral-500 uppercase">Registered Customers</span>
              <p className="text-2xl font-bold text-neutral-900">{customers.length}</p>
            </div>
            <div className="bg-white p-4 rounded-[8px] border border-neutral-300 space-y-1 shadow-sm">
              <span className="text-xs font-semibold text-neutral-500 uppercase">Ready Delivery Addresses</span>
              <p className="text-2xl font-bold text-emerald-600">
                {customers.filter((c) => c.addressCity).length}
              </p>
            </div>
          </div>

          {/* Customers Main Card */}
          <div className="bg-white border border-neutral-300 rounded-[8px] overflow-hidden shadow-sm">
            <div className="p-4 border-b border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg font-bold text-neutral-900">
                  Customer Directory ({filteredCustomers.length})
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Stored customer accounts and delivery addresses for seamless courier dispatch and reorders.
                </p>
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-neutral-400" />
                <input
                  type="text"
                  placeholder="Search customers by name, phone, city..."
                  value={customerSearchQuery}
                  onChange={(e) => setCustomerSearchQuery(e.target.value)}
                  className="w-full h-9 pl-8 pr-3 text-xs bg-white border border-neutral-300 rounded-[6px] focus:outline-none focus:border-brand-primary"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-neutral-100 border-b border-neutral-200 text-neutral-700 font-semibold uppercase tracking-wider">
                    <th className="py-3 px-4">Customer Name</th>
                    <th className="py-3 px-4">Contact Details</th>
                    <th className="py-3 px-4">Delivery Street Address</th>
                    <th className="py-3 px-4">City / State / PIN</th>
                    <th className="py-3 px-4">Member Since</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 text-neutral-800">
                  {isLoadingCustomers ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-neutral-500">
                        <div className="flex items-center justify-center gap-2">
                          <div className="w-4 h-4 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
                          <span>Loading customer directory...</span>
                        </div>
                      </td>
                    </tr>
                  ) : filteredCustomers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-neutral-500">
                        <Users className="w-8 h-8 text-neutral-400 mx-auto mb-2" />
                        <p className="font-semibold text-neutral-700">No customers found</p>
                        <p className="text-[11px] text-neutral-500 mt-0.5">
                          When users register on the storefront, their accounts will appear here.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredCustomers.map((cust) => {
                      const formattedDate = cust.createdAt
                        ? new Date(cust.createdAt).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })
                        : "N/A";

                      const fullAddressString = `${cust.fullName || "Customer"}\nPhone: ${cust.phone || "N/A"}\n${
                        cust.addressStreet ? `${cust.addressStreet}\n` : ""
                      }${cust.addressCity || ""}, ${cust.addressState || ""} - ${cust.addressPincode || ""}`;

                      return (
                        <tr key={cust.id} className="hover:bg-neutral-50 transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-bold text-neutral-900">{cust.fullName}</p>
                            <span className="inline-block px-1.5 py-0.2 bg-neutral-100 text-neutral-600 rounded text-[10px] uppercase font-semibold">
                              {cust.role}
                            </span>
                          </td>

                          <td className="py-3 px-4">
                            <p className="text-neutral-800 font-medium flex items-center gap-1">
                              <Phone className="w-3 h-3 text-neutral-400" />
                              <a href={`tel:${cust.phone}`} className="hover:underline">
                                +91 {cust.phone}
                              </a>
                            </p>
                            {cust.email && (
                              <p className="text-[11px] text-neutral-500 flex items-center gap-1 mt-0.5">
                                <Mail className="w-3 h-3 text-neutral-400" />
                                <span>{cust.email}</span>
                              </p>
                            )}
                          </td>

                          <td className="py-3 px-4 max-w-xs">
                            <p className="text-neutral-700">
                              {cust.addressStreet || (
                                <span className="text-neutral-400 italic">No street recorded</span>
                              )}
                            </p>
                          </td>

                          <td className="py-3 px-4">
                            {cust.addressCity ? (
                              <p className="font-medium text-neutral-800">
                                {cust.addressCity}, {cust.addressState || "India"} -{" "}
                                <span className="font-mono font-bold">{cust.addressPincode}</span>
                              </p>
                            ) : (
                              <span className="text-neutral-400 italic">—</span>
                            )}
                          </td>

                          <td className="py-3 px-4 text-neutral-500 text-[11px]">
                            {formattedDate}
                          </td>

                          <td className="py-3 px-4 text-right">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                navigator.clipboard.writeText(fullAddressString);
                                toast.success(`Copied ${cust.fullName}'s address to clipboard!`);
                              }}
                              className="inline-flex items-center gap-1 text-[11px] h-7 px-2"
                              title="Copy complete delivery address for courier parcel"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy Address</span>
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODAL: AMAZON-STYLE TAX INVOICE (BATCH & SINGLE PRINT) */}
      {/* ================================================================== */}
      {isInvoiceModalOpen && (
        <AmazonInvoice
          orders={ordersToPrint}
          onClose={() => setIsInvoiceModalOpen(false)}
        />
      )}
      {/* ================================================================== */}
      {/* MODAL: CREATE NEW PRODUCT */}
      {/* ================================================================== */}
      {isCreateModalOpen && (
        <Modal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          title="Add New Handloom Product"
          subtitle="Fill in catalogue details, color swatches, and multi-angle photos"
          size="3xl"
        >
          <form onSubmit={handleCreateProduct} className="space-y-4 sm:space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <Input
                label="Product Title"
                required
                placeholder="e.g. Sambalpuri Cotton Gamcha"
                value={newProductForm.title}
                onChange={(e) => setNewProductForm({ ...newProductForm, title: e.target.value })}
              />

              <Input
                label="Product Unique ID / SKU (Optional)"
                placeholder="e.g. RA-GAM-009 (auto-generated if empty)"
                value={newProductForm.sku || ""}
                onChange={(e) => setNewProductForm({ ...newProductForm, sku: e.target.value.toUpperCase() })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Category</label>
                <select
                  value={newProductForm.category}
                  onChange={(e) =>
                    setNewProductForm({ ...newProductForm, category: e.target.value as ProductCategory })
                  }
                  className="w-full h-10 px-3 bg-white border border-neutral-300 rounded-[6px] text-xs font-medium text-neutral-800 focus:outline-none focus:border-brand-primary"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <Input
                label="Fabric Specification"
                required
                value={newProductForm.fabric}
                onChange={(e) => setNewProductForm({ ...newProductForm, fabric: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
              <Input
                label="MRP (₹)"
                type="number"
                required
                min={1}
                value={newProductForm.mrp}
                onChange={(e) => setNewProductForm({ ...newProductForm, mrp: Number(e.target.value) })}
              />

              <Input
                label="Selling Price (₹)"
                type="number"
                required
                min={1}
                value={newProductForm.sellingPrice}
                onChange={(e) => setNewProductForm({ ...newProductForm, sellingPrice: Number(e.target.value) })}
              />

              <Input
                label="Stock Count"
                type="number"
                required
                min={0}
                value={newProductForm.stockCount}
                onChange={(e) => setNewProductForm({ ...newProductForm, stockCount: Number(e.target.value) })}
              />
            </div>

            {/* ========================================================== */}
            {/* 1. COLOR VARIANTS MANAGEMENT */}
            {/* ========================================================== */}
            <div className="p-3 sm:p-4 rounded-[10px] bg-neutral-50 border border-neutral-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <label className="block text-xs font-bold text-neutral-800">
                    Product Color Variants ({newProductForm.colors.length})
                  </label>
                  <p className="text-[11px] text-neutral-500">
                    Define color swatches. Multiple angle photos can be linked to each color.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleAddColor("create")}
                  className="h-8 text-xs flex items-center justify-center gap-1 self-start sm:self-auto"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Color</span>
                </Button>
              </div>

              <div className="space-y-2.5">
                {newProductForm.colors.map((color, cIdx) => {
                  const photoCount = newProductForm.images.filter(
                    (img) => img.colorName && img.colorName.toLowerCase() === color.name.toLowerCase()
                  ).length;

                  return (
                    <div
                      key={cIdx}
                      className="p-3 bg-white rounded-[8px] border border-neutral-200 space-y-2 sm:space-y-0 sm:flex sm:items-center sm:gap-3 shadow-xs"
                    >
                      {/* Left Group: Color Picker + Name + Hex */}
                      <div className="flex items-center gap-2 flex-1">
                        <div className="relative flex-shrink-0">
                          <input
                            type="color"
                            value={color.hexCode}
                            onChange={(e) => handleColorChange(cIdx, "hexCode", e.target.value, "create")}
                            className="w-8 h-8 p-0 border border-neutral-300 rounded cursor-pointer"
                            title="Click to pick color"
                          />
                        </div>
                        <input
                          type="text"
                          placeholder="Color Name (e.g. Crimson Red)"
                          value={color.name}
                          onChange={(e) => handleColorChange(cIdx, "name", e.target.value, "create")}
                          className="flex-1 min-w-[120px] h-9 px-2.5 text-xs bg-white border border-neutral-300 rounded focus:outline-none focus:border-brand-primary font-medium"
                        />
                        <input
                          type="text"
                          placeholder="#DC2626"
                          value={color.hexCode}
                          onChange={(e) => handleColorChange(cIdx, "hexCode", e.target.value, "create")}
                          className="w-20 h-9 px-2 text-xs font-mono bg-white border border-neutral-300 rounded focus:outline-none focus:border-brand-primary"
                        />
                      </div>

                      {/* Right Group: Angle Badge + Upload Target Button + Delete Button */}
                      <div className="flex items-center justify-between sm:justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-neutral-100">
                        <span className="text-[11px] px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-600 font-medium whitespace-nowrap">
                          {photoCount} {photoCount === 1 ? "angle" : "angles"}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedUploadColor(color.name)}
                          className={`text-xs px-2.5 py-1.5 rounded transition-colors whitespace-nowrap ${
                            selectedUploadColor === color.name
                              ? "bg-brand-primary text-white font-semibold shadow-xs"
                              : "bg-neutral-100 hover:bg-neutral-200 text-neutral-700"
                          }`}
                        >
                          {selectedUploadColor === color.name ? "✓ Target Color" : "Select for Upload"}
                        </button>
                        {newProductForm.colors.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveColor(cIdx, "create")}
                            className="p-1.5 text-neutral-400 hover:text-red-600 rounded transition-colors"
                            title="Remove color variant"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ========================================================== */}
            {/* 2. MULTI-PHOTO UPLOAD & ANGLE SPECIFICATION */}
            {/* ========================================================== */}
            <div className="space-y-3 p-3 sm:p-4 rounded-[10px] bg-neutral-50 border border-neutral-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div>
                  <label className="block text-xs font-bold text-neutral-800">
                    Multi-Angle Product Photos ({newProductForm.images.length})
                  </label>
                  <p className="text-[11px] text-neutral-500">
                    Upload multiple angles (Front, Back, Border Detail, Texture, Model Pose) per color.
                  </p>
                </div>
              </div>

              {/* Upload Controls Bar */}
              <div className="bg-white p-3 rounded-[8px] border border-neutral-200 space-y-2.5 shadow-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-neutral-700 whitespace-nowrap text-xs">Target Color:</span>
                    <select
                      value={selectedUploadColor}
                      onChange={(e) => setSelectedUploadColor(e.target.value)}
                      className="flex-1 h-9 px-2.5 bg-neutral-50 border border-neutral-300 rounded text-xs focus:outline-none focus:border-brand-primary font-medium"
                    >
                      <option value="">General / All Colors</option>
                      {newProductForm.colors.map((c, i) => (
                        <option key={i} value={c.name}>
                          {c.name} ({c.hexCode})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-neutral-700 whitespace-nowrap text-xs">Angle Preset:</span>
                    <select
                      value={selectedAngleLabel}
                      onChange={(e) => setSelectedAngleLabel(e.target.value)}
                      className="flex-1 h-9 px-2.5 bg-neutral-50 border border-neutral-300 rounded text-xs focus:outline-none focus:border-brand-primary font-medium"
                    >
                      <option value="Front View">Front View</option>
                      <option value="Back View">Back View</option>
                      <option value="Side / Border Angle">Side / Border Angle</option>
                      <option value="Texture / Weave Detail">Texture / Weave Detail</option>
                      <option value="Model Pose">Model Pose</option>
                      <option value="Packaging / Folded">Packaging / Folded</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-neutral-100">
                  {/* File Upload Button (Multiple files enabled) */}
                  <label className="flex items-center justify-center gap-2 p-3 border-2 border-dashed border-neutral-300 rounded-[8px] cursor-pointer hover:border-brand-primary bg-neutral-50/50 hover:bg-neutral-50 transition-colors min-h-[44px]">
                    <Upload className="w-4 h-4 text-brand-primary flex-shrink-0" />
                    <span className="text-xs font-semibold text-neutral-700">
                      {isUploadingImage ? "Uploading photos..." : "Upload Photo(s) (Multi-Select)"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={isUploadingImage}
                      onChange={(e) => handleFileUpload(e, "create")}
                      className="hidden"
                    />
                  </label>

                  {/* Direct URL input */}
                  <div className="flex items-center gap-1.5">
                    <input
                      type="url"
                      placeholder="Or paste image URL"
                      value={customImageUrlInput}
                      onChange={(e) => setCustomImageUrlInput(e.target.value)}
                      className="flex-1 h-9 px-2.5 text-xs bg-white border border-neutral-300 rounded focus:outline-none focus:border-brand-primary"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleAddImageUrl("create")}
                      className="whitespace-nowrap h-9 text-xs px-3"
                    >
                      Add URL
                    </Button>
                  </div>
                </div>
              </div>

              {/* Multi-Angle Gallery Thumbnails with Angle & Color Editor */}
              {newProductForm.images.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3 pt-1">
                  {newProductForm.images.map((img, idx) => (
                    <div
                      key={idx}
                      className={`relative flex flex-col rounded-[8px] overflow-hidden border-2 bg-white shadow-xs group transition-shadow hover:shadow-md ${
                        img.isPrimary ? "border-brand-primary ring-1 ring-brand-primary" : "border-neutral-200"
                      }`}
                    >
                      {/* Photo Thumbnail */}
                      <div className="relative aspect-[3/4] w-full bg-neutral-100 overflow-hidden">
                        <Image
                          src={img.imageUrl}
                          alt={img.altText || `Angle ${idx + 1}`}
                          fill
                          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                          className="object-cover"
                        />

                        {/* Primary Badge / Toggle */}
                        <button
                          type="button"
                          onClick={() => handleSetPrimaryImage(idx, "create")}
                          title={img.isPrimary ? "Primary storefront image" : "Click to set as primary"}
                          className={`absolute top-1.5 left-1.5 px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 shadow-xs ${
                            img.isPrimary
                              ? "bg-brand-primary text-white"
                              : "bg-neutral-900/70 text-neutral-200 hover:bg-neutral-900"
                          }`}
                        >
                          <Star className="w-2.5 h-2.5" />
                          <span>{img.isPrimary ? "Main" : "Make Main"}</span>
                        </button>

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(idx, "create")}
                          title="Remove image"
                          className="absolute top-1.5 right-1.5 p-1 rounded-full bg-red-600/90 text-white shadow-xs hover:bg-red-700 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Angle & Color Metadata Controls */}
                      <div className="p-2 bg-neutral-50 border-t border-neutral-200 space-y-1.5">
                        {/* Angle / Alt Text Selector */}
                        <input
                          type="text"
                          placeholder="Angle label (e.g. Front View)"
                          value={img.altText || ""}
                          onChange={(e) => handleUpdateImageAngle(idx, e.target.value, "create")}
                          className="w-full h-7 px-2 text-xs bg-white border border-neutral-300 rounded focus:outline-none focus:border-brand-primary font-medium"
                        />

                        {/* Color Mapping Selector */}
                        <select
                          value={img.colorName || ""}
                          onChange={(e) => handleUpdateImageColor(idx, e.target.value, "create")}
                          className="w-full h-7 px-1.5 text-[11px] bg-white border border-neutral-300 rounded focus:outline-none focus:border-brand-primary font-semibold text-neutral-700"
                        >
                          <option value="">General (All Colors)</option>
                          {newProductForm.colors.map((c, i) => (
                            <option key={i} value={c.name}>
                              Color: {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Sticky Bottom Actions */}
            <div className="sticky bottom-0 bg-white/95 backdrop-blur-xs border-t border-neutral-200 py-3 px-4 sm:px-6 -mx-4 sm:-mx-6 -mb-4 sm:-mb-5 flex items-center justify-end gap-3 z-20 shadow-xs">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsCreateModalOpen(false)}
                className="px-4 h-9"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isSubmitting}
                className="px-5 h-9 font-semibold"
              >
                Save Product
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ================================================================== */}
      {/* MODAL: EDIT PRODUCT (With Multi-Angle Photos & Colors) */}
      {/* ================================================================== */}
      {editingProduct && (
        <Modal
          isOpen={Boolean(editingProduct)}
          onClose={() => setEditingProduct(null)}
          title={`Edit: ${editingProduct.title}`}
          subtitle="Update product details, color swatches, and photo angles"
          size="3xl"
        >
          <form onSubmit={handleUpdateProduct} className="space-y-4 sm:space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <Input
                label="Product Title"
                required
                value={editingProduct.title}
                onChange={(e) => setEditingProduct({ ...editingProduct, title: e.target.value })}
              />

              <Input
                label="Product Unique ID / SKU"
                placeholder="e.g. RA-GAM-001"
                value={editingProduct.sku || ""}
                onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value.toUpperCase() })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Category</label>
                <select
                  value={editingProduct.category}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, category: e.target.value as ProductCategory })
                  }
                  className="w-full h-10 px-3 bg-white border border-neutral-300 rounded-[6px] text-xs font-medium text-neutral-800 focus:outline-none focus:border-brand-primary"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <Input
                label="Fabric Specification"
                required
                value={editingProduct.fabric}
                onChange={(e) => setEditingProduct({ ...editingProduct, fabric: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
              <Input
                label="MRP (₹)"
                type="number"
                required
                min={1}
                value={editingProduct.mrp}
                onChange={(e) => setEditingProduct({ ...editingProduct, mrp: Number(e.target.value) })}
              />

              <Input
                label="Selling Price (₹)"
                type="number"
                required
                min={1}
                value={editingProduct.sellingPrice}
                onChange={(e) => setEditingProduct({ ...editingProduct, sellingPrice: Number(e.target.value) })}
              />

              <Input
                label="Stock Count"
                type="number"
                required
                min={0}
                value={editingProduct.stockCount}
                onChange={(e) => setEditingProduct({ ...editingProduct, stockCount: Number(e.target.value) })}
              />
            </div>

            {/* Colors in Edit Modal */}
            <div className="p-3 sm:p-4 rounded-[10px] bg-neutral-50 border border-neutral-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <label className="block text-xs font-bold text-neutral-800">
                    Color Variants ({editingProduct.colors.length})
                  </label>
                  <p className="text-[11px] text-neutral-500">Manage color swatches for this product</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleAddColor("edit")}
                  className="h-8 text-xs flex items-center justify-center gap-1 self-start sm:self-auto"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Color</span>
                </Button>
              </div>

              <div className="space-y-2.5">
                {editingProduct.colors.map((color, cIdx) => (
                  <div
                    key={cIdx}
                    className="p-3 bg-white rounded-[8px] border border-neutral-200 space-y-2 sm:space-y-0 sm:flex sm:items-center sm:gap-3 shadow-xs"
                  >
                    {/* Left Group: Color Picker + Name + Hex */}
                    <div className="flex items-center gap-2 flex-1">
                      <div className="relative flex-shrink-0">
                        <input
                          type="color"
                          value={color.hexCode}
                          onChange={(e) => handleColorChange(cIdx, "hexCode", e.target.value, "edit")}
                          className="w-8 h-8 p-0 border border-neutral-300 rounded cursor-pointer"
                          title="Click to pick color"
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="Color Name"
                        value={color.name}
                        onChange={(e) => handleColorChange(cIdx, "name", e.target.value, "edit")}
                        className="flex-1 min-w-[120px] h-9 px-2.5 text-xs bg-white border border-neutral-300 rounded focus:outline-none focus:border-brand-primary font-medium"
                      />
                      <input
                        type="text"
                        placeholder="#HEX"
                        value={color.hexCode}
                        onChange={(e) => handleColorChange(cIdx, "hexCode", e.target.value, "edit")}
                        className="w-20 h-9 px-2 text-xs font-mono bg-white border border-neutral-300 rounded focus:outline-none focus:border-brand-primary"
                      />
                    </div>

                    {/* Right Group: Upload Target Button + Delete Button */}
                    <div className="flex items-center justify-between sm:justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-neutral-100">
                      <button
                        type="button"
                        onClick={() => setSelectedUploadColor(color.name)}
                        className={`text-xs px-2.5 py-1.5 rounded transition-colors whitespace-nowrap ${
                          selectedUploadColor === color.name
                            ? "bg-brand-primary text-white font-semibold shadow-xs"
                            : "bg-neutral-100 hover:bg-neutral-200 text-neutral-700"
                        }`}
                      >
                        {selectedUploadColor === color.name ? "✓ Target Color" : "Select for Upload"}
                      </button>
                      {editingProduct.colors.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveColor(cIdx, "edit")}
                          className="p-1.5 text-neutral-400 hover:text-red-600 rounded transition-colors"
                          title="Remove color variant"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Photos & Multi-Angle in Edit Modal */}
            <div className="space-y-3 p-3 sm:p-4 rounded-[10px] bg-neutral-50 border border-neutral-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div>
                  <label className="block text-xs font-bold text-neutral-800">
                    Product Photos ({editingProduct.images.length})
                  </label>
                  <p className="text-[11px] text-neutral-500">Upload or adjust angle photos</p>
                </div>
              </div>

              {/* Upload Controls for Edit */}
              <div className="bg-white p-3 rounded-[8px] border border-neutral-200 space-y-2.5 shadow-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-neutral-700 whitespace-nowrap text-xs">Target Color:</span>
                    <select
                      value={selectedUploadColor}
                      onChange={(e) => setSelectedUploadColor(e.target.value)}
                      className="flex-1 h-9 px-2.5 bg-neutral-50 border border-neutral-300 rounded text-xs focus:outline-none focus:border-brand-primary font-medium"
                    >
                      <option value="">General / All Colors</option>
                      {editingProduct.colors.map((c, i) => (
                        <option key={i} value={c.name}>
                          {c.name} ({c.hexCode})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-neutral-700 whitespace-nowrap text-xs">Angle Preset:</span>
                    <select
                      value={selectedAngleLabel}
                      onChange={(e) => setSelectedAngleLabel(e.target.value)}
                      className="flex-1 h-9 px-2.5 bg-neutral-50 border border-neutral-300 rounded text-xs focus:outline-none focus:border-brand-primary font-medium"
                    >
                      <option value="Front View">Front View</option>
                      <option value="Back View">Back View</option>
                      <option value="Side / Border Angle">Side / Border Angle</option>
                      <option value="Texture / Weave Detail">Texture / Weave Detail</option>
                      <option value="Model Pose">Model Pose</option>
                      <option value="Packaging / Folded">Packaging / Folded</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-neutral-100">
                  <label className="flex items-center justify-center gap-2 p-3 border-2 border-dashed border-neutral-300 rounded-[8px] cursor-pointer hover:border-brand-primary bg-neutral-50/50 hover:bg-neutral-50 transition-colors min-h-[44px]">
                    <Upload className="w-4 h-4 text-brand-primary flex-shrink-0" />
                    <span className="text-xs font-semibold text-neutral-700">
                      {isUploadingImage ? "Uploading..." : "Upload Photo(s) (Multi-Select)"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={isUploadingImage}
                      onChange={(e) => handleFileUpload(e, "edit")}
                      className="hidden"
                    />
                  </label>

                  <div className="flex items-center gap-1.5">
                    <input
                      type="url"
                      placeholder="Paste image URL"
                      value={customImageUrlInput}
                      onChange={(e) => setCustomImageUrlInput(e.target.value)}
                      className="flex-1 h-9 px-2.5 text-xs bg-white border border-neutral-300 rounded focus:outline-none focus:border-brand-primary"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleAddImageUrl("edit")}
                      className="whitespace-nowrap h-9 text-xs px-3"
                    >
                      Add URL
                    </Button>
                  </div>
                </div>
              </div>

              {/* Edit Gallery Cards */}
              {editingProduct.images.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3 pt-1">
                  {editingProduct.images.map((img, idx) => (
                    <div
                      key={idx}
                      className={`relative flex flex-col rounded-[8px] overflow-hidden border-2 bg-white shadow-xs group transition-shadow hover:shadow-md ${
                        img.isPrimary ? "border-brand-primary ring-1 ring-brand-primary" : "border-neutral-200"
                      }`}
                    >
                      <div className="relative aspect-[3/4] w-full bg-neutral-100 overflow-hidden">
                        <Image
                          src={img.imageUrl}
                          alt={img.altText || `Angle ${idx + 1}`}
                          fill
                          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                          className="object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleSetPrimaryImage(idx, "edit")}
                          className={`absolute top-1.5 left-1.5 px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 shadow-xs ${
                            img.isPrimary
                              ? "bg-brand-primary text-white"
                              : "bg-neutral-900/70 text-neutral-200 hover:bg-neutral-900"
                          }`}
                        >
                          <Star className="w-2.5 h-2.5" />
                          <span>{img.isPrimary ? "Main" : "Make Main"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(idx, "edit")}
                          className="absolute top-1.5 right-1.5 p-1 rounded-full bg-red-600/90 text-white shadow-xs hover:bg-red-700 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="p-2 bg-neutral-50 border-t border-neutral-200 space-y-1.5">
                        <input
                          type="text"
                          placeholder="Angle Label"
                          value={img.altText || ""}
                          onChange={(e) => handleUpdateImageAngle(idx, e.target.value, "edit")}
                          className="w-full h-7 px-2 text-xs bg-white border border-neutral-300 rounded focus:outline-none focus:border-brand-primary font-medium"
                        />
                        <select
                          value={img.colorName || ""}
                          onChange={(e) => handleUpdateImageColor(idx, e.target.value, "edit")}
                          className="w-full h-7 px-1.5 text-[11px] bg-white border border-neutral-300 rounded focus:outline-none focus:border-brand-primary font-semibold text-neutral-700"
                        >
                          <option value="">General (All Colors)</option>
                          {editingProduct.colors.map((c, i) => (
                            <option key={i} value={c.name}>
                              Color: {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Sticky Bottom Actions */}
            <div className="sticky bottom-0 bg-white/95 backdrop-blur-xs border-t border-neutral-200 py-3 px-4 sm:px-6 -mx-4 sm:-mx-6 -mb-4 sm:-mb-5 flex items-center justify-end gap-3 z-20 shadow-xs">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingProduct(null)}
                className="px-4 h-9"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isSubmitting}
                className="px-5 h-9 font-semibold"
              >
                Save Changes
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ================================================================== */}
      {/* MODAL: DELETE CONFIRMATION */}
      {/* ================================================================== */}
      {deletingProductId && (
        <Modal
          isOpen={Boolean(deletingProductId)}
          onClose={() => setDeletingProductId(null)}
          title="Confirm Product Deletion"
        >
          <div className="space-y-4">
            <p className="text-xs sm:text-sm text-neutral-700">
              Are you sure you want to permanently delete this product from your catalogue? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setDeletingProductId(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                className="bg-semantic-error hover:bg-red-700"
                onClick={() => handleDeleteProduct(deletingProductId)}
              >
                Delete Product
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ================================================================== */}
      {/* MODAL: CREATE COUPON (Phase 2) */}
      {/* ================================================================== */}
      <Modal
        isOpen={isCouponModalOpen}
        onClose={() => setIsCouponModalOpen(false)}
        title="Create New Promotional Coupon"
      >
        <form onSubmit={handleCreateCoupon} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Coupon Code *</label>
            <input
              type="text"
              required
              placeholder="e.g. SUMMER25"
              value={couponForm.code}
              onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
              className="w-full uppercase font-mono tracking-wider px-3 py-2 border border-neutral-300 rounded-[6px] focus:outline-none focus:border-brand-primary"
            />
          </div>

          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Title *</label>
            <input
              type="text"
              required
              placeholder="e.g. Summer Handloom Weaves Special"
              value={couponForm.title}
              onChange={(e) => setCouponForm({ ...couponForm, title: e.target.value })}
              className="w-full px-3 py-2 border border-neutral-300 rounded-[6px] focus:outline-none focus:border-brand-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">Discount Type *</label>
              <select
                value={couponForm.discountType}
                onChange={(e) =>
                  setCouponForm({
                    ...couponForm,
                    discountType: e.target.value as "percentage" | "flat",
                  })
                }
                className="w-full px-3 py-2 border border-neutral-300 rounded-[6px] focus:outline-none focus:border-brand-primary bg-white"
              >
                <option value="percentage">Percentage (% OFF)</option>
                <option value="flat">Flat Amount (₹ OFF)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-neutral-700 mb-1">Discount Value *</label>
              <input
                type="number"
                required
                min={1}
                value={couponForm.discountValue}
                onChange={(e) => setCouponForm({ ...couponForm, discountValue: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-neutral-300 rounded-[6px] focus:outline-none focus:border-brand-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">Min Order Amount (₹)</label>
              <input
                type="number"
                min={0}
                value={couponForm.minOrderAmount}
                onChange={(e) => setCouponForm({ ...couponForm, minOrderAmount: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-neutral-300 rounded-[6px] focus:outline-none focus:border-brand-primary"
              />
            </div>

            {couponForm.discountType === "percentage" && (
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Max Cap (₹)</label>
                <input
                  type="number"
                  min={1}
                  value={couponForm.maxDiscountAmount}
                  onChange={(e) => setCouponForm({ ...couponForm, maxDiscountAmount: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-neutral-300 rounded-[6px] focus:outline-none focus:border-brand-primary"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Description (Optional)</label>
            <input
              type="text"
              placeholder="e.g. Applicable on all Banarasi and Jamdani dupattas"
              value={couponForm.description}
              onChange={(e) => setCouponForm({ ...couponForm, description: e.target.value })}
              className="w-full px-3 py-2 border border-neutral-300 rounded-[6px] focus:outline-none focus:border-brand-primary"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-neutral-200">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsCouponModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" className="bg-brand-primary text-white">
              Save Coupon
            </Button>
          </div>
        </form>
      </Modal>

      {/* ================================================================== */}
      {/* MODAL: COURIER TRACKING (Phase 2) */}
      {/* ================================================================== */}
      {editingTrackingOrder && (
        <Modal
          isOpen={!!editingTrackingOrder}
          onClose={() => setEditingTrackingOrder(null)}
          title={`Update Courier Tracking - #${editingTrackingOrder.orderNumber}`}
        >
          <form onSubmit={handleSaveTracking} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">Courier Partner *</label>
              <select
                value={trackingForm.courier}
                onChange={(e) => setTrackingForm({ ...trackingForm, courier: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-300 rounded-[6px] focus:outline-none focus:border-brand-primary bg-white"
              >
                <option value="Delhivery">Delhivery</option>
                <option value="Blue Dart">Blue Dart</option>
                <option value="DTDC">DTDC</option>
                <option value="India Post (Speed Post)">India Post (Speed Post)</option>
                <option value="Shiprocket Express">Shiprocket Express</option>
                <option value="Shadowfax">Shadowfax</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-neutral-700 mb-1">
                AWB / Consignment Tracking Number *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. DEL789123456IN"
                value={trackingForm.awbNumber}
                onChange={(e) => setTrackingForm({ ...trackingForm, awbNumber: e.target.value })}
                className="w-full font-mono px-3 py-2 border border-neutral-300 rounded-[6px] focus:outline-none focus:border-brand-primary"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-neutral-200">
              <Button type="button" variant="outline" size="sm" onClick={() => setEditingTrackingOrder(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" className="bg-brand-primary text-white">
                Save Tracking Info
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<div className="h-64 bg-white rounded animate-pulse" />}>
      <AdminDashboardContent />
    </Suspense>
  );
}
