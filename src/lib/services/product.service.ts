import { eq, and, desc, asc, sql } from "drizzle-orm";
import { db, isDatabaseAlive } from "@/db";
import {
  products,
  productImages,
  productColors,
  productTags,
  productTagMappings,
} from "@/db/schema";
import type { ProductCreateInput, ProductUpdateInput } from "@/lib/validation/product.schema";
import type { Product, ProductCategory } from "@/types";
import seedProductsData from "@/data/seedProducts.json";
import { PersistentStore } from "@/lib/storage/persistentStore";
import { normalizeCategory } from "@/lib/constants/categories";
import { StockAlertService } from "@/lib/services/stockAlert.service";

const STORAGE_KEY = "products.json";

function getStoredProducts(): Product[] {
  const fromDisk = PersistentStore.readJson<Product[]>(STORAGE_KEY);
  if (fromDisk && Array.isArray(fromDisk) && fromDisk.length > 0) {
    return fromDisk;
  }
  const initial: Product[] = JSON.parse(JSON.stringify(seedProductsData));
  PersistentStore.writeJson(STORAGE_KEY, initial);
  return initial;
}

function saveStoredProducts(prods: Product[]): void {
  PersistentStore.writeJson(STORAGE_KEY, prods);
}

export interface ProductQueryFilters {
  category?: ProductCategory | string;
  status?: "active" | "inactive";
  color?: string;
  fabric?: string;
  search?: string;
  inStock?: boolean;
  minPrice?: number;
  maxPrice?: number;
  sort?: "price_asc" | "price_desc" | "discount_desc" | "newest";
  page?: number;
  limit?: number;
}

// In-memory product state for consistent demo CRUD operations when PostgreSQL is offline
const inMemoryProducts: Product[] = JSON.parse(JSON.stringify(seedProductsData));

/**
 * Checks whether fallback to in-memory demo catalogue is permitted.
 * By default, fallback is allowed so local environments, previews, and testing can
 * smoothly view the authentic handloom catalogue even when a local PostgreSQL server is not running.
 * Fallback is only blocked when ENABLE_DEMO_FALLBACK="false" is explicitly set in production.
 */
export function isDemoFallbackAllowed(): boolean {
  if (process.env.ENABLE_DEMO_FALLBACK === "false") {
    return false;
  }
  return true;
}

