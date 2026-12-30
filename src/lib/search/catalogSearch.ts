import { getCategoryDefinition } from "@/lib/constants/categories";
import type { Product } from "@/types";

export interface CatalogSearchHit {
  product: Product;
  score: number;
  matchedField: "sku" | "title" | "fabric" | "category" | "origin" | "description";
}

/**
 * Ranks active catalogue products against a search query for global header
 * auto-suggestions and quick SKU lookups.
 */
export function filterCatalogSuggestions(
  products: Product[],
  query: string,
  limit = 6
): CatalogSearchHit[] {
  const clean = query.trim().toLowerCase();
  if (clean.length < 2) return [];

  const hits: CatalogSearchHit[] = [];

  for (const product of products) {
    if (product.status && product.status !== "active") continue;

    const sku = (product.sku || "").toLowerCase();
    const title = (product.title || "").toLowerCase();
    const fabric = (product.fabric || "").toLowerCase();
    const origin = (product.originCluster || "").toLowerCase();
    const categoryName = getCategoryDefinition(product.category).name.toLowerCase();
    const description = (product.description || "").toLowerCase();

    let score = 0;
    let matchedField: CatalogSearchHit["matchedField"] = "description";

    if (sku && sku === clean) {
      score = 120;
      matchedField = "sku";
    } else if (sku && sku.includes(clean)) {
      score = 95;
      matchedField = "sku";
    } else if (title.startsWith(clean)) {
      score = 85;
      matchedField = "title";
    } else if (title.includes(clean)) {
      score = 70;
      matchedField = "title";
    } else if (categoryName.includes(clean)) {
      score = 50;
      matchedField = "category";
    } else if (fabric.includes(clean)) {
      score = 40;
      matchedField = "fabric";
    } else if (origin.includes(clean)) {
      score = 35;
      matchedField = "origin";
    } else if (description.includes(clean)) {
      score = 15;
      matchedField = "description";
    }

    if (score > 0) {
      // Slightly prefer in-stock products on equal relevance
      if (product.stockCount > 0) score += 2;
      hits.push({ product, score, matchedField });
    }
  }

  return hits
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.product.sellingPrice - b.product.sellingPrice;
    })
    .slice(0, Math.max(1, limit));
}
