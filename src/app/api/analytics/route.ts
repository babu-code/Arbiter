import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  deals,
  profitAnalyses,
  ebayComparisons,
  searchHistory,
  sentAlerts,
} from "@/db/schema";
import { desc, sql, eq, gte, lte } from "drizzle-orm";

// GET /api/analytics - Get dashboard analytics
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const days = parseInt(searchParams.get("days") || "30");
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    // Overall stats
    const totalDeals = await db.select({ count: sql<number>`count(*)` }).from(deals);
    const profitableDeals = await db
      .select({ count: sql<number>`count(*)` })
      .from(profitAnalyses)
      .where(eq(profitAnalyses.isProfitable, true));

    // Recent profit analyses
    const recentAnalyses = await db
      .select()
      .from(profitAnalyses)
      .orderBy(desc(profitAnalyses.createdAt))
      .limit(10);

    // Average profit margin
    const avgMargin = await db
      .select({
        avg: sql<number>`AVG(${profitAnalyses.profitMarginPercent})`,
      })
      .from(profitAnalyses)
      .where(gte(profitAnalyses.createdAt, startDate));

    // Total potential profit
    const totalPotentialProfit = await db
      .select({
        total: sql<number>`SUM(${profitAnalyses.netProfit})`,
      })
      .from(profitAnalyses)
      .where(gte(profitAnalyses.createdAt, startDate));

    // Deals by category
    const dealsByCategory = await db
      .select({
        category: deals.category,
        count: sql<number>`count(*)`,
        avgPrice: sql<number>`AVG(${deals.price})`,
      })
      .from(deals)
      .groupBy(deals.category);

    // Profit by category
    const profitByCategory = await db
      .select({
        category: deals.category,
        avgMargin: sql<number>`AVG(${profitAnalyses.profitMarginPercent})`,
        avgProfit: sql<number>`AVG(${profitAnalyses.netProfit})`,
        count: sql<number>`count(*)`,
      })
      .from(profitAnalyses)
      .innerJoin(deals, eq(deals.id, profitAnalyses.dealId))
      .groupBy(deals.category);

    // Recent alerts sent
    const recentAlerts = await db
      .select()
      .from(sentAlerts)
      .orderBy(desc(sentAlerts.sentAt))
      .limit(5);

    // Search activity
    const searchActivity = await db
      .select({
        platform: searchHistory.platform,
        count: sql<number>`count(*)`,
        avgResults: sql<number>`AVG(${searchHistory.resultsCount})`,
      })
      .from(searchHistory)
      .groupBy(searchHistory.platform);

    // Top profitable deals
    const topProfitableDeals = await db
      .select({
        deal: deals,
        analysis: profitAnalyses,
      })
      .from(profitAnalyses)
      .innerJoin(deals, eq(deals.id, profitAnalyses.dealId))
      .where(eq(profitAnalyses.isProfitable, true))
      .orderBy(desc(profitAnalyses.profitMarginPercent))
      .limit(5);

    return NextResponse.json({
      success: true,
      data: {
        overview: {
          totalDeals: totalDeals[0]?.count || 0,
          profitableDeals: profitableDeals[0]?.count || 0,
          avgProfitMargin: parseFloat((avgMargin[0]?.avg || 0).toFixed(2)),
          totalPotentialProfit: parseFloat(
            (totalPotentialProfit[0]?.total || 0).toFixed(2)
          ),
          periodDays: days,
        },
        dealsByCategory: dealsByCategory.map((d) => ({
          category: d.category || "Uncategorized",
          count: d.count,
          avgPrice: parseFloat((d.avgPrice || 0).toFixed(2)),
        })),
        profitByCategory: profitByCategory.map((p) => ({
          category: p.category || "Uncategorized",
          avgMargin: parseFloat((p.avgMargin || 0).toFixed(2)),
          avgProfit: parseFloat((p.avgProfit || 0).toFixed(2)),
          count: p.count,
        })),
        recentAnalyses,
        recentAlerts,
        searchActivity: searchActivity.map((s) => ({
          platform: s.platform || "Unknown",
          count: s.count,
          avgResults: Math.round(s.avgResults || 0),
        })),
        topProfitableDeals: topProfitableDeals.map((d) => ({
          deal: d.deal,
          analysis: d.analysis,
        })),
      },
    });
  } catch (error) {
    console.error("Analytics error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch analytics" },
      { status: 500 }
    );
  }
}
