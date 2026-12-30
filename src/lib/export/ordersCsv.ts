import type { Order } from "@/types";

/**
 * Escapes CSV cell values per RFC 4180 and neutralizes formula injection
 * characters (=, +, -, @) when opened in Excel / Google Sheets.
 */
export function escapeCsvCell(raw: string | number | null | undefined): string {
  const str = raw === null || raw === undefined ? "" : String(raw);
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Generates an RFC-4180 CSV spreadsheet string of customer & B2B orders
 * suitable for GST reconciliation and courier dispatch manifests.
 */
export function generateOrdersCsv(orders: Order[]): string {
  const headers = [
    "Order Number",
    "Order Date",
    "Customer Name",
    "Phone",
    "Email",
    "City",
    "State",
    "Pincode",
    "Business Name",
    "Buyer GSTIN",
    "Payment Gateway",
    "Payment Status",
    "Order Status",
    "Courier",
    "AWB Number",
    "Coupon Code",
    "Discount (INR)",
    "Shipping Fee (INR)",
    "Total Amount (INR)",
    "Items Summary",
  ];

  const rows = orders.map((order) => {
    const itemsSummary = (order.items || [])
      .map(
        (item) =>
          `${item.sku ? `[${item.sku}] ` : ""}${item.title}${
            item.colorName ? ` (${item.colorName})` : ""
          } x ${item.quantity}`
      )
      .join(" | ");

    const addressCity = order.shippingCity || "";
    const addressState = order.shippingState || "";
    const addressPin = order.shippingPincode || "";

    return [
      escapeCsvCell(order.orderNumber),
      escapeCsvCell(new Date(order.createdAt).toISOString()),
      escapeCsvCell(order.customerName),
      escapeCsvCell(order.customerPhone),
      escapeCsvCell(order.customerEmail || ""),
      escapeCsvCell(addressCity),
      escapeCsvCell(addressState),
      escapeCsvCell(addressPin),
      escapeCsvCell(order.buyerBusinessName || ""),
      escapeCsvCell(order.buyerGstin || ""),
      escapeCsvCell(order.paymentGateway || ""),
      escapeCsvCell(order.paymentStatus),
      escapeCsvCell(order.orderStatus),
      escapeCsvCell(order.trackingCourier || ""),
      escapeCsvCell(order.trackingNumber || ""),
      escapeCsvCell(order.couponCode || ""),
      escapeCsvCell(order.couponDiscount ?? 0),
      escapeCsvCell(order.shippingFee ?? 0),
      escapeCsvCell(order.totalAmount),
      escapeCsvCell(itemsSummary),
    ].join(",");
  });

  return [headers.join(","), ...rows].join("\r\n");
}
