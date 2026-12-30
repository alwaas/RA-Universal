import { SettingsService } from "@/lib/services/settings.service";

export interface ShippingServiceabilityResult {
  serviceable: boolean;
  pincode: string;
  zoneName: string;
  regionType: "origin_cluster" | "metro" | "regional" | "pan_india" | "remote";
  estimatedDaysMin: number;
  estimatedDaysMax: number;
  estimatedDeliveryLabel: string;
  recommendedCourier: string;
  codAvailable: boolean;
  codMaxLimit: number;
  shippingFee: number;
  freeShippingThreshold: number;
  isFreeShipping: boolean;
  b2bCargoNote: string;
}

const METRO_PREFIXES = new Set(["11", "40", "50", "56", "60", "70", "38", "41"]);
const REMOTE_3_PREFIXES = new Set(["744", "194", "737", "682"]);

function addBusinessDaysLabel(minDays: number, maxDays: number): string {
  const options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  const minDate = new Date(Date.now() + minDays * 86400 * 1000).toLocaleDateString("en-IN", options);
  const maxDate = new Date(Date.now() + maxDays * 86400 * 1000).toLocaleDateString("en-IN", options);
  return `${minDate} – ${maxDate} (${minDays}–${maxDays} days)`;
}

export class ShippingService {
  static async checkServiceability(
    rawPincode: string,
    cartTotal: number = 0
  ): Promise<ShippingServiceabilityResult> {
    const pincode = (rawPincode || "").trim();
    if (!/^[1-9]\d{5}$/.test(pincode)) {
      throw new Error("Please enter a valid 6-digit Indian PIN code (cannot start with 0).");
    }

    const settings = await SettingsService.getSettings();
    const freeShippingThreshold = settings.freeShippingThreshold ?? 499;
    const baseFee = settings.shippingFee ?? 49;
    const isFreeShipping = cartTotal >= freeShippingThreshold;

    const prefix2 = pincode.slice(0, 2);
    const prefix3 = pincode.slice(0, 3);
    const firstDigit = pincode[0];

    let zoneName = "Pan-India Express Zone";
    let regionType: ShippingServiceabilityResult["regionType"] = "pan_india";
    let estimatedDaysMin = 4;
    let estimatedDaysMax = 6;
    let recommendedCourier = "Delhivery / Shiprocket Express";
    let codMaxLimit = 15000;

    if (prefix3 === "221") {
      zoneName = "Varanasi Loom Cluster (Origin Hub)";
      regionType = "origin_cluster";
      estimatedDaysMin = 1;
      estimatedDaysMax = 2;
      recommendedCourier = "Direct Loom Express / Delhivery";
      codMaxLimit = 25000;
    } else if (firstDigit === "2") {
      zoneName = "North Central Regional (UP / Uttarakhand)";
      regionType = "regional";
      estimatedDaysMin = 2;
      estimatedDaysMax = 3;
      recommendedCourier = "Delhivery Surface / DTDC";
      codMaxLimit = 20000;
    } else if (METRO_PREFIXES.has(prefix2)) {
      zoneName = "Tier-1 Metro Air Corridor";
      regionType = "metro";
      estimatedDaysMin = 3;
      estimatedDaysMax = 4;
      recommendedCourier = "Blue Dart Air / Delhivery Express";
      codMaxLimit = 20000;
    } else if (prefix2 === "79" || REMOTE_3_PREFIXES.has(prefix3)) {
      zoneName = "North-East, Hill & Island Sector";
      regionType = "remote";
      estimatedDaysMin = 6;
      estimatedDaysMax = 8;
      recommendedCourier = "India Post Speed Post / Blue Dart Air";
      codMaxLimit = 5000;
    }

    return {
      serviceable: true,
      pincode,
      zoneName,
      regionType,
      estimatedDaysMin,
      estimatedDaysMax,
      estimatedDeliveryLabel: addBusinessDaysLabel(estimatedDaysMin, estimatedDaysMax),
      recommendedCourier,
      codAvailable: true,
      codMaxLimit,
      shippingFee: isFreeShipping ? 0 : baseFee,
      freeShippingThreshold,
      isFreeShipping,
      b2bCargoNote: "25+ pcs wholesale lots ship via insured B2B surface/air cargo.",
    };
  }
}
