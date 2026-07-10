import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { deals, ebayComparisons, profitAnalyses, searchHistory, alertConfigs } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  searchEbayCompletedListings,
  calculateSimilarity,
} from "@/lib/ebay-api";
import { calculateProfit } from "@/lib/profit-calculator";
import { sendEmailAlert, sendWebhookAlert } from "@/lib/alert-service";

// POST /api/ebay/compare - Compare a deal with eBay listings
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { dealId } = body;

    if (!dealId) {
      return NextResponse.json(
        { success: false, error: "dealId is required" },
        { status: 400 }
      );
    }

    // Get the deal
    const [deal] = await db.select().from(deals).where(eq(deals.id, parseInt(dealId)));

    if (!deal) {
      return NextResponse.json(
        { success: false, error: "Deal not found" },
        { status: 404 }
      );
    }

    // Search eBay for comparable items
    const ebayAppId = process.env.EBAY_APP_ID;
    
    let ebayResults;
    if (ebayAppId) {
      ebayResults = await searchEbayCompletedListings(deal.title, ebayAppId);
    } else {
      // Return mock data if no API key configured
      ebayResults = {
        items: [],
        total: 0,
        avgPrice: 0,
        message: "eBay API not configured. Add EBAY_APP_ID to environment variables.",
      };
    }

    // Save search history
    await db.insert(searchHistory).values({
      dealId: deal.id,
      searchQuery: deal.title,
      platform: "eBay",
      resultsCount: ebayResults.total,
      avgPrice: ebayResults.avgPrice.toString(),
    });

    // Save eBay comparisons
    if (ebayResults.items && ebayResults.items.length > 0) {
      const comparisons = ebayResults.items.map((item) => ({
        dealId: deal.id,
        ebayItemId: item.itemId,
        title: item.title,
        price: item.price.toString(),
        shippingCost: (item.shippingCost || 0).toString(),
        condition: item.condition,
        listingType: item.listingType,
        soldDate: item.soldDate ? new Date(item.soldDate) : null,
        listingUrl: item.listingUrl,
        imageUrl: item.imageUrl,
        similarityScore: calculateSimilarity(deal.title, item.title).toString(),
      }));

      await db.insert(ebayComparisons).values(comparisons);
    }

    // Calculate profit analysis
    const sourcePrice = parseFloat(deal.price);
    const avgEbayPrice = ebayResults.avgPrice;

    const profitCalc = calculateProfit({
      sourcePrice,
      avgSalePrice: avgEbayPrice,
      category: deal.category || undefined,
      shippingCost: 0, // Can be added later
      otherCosts: 0,
      profitThreshold: 30,
    });

    // Save profit analysis
    const [analysis] = await db
      .insert(profitAnalyses)
      .values({
        dealId: deal.id,
        sourcePrice: sourcePrice.toString(),
        avgEbayPrice: avgEbayPrice.toString(),
        ebayFees: profitCalc.ebayFees.total.toString(),
        shippingCost: "0",
        otherCosts: "0",
        netProfit: profitCalc.netProfit.toString(),
        profitMarginPercent: profitCalc.profitMarginPercent.toString(),
        roiPercent: profitCalc.roiPercent.toString(),
        isProfitable: profitCalc.isProfitable,
        profitThreshold: "30",
        analysisNotes: profitCalc.isProfitable
          ? `Great opportunity! ${profitCalc.profitMarginPercent.toFixed(1)}% margin`
          : `Margin below threshold. Need ${profitCalc.profitMarginPercent.toFixed(1)}% to meet 30% threshold.`,
      })
      .returning();

    // Check if we should send alerts
    if (profitCalc.isProfitable) {
      // Get alert configurations
      const alertConfigList = await db.select().from(alertConfigs);
      
      for (const config of alertConfigList) {
        if (!config.isActive) continue;

        // Check if profit meets threshold
        const meetsThreshold =
          profitCalc.profitMarginPercent >= parseFloat(config.minProfitPercent || "30") &&
          profitCalc.netProfit >= parseFloat(config.minProfitAmount || "10");

        if (meetsThreshold) {
          const alertData = {
            dealTitle: deal.title,
            sourcePlatform: "Manual Entry",
            sourcePrice,
            sourceUrl: deal.listingUrl || undefined,
            avgEbayPrice,
            netProfit: profitCalc.netProfit,
            profitMargin: profitCalc.profitMarginPercent,
            roiPercent: profitCalc.roiPercent,
            category: deal.category || undefined,
          };

          // Send email alert
          if (config.emailEnabled && config.emailAddress) {
            await sendEmailAlert(
              {
                emailEnabled: true,
                emailAddress: config.emailAddress,
                webhookEnabled: false,
                minProfitPercent: parseFloat(config.minProfitPercent || "30"),
                minProfitAmount: parseFloat(config.minProfitAmount || "10"),
              },
              alertData
            );
          }

          // Send webhook alert
          if (config.webhookEnabled && config.webhookUrl) {
            await sendWebhookAlert(
              {
                emailEnabled: false,
                webhookEnabled: true,
                webhookUrl: config.webhookUrl,
                minProfitPercent: parseFloat(config.minProfitPercent || "30"),
                minProfitAmount: parseFloat(config.minProfitAmount || "10"),
              },
              alertData
            );
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        deal,
        ebayResults: {
          total: ebayResults.total,
          avgPrice: ebayResults.avgPrice,
          items: ebayResults.items?.slice(0, 10) || [], // Limit for response
        },
        profitAnalysis: analysis,
        isProfitable: profitCalc.isProfitable,
        profitMargin: profitCalc.profitMarginPercent,
        netProfit: profitCalc.netProfit,
      },
    });
  } catch (error) {
    console.error("Error comparing deal:", error);
    return NextResponse.json(
      { success: false, error: "Failed to compare deal" },
      { status: 500 }
    );
  }
}
