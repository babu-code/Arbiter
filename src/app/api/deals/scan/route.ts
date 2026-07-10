import { NextRequest, NextResponse } from "next/server";
import { scanForDeals } from "@/lib/deal-scanner";

// POST /api/deals/scan - Auto-discover deals matching profit margin criteria
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));

    const result = await scanForDeals({
      searchTerms: body.searchTerms,
      minProfitPercent: body.minProfitPercent,
      minProfitAmount: body.minProfitAmount,
      maxActiveListingsPerTerm: body.maxActiveListingsPerTerm,
    });

    return NextResponse.json({
      success: true,
      data: result,
      message:
        result.imported.length > 0
          ? `Found ${result.imported.length} profitable deal${result.imported.length === 1 ? "" : "s"}`
          : "No new deals matched your profit margin criteria",
    });
  } catch (error) {
    console.error("Error scanning for deals:", error);
    const message = error instanceof Error ? error.message : "Failed to scan for deals";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