export class ProductService {
  /**
   * Generates a URL-friendly slug from title.
   */
  static slugify(title: string): string {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "");
  }

  /**
   * Retrieves products with relations, filtering, and sorting.
   */
  static async getProducts(filters: ProductQueryFilters = {}): Promise<{ products: Product[]; total: number }> {
    const page = filters.page || 1;
    const limit = filters.limit || 12;
    const offset = (page - 1) * limit;

    const alive = await isDatabaseAlive();
    if (alive && db) {
      try {
        const conditions = [];

        if (filters.status) {
          conditions.push(eq(products.status, filters.status));
        } else {
          conditions.push(eq(products.status, "active"));
        }

        if (filters.category) {
          conditions.push(eq(products.category, filters.category as any));
        }

        if (filters.minPrice !== undefined) {
          conditions.push(sql`${products.sellingPrice} >= ${filters.minPrice}`);
        }

        if (filters.maxPrice !== undefined) {
          conditions.push(sql`${products.sellingPrice} <= ${filters.maxPrice}`);
        }

        const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

        let orderByClause = desc(products.createdAt);
        if (filters.sort === "price_asc") orderByClause = asc(products.sellingPrice);
        if (filters.sort === "price_desc") orderByClause = desc(products.sellingPrice);
        if (filters.sort === "discount_desc") {
          orderByClause = desc(sql`(${products.mrp} - ${products.sellingPrice}) / ${products.mrp}`);
        }

        const rawProducts = await db.query.products.findMany({
          where: whereClause,
          orderBy: [orderByClause],
          limit,
          offset,
          with: {
            images: {
              orderBy: [asc(productImages.displayOrder)],
            },
            colors: true,
            tagMappings: {
              with: {
                tag: true,
              },
            },
          },
        });

        if (rawProducts && rawProducts.length > 0) {
          const formatted: Product[] = rawProducts.map((p) => {
            const mrpNum = Number(p.mrp);
            const sellingNum = Number(p.sellingPrice);
            const discountPercentage =
              mrpNum > sellingNum ? Math.round(((mrpNum - sellingNum) / mrpNum) * 100) : 0;

            const primaryTag = p.tagMappings[0]?.tag;

            return {
              id: p.id,
              sku: p.sku || `RA-${p.category === "gamchas" ? "GAM" : "DUP"}-${p.id.slice(0, 5).toUpperCase()}`,
              title: p.title,
              slug: p.slug,
              description: p.description,
              category: p.category as Product["category"],
              fabric: p.fabric,
              mrp: mrpNum,
              sellingPrice: sellingNum,
              discountPercentage,
              status: p.status as Product["status"],
              stockCount: p.stockCount,
              images: p.images.map((img) => ({
                id: img.id,
                imageUrl: img.imageUrl,
                altText: img.altText || undefined,
                colorName: img.colorName || undefined,
                isPrimary: img.isPrimary,
                displayOrder: img.displayOrder,
              })),
              colors: p.colors.map((c) => ({
                id: c.id,
                name: c.name,
                hexCode: c.hexCode,
                imageUrl: c.imageUrl || undefined,
                inStock: c.inStock,
              })),
              badge: primaryTag
                ? {
                    id: primaryTag.id,
                    name: primaryTag.name,
                    slug: primaryTag.slug,
                    badgeColor: primaryTag.badgeColor as any,
                  }
                : null,
              createdAt: p.createdAt.toISOString(),
              updatedAt: p.updatedAt.toISOString(),
            };
          });

          return { products: formatted, total: formatted.length };
        }
      } catch (err: any) {
        console.warn("[ProductService] DB query failed, falling back to persistent storage:", err?.message || err);
      }
    }

    // High-speed instant persistent catalogue response (0ms)
    let items = [...getStoredProducts()];
    if (filters.status) {
      items = items.filter((p) => p.status === filters.status);
    }
    if (filters.category && filters.category !== "all") {
      const normalizedTarget = normalizeCategory(String(filters.category));
      items = items.filter((p) => normalizeCategory(p.category) === normalizedTarget);
    }
    if (filters.search && filters.search.trim()) {
      const q = filters.search.toLowerCase().trim();
      items = items.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          (p.sku || "").toLowerCase().includes(q) ||
          p.fabric.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          (p.originCluster || "").toLowerCase().includes(q)
      );
    }
    if (filters.fabric && filters.fabric.trim() && filters.fabric !== "all") {
      const fab = filters.fabric.toLowerCase().trim();
      items = items.filter((p) => p.fabric.toLowerCase().includes(fab));
    }
    if (filters.color && filters.color !== "all") {
      const col = filters.color.toLowerCase().trim();
      items = items.filter((p) =>
        p.colors.some((c) => c.name.toLowerCase().includes(col))
      );
    }
    if (filters.inStock) {
      items = items.filter((p) => p.stockCount > 0);
    }
    if (filters.minPrice !== undefined) {
      items = items.filter((p) => p.sellingPrice >= filters.minPrice!);
    }
    if (filters.maxPrice !== undefined) {
      items = items.filter((p) => p.sellingPrice <= filters.maxPrice!);
    }

    if (filters.sort === "price_asc") {
      items.sort((a, b) => a.sellingPrice - b.sellingPrice);
    } else if (filters.sort === "price_desc") {
      items.sort((a, b) => b.sellingPrice - a.sellingPrice);
    } else if (filters.sort === "discount_desc") {
      items.sort((a, b) => b.discountPercentage - a.discountPercentage);
    } else if (filters.sort === "newest") {
      items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    return { products: items, total: items.length };
  }

  /**
   * Retrieves single product by slug.
   */
  static async getProductBySlug(slug: string): Promise<Product | null> {
    const alive = await isDatabaseAlive();
    if (alive && db) {
      try {
        const p = await db.query.products.findFirst({
          where: eq(products.slug, slug),
          with: {
            images: {
              orderBy: [asc(productImages.displayOrder)],
            },
            colors: true,
            tagMappings: {
              with: {
                tag: true,
              },
            },
          },
        });

        if (p) {
          const mrpNum = Number(p.mrp);
          const sellingNum = Number(p.sellingPrice);
          const discountPercentage =
            mrpNum > sellingNum ? Math.round(((mrpNum - sellingNum) / mrpNum) * 100) : 0;
          const primaryTag = p.tagMappings[0]?.tag;

          return {
            id: p.id,
            sku: p.sku || `RA-${p.category === "gamchas" ? "GAM" : "DUP"}-${p.id.slice(0, 5).toUpperCase()}`,
            title: p.title,
            slug: p.slug,
            description: p.description,
            category: p.category as Product["category"],
            fabric: p.fabric,
            mrp: mrpNum,
            sellingPrice: sellingNum,
            discountPercentage,
            status: p.status as Product["status"],
            stockCount: p.stockCount,
            images: p.images.map((img) => ({
              id: img.id,
              imageUrl: img.imageUrl,
              altText: img.altText || undefined,
              colorName: img.colorName || undefined,
              isPrimary: img.isPrimary,
              displayOrder: img.displayOrder,
            })),
            colors: p.colors.map((c) => ({
              id: c.id,
              name: c.name,
              hexCode: c.hexCode,
              imageUrl: c.imageUrl || undefined,
              inStock: c.inStock,
            })),
            badge: primaryTag
              ? {
                  id: primaryTag.id,
                  name: primaryTag.name,
                  slug: primaryTag.slug,
                  badgeColor: primaryTag.badgeColor as any,
                }
              : null,
            createdAt: p.createdAt.toISOString(),
            updatedAt: p.updatedAt.toISOString(),
          };
        }
      } catch (err: any) {
        console.warn("[ProductService] Database lookup by slug failed:", err?.message || err);
      }
    }

    const fallback = getStoredProducts().find((p) => p.slug === slug);
    return fallback || null;
  }

  /**
   * Creates a new product with images and color variants in a transaction.
   */
  static async createProduct(input: ProductCreateInput): Promise<Product> {
    const slug = input.slug || this.slugify(input.title) + "-" + Math.random().toString(36).substring(2, 6);
    const mrp = Number(input.mrp);
    const sellingPrice = Number(input.sellingPrice);
    const discountPercentage = mrp > sellingPrice ? Math.round(((mrp - sellingPrice) / mrp) * 100) : 0;
    const generatedSku =
      input.sku || `RA-${input.category === "gamchas" ? "GAM" : "DUP"}-${Date.now().toString().slice(-5)}`;

    const newProd: Product = {
      id: `prod-${Date.now()}`,
      sku: generatedSku,
      title: input.title,
      slug,
      description: input.description,
      category: input.category,
      fabric: input.fabric,
      mrp,
      sellingPrice,
      discountPercentage,
      status: input.status || "active",
      stockCount: input.stockCount || 10,
      images: input.images.map((img, i) => ({
        id: `img-${Date.now()}-${i}`,
        imageUrl: img.imageUrl,
        altText: img.altText,
        colorName: img.colorName || null,
        isPrimary: img.isPrimary || i === 0,
        displayOrder: img.displayOrder ?? i,
      })),
      colors: input.colors.map((c, i) => ({
        id: `col-${Date.now()}-${i}`,
        name: c.name,
        hexCode: c.hexCode,
        imageUrl: c.imageUrl || null,
        inStock: c.inStock ?? true,
      })),
      badge: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // 1. Instantly save to persistent local storage (ZERO delay!)
    const current = getStoredProducts();
    saveStoredProducts([newProd, ...current.filter((p) => p.id !== newProd.id)]);

    // 2. If DB is alive, also sync to PostgreSQL
    const alive = await isDatabaseAlive();
    if (alive && db) {
      try {
        await db.transaction(async (tx) => {
          const [newProduct] = await tx
            .insert(products)
            .values({
              title: input.title,
              slug,
              sku: generatedSku,
              description: input.description,
              category: input.category,
              fabric: input.fabric,
              mrp: input.mrp.toString(),
              sellingPrice: input.sellingPrice.toString(),
              status: input.status || "active",
              stockCount: input.stockCount || 10,
            })
            .returning();

          if (newProduct && input.images && input.images.length > 0) {
            await tx.insert(productImages).values(
              input.images.map((img, idx) => ({
                productId: newProduct.id,
                imageUrl: img.imageUrl,
                altText: img.altText || input.title,
                colorName: img.colorName || null,
                displayOrder: img.displayOrder ?? idx,
                isPrimary: img.isPrimary ?? idx === 0,
              }))
            );
          }

          if (newProduct && input.colors && input.colors.length > 0) {
            await tx.insert(productColors).values(
              input.colors.map((c) => ({
                productId: newProduct.id,
                name: c.name,
                hexCode: c.hexCode,
                imageUrl: c.imageUrl || null,
                inStock: c.inStock ?? true,
              }))
            );
          }

          if (newProduct && input.tagId) {
            await tx.insert(productTagMappings).values({
              productId: newProduct.id,
              tagId: input.tagId,
            });
          }
        });
      } catch (err: any) {
        console.warn("[ProductService] DB create sync failed:", err?.message || err);
      }
    }

    return newProd;
  }

  /**
   * Updates an existing product.
   */
  static async updateProduct(id: string, input: ProductUpdateInput): Promise<boolean> {
    // 1. Instantly update persistent storage (ZERO delay!)
    const currentProds = getStoredProducts();
    const idx = currentProds.findIndex((p) => p.id === id);
    if (idx > -1) {
      const existing = currentProds[idx];
      const previousStock = existing.stockCount;
      if (input.sku) existing.sku = input.sku;
      if (input.title) existing.title = input.title;
      if (input.slug) existing.slug = input.slug;
      if (input.description) existing.description = input.description;
      if (input.category) existing.category = input.category;
      if (input.fabric) existing.fabric = input.fabric;
      if (input.mrp !== undefined) existing.mrp = Number(input.mrp);
      if (input.sellingPrice !== undefined) existing.sellingPrice = Number(input.sellingPrice);
      if (input.status) existing.status = input.status;
      if (input.stockCount !== undefined) {
        existing.stockCount = input.stockCount;
        if (input.stockCount > 3 && existing.badge?.slug === "out-of-stock") {
          existing.badge = null;
        }
      }
      if (existing.mrp && existing.sellingPrice) {
        existing.discountPercentage =
          existing.mrp > existing.sellingPrice
            ? Math.round(((existing.mrp - existing.sellingPrice) / existing.mrp) * 100)
            : 0;
      }
      if (input.images && input.images.length > 0) {
        existing.images = input.images.map((img, i) => ({
          id: `img-${Date.now()}-${i}`,
          imageUrl: img.imageUrl,
          altText: img.altText,
          colorName: img.colorName || null,
          isPrimary: img.isPrimary || i === 0,
          displayOrder: img.displayOrder ?? i,
        }));
      }
      if (input.colors && input.colors.length > 0) {
        existing.colors = input.colors.map((c, i) => ({
          id: `col-${Date.now()}-${i}`,
          name: c.name,
          hexCode: c.hexCode,
          imageUrl: c.imageUrl || null,
          inStock: c.inStock ?? true,
        }));
      }
      existing.updatedAt = new Date().toISOString();
      saveStoredProducts(currentProds);

      if (previousStock <= 0 && existing.stockCount > 0) {
        StockAlertService.markNotifiedForProduct(existing.id);
      }
    }

    // 2. If DB is alive, also update PostgreSQL
    const alive = await isDatabaseAlive();
    if (alive && db) {
      try {
        await db.transaction(async (tx) => {
          const updateData: any = {};
          if (input.sku) updateData.sku = input.sku;
          if (input.title) updateData.title = input.title;
          if (input.slug) updateData.slug = input.slug;
          if (input.description) updateData.description = input.description;
          if (input.category) updateData.category = input.category;
          if (input.fabric) updateData.fabric = input.fabric;
          if (input.mrp) updateData.mrp = input.mrp.toString();
          if (input.sellingPrice) updateData.sellingPrice = input.sellingPrice.toString();
          if (input.status) updateData.status = input.status;
          if (input.stockCount !== undefined) updateData.stockCount = input.stockCount;
          updateData.updatedAt = new Date();

          await tx.update(products).set(updateData).where(eq(products.id, id));

          if (input.images && input.images.length > 0) {
            await tx.delete(productImages).where(eq(productImages.productId, id));
            await tx.insert(productImages).values(
              input.images.map((img, idx) => ({
                productId: id,
                imageUrl: img.imageUrl,
                altText: img.altText,
                colorName: img.colorName || null,
                displayOrder: img.displayOrder ?? idx,
                isPrimary: img.isPrimary ?? idx === 0,
              }))
            );
          }

          if (input.colors && input.colors.length > 0) {
            await tx.delete(productColors).where(eq(productColors.productId, id));
            await tx.insert(productColors).values(
              input.colors.map((c) => ({
                productId: id,
                name: c.name,
                hexCode: c.hexCode,
                imageUrl: c.imageUrl || null,
                inStock: c.inStock ?? true,
              }))
            );
          }
        });
      } catch (err: any) {
        console.warn("[ProductService] DB update sync failed:", err?.message || err);
      }
    }

    return true;
  }

  /**
   * Deletes a product by ID.
   */
  static async deleteProduct(id: string): Promise<boolean> {
    // 1. Instantly delete from persistent storage (ZERO delay!)
    const currentProds = getStoredProducts();
    saveStoredProducts(currentProds.filter((p) => p.id !== id));

    // 2. If DB is alive, also delete from PostgreSQL
    const alive = await isDatabaseAlive();
    if (alive && db) {
      try {
        await db.delete(products).where(eq(products.id, id));
      } catch (err: any) {
        console.warn("[ProductService] DB delete sync failed:", err?.message || err);
      }
    }

    return true;
  }

  private static async adjustStock(
    target: string | { productId: string; quantity: number }[],
    quantity: number = 1,
    direction: "decrement" | "restore"
  ): Promise<void> {
    const items: { productId: string; quantity: number }[] =
      typeof target === "string" ? [{ productId: target, quantity }] : target;

    const list = getStoredProducts();

    for (const item of items) {
      const idx = list.findIndex((p) => p.id === item.productId);
      if (idx !== -1) {
        const previousStock = list[idx].stockCount;
        const delta = direction === "decrement" ? -item.quantity : item.quantity;
        const newStock = Math.max(0, previousStock + delta);
        list[idx].stockCount = newStock;
        if (newStock === 0) {
          list[idx].badge = { id: "bdg-out", name: "Out of Stock", slug: "out-of-stock", badgeColor: "gray" };
        } else if (newStock <= 3 && (!list[idx].badge || list[idx].badge.slug === "out-of-stock")) {
          list[idx].badge = { id: "bdg-low", name: "Only 2-3 Left", slug: "only-2-3-left", badgeColor: "orange" };
        } else if (newStock > 3 && list[idx].badge?.slug === "out-of-stock") {
          list[idx].badge = null;
        }
        if (direction === "restore" && previousStock <= 0 && newStock > 0) {
          StockAlertService.markNotifiedForProduct(item.productId);
        }
      }

      const alive = await isDatabaseAlive();
      if (alive && db) {
        try {
          if (direction === "decrement") {
            await db.execute(
              sql`UPDATE products SET stock_count = GREATEST(0, stock_count - ${item.quantity}) WHERE id = ${item.productId}`
            );
          } else {
            await db.execute(
              sql`UPDATE products SET stock_count = stock_count + ${item.quantity} WHERE id = ${item.productId}`
            );
          }
        } catch (err) {
          console.warn(`[ProductService] DB ${direction}Stock failed:`, err);
        }
      }
    }

    saveStoredProducts(list);
  }

  /**
   * Decrements stock count for ordered products and auto-updates badges.
   */
  static async decrementStock(
    target: string | { productId: string; quantity: number }[],
    quantity: number = 1
  ): Promise<void> {
    return this.adjustStock(target, quantity, "decrement");
  }

  /**
   * Restores stock count when an order is cancelled and clears Out of Stock badge if replenished.
   */
  static async restoreStock(
    target: string | { productId: string; quantity: number }[],
    quantity: number = 1
  ): Promise<void> {
    return this.adjustStock(target, quantity, "restore");
  }
}
