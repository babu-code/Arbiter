import { NextRequest, NextResponse } from "next/server";
import { searchEbaySoldListings, EBAY_CATEGORIES } from "@/lib/ebay-api";
import { searchEtsyListings } from "@/lib/etsy-api";
import {
  calculateValuation,
  combineValuations,
  calculateOptimalPrice,
  generateValuationReport,
} from "@/lib/valuation-engine";

// POST /api/valuation - Get comprehensive valuation for an item
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      query,
      category,
      sourceCost,
      platforms = ["ebay"],
      pricingGoal = "balanced",
    } = body;

    if (!query) {
      return NextResponse.json(
        { success: false, error: "Query is required" },
        { status: 400 }
      );
    }

    const valuations = [];

    // eBay valuation
    if (platforms.includes("ebay")) {
      const ebayAppId = process.env.EBAY_APP_ID;
      
      if (ebayAppId) {
        const categoryId = category
          ? EBAY_CATEGORIES[category as keyof typeof EBAY_CATEGORIES]
          : undefined;

        const ebayResults = await searchEbaySoldListings(query, ebayAppId, {
          categoryId,
          daysCompleted: 90,
          limit: 50,
        });

        if (ebayResults.items.length > 0) {
          valuations.push(
            calculateValuation(
              {
                ...ebayResults,
                medianPrice: ebayResults.medianPrice,
              },
              "eBay (Sold)"
            )
          );
        }
      }
    }

    // Etsy valuation
    if (platforms.includes("etsy")) {
      const etsyApiKey = process.env.ETSY_API_KEY;
      
      if (etsyApiKey) {
        const etsyResults = await searchEtsyListings(query, etsyApiKey, 25);

        if (etsyResults.items.length > 0) {
          valuations.push(
            calculateValuation(
              {
                ...etsyResults,
                medianPrice: etsyResults.medianPrice,
              },
              "Etsy (Active)"
            )
          );
        }
      }
    }

    // Combine valuations
    const combinedValuation = combineValuations(valuations, query);

    // Calculate optimal pricing
    const optimalPricing = sourceCost
      ? calculateOptimalPrice(combinedValuation, {
          goal: pricingGoal as "fast-sale" | "max-profit" | "balanced",
          sourceCost,
          fees: {
            platformPercent: 12.9,
            paymentPercent: 2.9,
            paymentFixed: 0.3,
            shipping: 5,
          },
        })
      : null;

    // Generate report
    const report = sourceCost
      ? generateValuationReport(combinedValuation, sourceCost)
      : null;

    return NextResponse.json({
      success: true,
      data: {
        query,
        valuation: combinedValuation,
        optimalPricing,
        report,
        platformCount: valuations.length,
        totalSamples: valuations.reduce((sum, v) => sum + v.sampleSize, 0),
      },
    });
  } catch (error) {
    console.error("Valuation error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to generate valuation" },
      { status: 500 }
    );
  }
}

// GET /api/valuation - Get valuation categories and info
export async function GET() {
  return NextResponse.json({
    success: true,
    data: {
      categories: Object.keys(EBAY_CATEGORIES),
      platforms: ["ebay", "etsy"],
      pricingGoals: ["fast-sale", "balanced", "max-profit"],
    },
  });
}
