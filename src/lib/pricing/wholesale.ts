import type { ProductCategory, WholesaleTier } from "@/types";

export const SUPPLIER_DEFAULT_STATE = "Uttar Pradesh";

export const STANDARD_WHOLESALE_TIERS = [
  { minQty: 100, discountPercent: 30, label: "Tier 3: Enterprise Bulk (100+ pcs)" },
  { minQty: 50, discountPercent: 22, label: "Tier 2: Trade Standard (50–99 pcs)" },
  { minQty: 25, discountPercent: 15, label: "Tier 1: Starter Batch (25–49 pcs)" },
] as const;

export interface WholesalePriceResult {
  unitPrice: number;
  baseUnitPrice: number;
  discountPercent: number;
  isWholesale: boolean;
  tierLabel: string | null;
}

/**
 * Calculates the applicable retail or B2B wholesale unit price for a given quantity.
 * Uses product-specific custom tiers if defined, otherwise falls back to standard 25/50/100 brackets.
 */
export function getWholesaleUnitPrice(
  baseSellingPrice: number,
  quantity: number,
  customTiers?: WholesaleTier[] | null
): WholesalePriceResult {
  const base = Math.max(0, Number(baseSellingPrice) || 0);
  const qty = Math.max(1, Math.floor(Number(quantity) || 1));

  if (customTiers && customTiers.length > 0) {
    const sorted = [...customTiers].sort((a, b) => b.minQty - a.minQty);
    const matched = sorted.find((t) => qty >= t.minQty);
    if (matched) {
      const unitPrice = Math.max(1, Math.round(matched.unitPrice));
      const computedPct =
        matched.discountPercent ??
        (base > 0 ? Math.max(0, Math.round(((base - unitPrice) / base) * 100)) : 0);
      return {
        unitPrice,
        baseUnitPrice: base,
        discountPercent: computedPct,
        isWholesale: true,
        tierLabel: `Wholesale (${matched.minQty}+ pcs)`,
      };
    }
  }

  for (const tier of STANDARD_WHOLESALE_TIERS) {
    if (qty >= tier.minQty) {
      const unitPrice = Math.max(1, Math.round(base * (1 - tier.discountPercent / 100)));
      return {
        unitPrice,
        baseUnitPrice: base,
        discountPercent: tier.discountPercent,
        isWholesale: true,
        tierLabel: tier.label,
      };
    }
  }

  return {
    unitPrice: base,
    baseUnitPrice: base,
    discountPercent: 0,
    isWholesale: false,
    tierLabel: null,
  };
}

/**
 * Resolves Indian GST HSN code for handloom textile items.
 * 5208: Woven fabrics of cotton (Gamchas, Lungis, Cotton Yardage)
 * 6214: Shawls, scarves, mufflers, mantillas, veils, dupattas, stoles
 */
export function getProductHSN(sku?: string | null, category?: ProductCategory | string | null): string {
  const normalizedSku = (sku || "").toUpperCase();
  const normalizedCat = (category || "").toLowerCase();

  if (
    normalizedSku.startsWith("RA-GAM") ||
    normalizedSku.startsWith("RA-LUN") ||
    normalizedSku.startsWith("RA-FAB") ||
    normalizedCat.includes("gamcha") ||
    normalizedCat.includes("lungi") ||
    normalizedCat.includes("fabric")
  ) {
    return "5208";
  }

  return "6214";
}

export interface GstBreakdownResult {
  taxableValue: number;
  gstAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  isInterState: boolean;
  stateCode: string;
}

const STATE_GST_CODES: Record<string, string> = {
  jammu: "01",
  himachal: "02",
  punjab: "03",
  chandigarh: "04",
  uttarakhand: "05",
  haryana: "06",
  delhi: "07",
  rajasthan: "08",
  "uttar pradesh": "09",
  bihar: "10",
  sikkim: "11",
  arunachal: "12",
  nagaland: "13",
  manipur: "14",
  mizoram: "15",
  tripura: "16",
  meghalaya: "17",
  assam: "18",
  "west bengal": "19",
  bengal: "19",
  jharkhand: "20",
  odisha: "21",
  chhattisgarh: "22",
  "madhya pradesh": "23",
  gujarat: "24",
  maharashtra: "27",
  karnataka: "29",
  goa: "30",
  kerala: "32",
  "tamil nadu": "33",
  telangana: "36",
  andhra: "37",
};

export function resolveIndianStateCode(state?: string | null): string {
  if (!state) return "09";
  const lower = state.toLowerCase().trim();
  for (const [key, code] of Object.entries(STATE_GST_CODES)) {
    if (lower.includes(key)) return code;
  }
  return "09";
}

/**
 * Computes CGST+SGST (intra-state) vs IGST (inter-state) for Indian GST invoicing.
 */
export function calculateGstBreakdown(
  amount: number,
  gstPercent: number = 5,
  buyerState?: string | null,
  supplierState: string = SUPPLIER_DEFAULT_STATE,
  isTaxInclusive: boolean = false
): GstBreakdownResult {
  const safeAmount = Math.max(0, Number(amount) || 0);
  const rate = Math.max(0, Number(gstPercent) || 0);
  const cleanBuyer = (buyerState || "").trim().toLowerCase();
  const cleanSupplier = supplierState.trim().toLowerCase();

  const isInterState =
    Boolean(cleanBuyer) &&
    cleanBuyer !== "india" &&
    cleanBuyer !== cleanSupplier &&
    !cleanBuyer.includes(cleanSupplier);

  let taxableValue = safeAmount;
  let gstAmount = 0;

  if (isTaxInclusive) {
    taxableValue = Math.round((safeAmount / (1 + rate / 100)) * 100) / 100;
    gstAmount = Math.round((safeAmount - taxableValue) * 100) / 100;
  } else {
    taxableValue = Math.round(safeAmount * 100) / 100;
    gstAmount = Math.round(taxableValue * (rate / 100) * 100) / 100;
  }

  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;

  if (isInterState) {
    igstAmount = gstAmount;
  } else {
    cgstAmount = Math.round((gstAmount / 2) * 100) / 100;
    sgstAmount = Math.round((gstAmount - cgstAmount) * 100) / 100;
  }

  return {
    taxableValue,
    gstAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    isInterState,
    stateCode: resolveIndianStateCode(buyerState),
  };
}
