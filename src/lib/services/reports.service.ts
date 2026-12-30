import { OrderService } from "@/lib/services/order.service";
import { ProductService } from "@/lib/services/product.service";
import type { AnalyticsReport } from "@/types";

export class ReportsService {
  static async getAnalytics(): Promise<AnalyticsReport> {
    const orders = await OrderService.getOrders();
    const productsRes = await ProductService.getProducts({ limit: 500 });
    const products = Array.isArray(productsRes) ? productsRes : productsRes?.products || [];

    const productById = new Map(products.map((p) => [p.id, p]));
    const productBySku = new Map(
      products.filter((p) => p.sku).map((p) => [String(p.sku), p])
    );

    const validOrders = orders.filter((o) => o.orderStatus !== "cancelled");
    const totalRevenue = validOrders.reduce((acc, o) => acc + (o.totalAmount || 0), 0);
    const totalOrders = orders.length;
    const completedOrders = orders.filter((o) =>
      ["confirmed", "packed", "shipped", "delivered"].includes(o.orderStatus)
    ).length;
    const pendingOrders = orders.filter((o) => o.orderStatus === "pending").length;
    const cancelledOrders = orders.filter((o) => o.orderStatus === "cancelled").length;
    const averageOrderValue =
      validOrders.length > 0 ? Math.round(totalRevenue / validOrders.length) : 0;

    // 1. Daily breakdown for the last 7 days
    const dailyMap = new Map<string, { amount: number; count: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().split("T")[0];
      dailyMap.set(key, { amount: 0, count: 0 });
    }

    validOrders.forEach((o) => {
      const dateKey = (o.createdAt || "").split("T")[0];
      if (dailyMap.has(dateKey)) {
        const curr = dailyMap.get(dateKey)!;
        curr.amount += o.totalAmount || 0;
        curr.count += 1;
      }
    });

    const dailyRevenue = Array.from(dailyMap.entries()).map(([date, val]) => ({
      date,
      amount: val.amount,
      count: val.count,
    }));

    // 2. Rolling 4-week aggregation (oldest Week 1 -> current Week 4)
    const nowMs = Date.now();
    const weekBuckets: { week: string; amount: number; count: number }[] = [
      { week: "Week -3 (22-28d)", amount: 0, count: 0 },
      { week: "Week -2 (15-21d)", amount: 0, count: 0 },
      { week: "Week -1 (8-14d)", amount: 0, count: 0 },
      { week: "This Week (0-7d)", amount: 0, count: 0 },
    ];

    validOrders.forEach((o) => {
      const ts = new Date(o.createdAt).getTime();
      if (Number.isNaN(ts)) return;
      const daysAgo = (nowMs - ts) / 86400000;
      if (daysAgo < 0 || daysAgo >= 28) return;
      const bucketIdx = Math.min(3, Math.max(0, 3 - Math.floor(daysAgo / 7)));
      weekBuckets[bucketIdx].amount += o.totalAmount || 0;
      weekBuckets[bucketIdx].count += 1;
    });

    // 3. Monthly aggregation
    const monthlyMap = new Map<string, { amount: number; count: number }>();
    validOrders.forEach((o) => {
      const monthKey = (o.createdAt || "").substring(0, 7);
      if (monthKey) {
        const curr = monthlyMap.get(monthKey) || { amount: 0, count: 0 };
        curr.amount += o.totalAmount || 0;
        curr.count += 1;
        monthlyMap.set(monthKey, curr);
      }
    });

    const monthlyRevenue = Array.from(monthlyMap.entries()).map(([month, val]) => ({
      month,
      amount: val.amount,
      count: val.count,
    }));

    // 4. True Catalog Category Revenue Breakdown
    const catTotals = new Map<string, { count: number; revenue: number }>();
    validOrders.forEach((o) => {
      (o.items || []).forEach((item) => {
        const matchedProd =
          productById.get(item.productId) ||
          (item.sku ? productBySku.get(item.sku) : undefined);

        let categoryKey: string;
        if (matchedProd) {
          categoryKey = matchedProd.category;
        } else {
          const title = (item.title || "").toLowerCase();
          if (title.includes("gamcha")) categoryKey = "mens_gamcha";
          else if (title.includes("lungi") || title.includes("mundu")) categoryKey = "lungi";
          else if (title.includes("stole")) categoryKey = "stoles";
          else if (title.includes("dupatta")) categoryKey = "womens_dupatta";
          else categoryKey = "scarves";
        }

        const existing = catTotals.get(categoryKey) || { count: 0, revenue: 0 };
        existing.count += item.quantity || 1;
        existing.revenue += (item.sellingPrice || 0) * (item.quantity || 1);
        catTotals.set(categoryKey, existing);
      });
    });

    const categoryBreakdown = Array.from(catTotals.entries())
      .map(([category, stats]) => ({
        category,
        count: stats.count,
        revenue: stats.revenue,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    // 5. Low stock products (stock <= 3 across full catalog)
    const lowStockProducts = products.filter((p) => p.stockCount <= 3);

    return {
      totalRevenue,
      totalOrders,
      averageOrderValue,
      completedOrders,
      pendingOrders,
      cancelledOrders,
      dailyRevenue,
      weeklyRevenue: weekBuckets,
      monthlyRevenue,
      categoryBreakdown,
      lowStockProducts,
    };
  }
}
