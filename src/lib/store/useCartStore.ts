"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { getWholesaleUnitPrice } from "@/lib/pricing/wholesale";
import type { CartItem, Product } from "@/types";

interface BulkVariantInput {
  colorName?: string;
  quantity: number;
}

interface CartStore {
  items: CartItem[];
  isOpen: boolean;
  addItem: (product: Product, selectedColorName?: string, quantity?: number) => void;
  addBulkItems: (product: Product, variants: BulkVariantInput[]) => void;
  removeItem: (itemId: string) => void;
  updateQuantity: (itemId: string, delta: number) => void;
  setItemQuantity: (itemId: string, quantity: number) => void;
  clearCart: () => void;
  openCart: () => void;
  closeCart: () => void;

  // Computed Values
  getTotalCount: () => number;
  getTotalMrp: () => number;
  getTotalSellingPrice: () => number;
  getTotalSavings: () => number;
}

/**
 * Re-evaluates B2B wholesale slab pricing across combined quantities of each productId
 * (allows assorted color mix-and-match to unlock 25 / 50 / 100 pcs wholesale margins).
 */
function applyWholesalePricing(items: CartItem[]): CartItem[] {
  const productTotals = new Map<string, number>();
  for (const item of items) {
    productTotals.set(item.productId, (productTotals.get(item.productId) || 0) + item.quantity);
  }

  return items.map((item) => {
    const basePrice = item.baseSellingPrice ?? item.sellingPrice;
    const totalProductQty = productTotals.get(item.productId) || item.quantity;
    const tier = getWholesaleUnitPrice(basePrice, totalProductQty, item.wholesaleTiers);

    return {
      ...item,
      baseSellingPrice: basePrice,
      sellingPrice: tier.unitPrice,
      wholesaleDiscountPercent: tier.discountPercent,
      wholesaleTierLabel: tier.tierLabel,
    };
  });
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,

      addItem: (product, selectedColorName, quantity = 1) => {
        const qtyToAdd = Math.max(1, Math.floor(quantity));
        set((state) => {
          const primaryImage =
            product.images.find((img) => img.isPrimary)?.imageUrl ||
            product.images[0]?.imageUrl ||
            "";

          const normalizedColor = selectedColorName || "";
          const existingIndex = state.items.findIndex(
            (item) =>
              item.productId === product.id && (item.colorName || "") === normalizedColor
          );

          let nextItems: CartItem[];
          if (existingIndex > -1) {
            nextItems = [...state.items];
            const currentItem = nextItems[existingIndex];
            if (currentItem) {
              nextItems[existingIndex] = {
                ...currentItem,
                baseSellingPrice: currentItem.baseSellingPrice ?? product.sellingPrice,
                quantity: currentItem.quantity + qtyToAdd,
              };
            }
          } else {
            const newItem: CartItem = {
              id: `${product.id}-${selectedColorName || "default"}-${Date.now()}`,
              productId: product.id,
              sku:
                product.sku ||
                `RA-${product.category === "gamchas" ? "GAM" : "DUP"}-${product.id.slice(0, 5).toUpperCase()}`,
              title: product.title,
              slug: product.slug,
              imageUrl: primaryImage,
              colorName: selectedColorName,
              mrp: product.mrp,
              baseSellingPrice: product.sellingPrice,
              sellingPrice: product.sellingPrice,
              wholesaleTiers: product.wholesaleTiers,
              quantity: qtyToAdd,
            };
            nextItems = [...state.items, newItem];
          }

          return { items: applyWholesalePricing(nextItems), isOpen: true };
        });
      },

      addBulkItems: (product, variants) => {
        const validVariants = variants.filter((v) => v.quantity > 0);
        if (validVariants.length === 0) return;

        set((state) => {
          const primaryImage =
            product.images.find((img) => img.isPrimary)?.imageUrl ||
            product.images[0]?.imageUrl ||
            "";

          const nextItems = [...state.items];
          for (const variant of validVariants) {
            const color = variant.colorName || "";
            const colorImg =
              product.colors.find((c) => c.name === variant.colorName)?.imageUrl || primaryImage;
            const existingIdx = nextItems.findIndex(
              (i) => i.productId === product.id && (i.colorName || "") === color
            );

            if (existingIdx > -1) {
              nextItems[existingIdx] = {
                ...nextItems[existingIdx],
                baseSellingPrice: nextItems[existingIdx].baseSellingPrice ?? product.sellingPrice,
                quantity: nextItems[existingIdx].quantity + Math.floor(variant.quantity),
              };
            } else {
              nextItems.push({
                id: `${product.id}-${color || "std"}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                productId: product.id,
                sku: product.sku || `RA-${product.id.slice(0, 5).toUpperCase()}`,
                title: product.title,
                slug: product.slug,
                imageUrl: colorImg,
                colorName: variant.colorName,
                mrp: product.mrp,
                baseSellingPrice: product.sellingPrice,
                sellingPrice: product.sellingPrice,
                wholesaleTiers: product.wholesaleTiers,
                quantity: Math.floor(variant.quantity),
              });
            }
          }

          return { items: applyWholesalePricing(nextItems), isOpen: true };
        });
      },

      removeItem: (itemId) => {
        set((state) => ({
          items: applyWholesalePricing(state.items.filter((item) => item.id !== itemId)),
        }));
      },

      updateQuantity: (itemId, delta) => {
        set((state) => ({
          items: applyWholesalePricing(
            state.items
              .map((item) => {
                if (item.id === itemId) {
                  const newQty = item.quantity + delta;
                  return newQty > 0 ? { ...item, quantity: newQty } : null;
                }
                return item;
              })
              .filter((item): item is CartItem => item !== null)
          ),
        }));
      },

      setItemQuantity: (itemId, quantity) => {
        const cleanQty = Math.floor(quantity);
        set((state) => ({
          items: applyWholesalePricing(
            state.items
              .map((item) => {
                if (item.id === itemId) {
                  return cleanQty > 0 ? { ...item, quantity: cleanQty } : null;
                }
                return item;
              })
              .filter((item): item is CartItem => item !== null)
          ),
        }));
      },

      clearCart: () => set({ items: [] }),
      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),

      getTotalCount: () => {
        return get().items.reduce((sum, item) => sum + item.quantity, 0);
      },

      getTotalMrp: () => {
        return get().items.reduce((sum, item) => sum + item.mrp * item.quantity, 0);
      },

      getTotalSellingPrice: () => {
        return get().items.reduce((sum, item) => sum + item.sellingPrice * item.quantity, 0);
      },

      getTotalSavings: () => {
        const mrp = get().getTotalMrp();
        const selling = get().getTotalSellingPrice();
        return mrp > selling ? mrp - selling : 0;
      },
    }),
    {
      name: "__ra_store_cart_v1",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ items: state.items }),
    }
  )
);
