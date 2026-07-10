import { db } from "@/db";
import { deals, alertConfigs, platforms, profitAnalyses, ebayComparisons, searchHistory, sentAlerts } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  EBAY_CATEGORIES,
  searchEbayActiveListings,
  searchEbaySoldListings,
  calculateSimilarity,
} from "@/lib/ebay-api";
import { calculateProfit } from "@/lib/profit-calculator";
import { sendEmailAlert, sendWebhookAlert } from "@/lib/alert-service";

export const DEFAULT_SEARCH_TERMS = [
  { query: "nintendo", category: "video games" },
  { query: "retro game console", category: "video games" },
  { query: "vintage camera", category: "antiques" },
  { query: "camera", category: "electronics" },
  { query: "vinyl records", category: "collectibles" },
  { query: "sports memorabilia", category: "collectibles" },
];

export interface ScanOptions {
  searchTerms?: Array<{ query: string; category?: string }>;
  minProfitPercent?: number;
  minProfitAmount?: number;
  maxActiveListingsPerTerm?: number;
}

export interface ScannedDeal {
  title: string;
  price: number;
  listingUrl: string;
  imageUrl?: string;
  condition?: string;
  category?: string;
  searchQuery: string;
  avgSoldPrice: number;
  medianSoldPrice: number;
  soldCount: number;
  netProfit: number;
  profitMarginPercent: number;
  roiPercent: number;
  dealId?: number;
}

function getCategoryId(category?: string): string | undefined {
  if (!category) return undefined;
  const key = Object.keys(EBAY_CATEGORIES).find((k) =>
    category.toLowerCase().includes(k)
  );
  return key ? EBAY_CATEGORIES[key as keyof typeof EBAY_CATEGORIES] : undefined;
}

async function getMarginThresholds(options: ScanOptions) {
  if (options.minProfitPercent !== undefined && options.minProfitAmount !== undefined) {
    return {
      minProfitPercent: options.minProfitPercent,
      minProfitAmount: options.minProfitAmount,
    };
  }

  const configs = await db.select().from(alertConfigs).where(eq(alertConfigs.isActive, true));
  const activeConfig = configs[0];

  return {
    minProfitPercent: parseFloat(activeConfig?.minProfitPercent || "30"),
    minProfitAmount: parseFloat(activeConfig?.minProfitAmount || "10"),
  };
}

async function getEbayPlatformId(): Promise<number | null> {
  const [ebayPlatform] = await db
    .select()
    .from(platforms)
    .where(eq(platforms.name, "eBay"))
    .limit(1);
  return ebayPlatform?.id ?? null;
}

async function getExistingListingUrls(): Promise<Set<string>> {
  const existingDeals = await db.select({ listingUrl: deals.listingUrl }).from(deals);
  return new Set(
    existingDeals.map((d) => d.listingUrl).filter((url): url is string => Boolean(url))
  );
}

function meetsMarginCriteria(
  profitMarginPercent: number,
  netProfit: number,
  minProfitPercent: number,
  minProfitAmount: number
): boolean {
  return profitMarginPercent >= minProfitPercent && netProfit >= minProfitAmount;
}

function capPercent(value: number): string {
  return Math.min(value, 999.99).toFixed(2);
}

async function sendDealAlerts(
  deal: { id: number; title: string; price: string; listingUrl?: string | null; category?: string | null },
  profitCalc: ReturnType<typeof calculateProfit>,
  avgSoldPrice: number
) {
  const alertConfigList = await db.select().from(alertConfigs);

  for (const config of alertConfigList) {
    if (!config.isActive) continue;

    const meetsThreshold =
      profitCalc.profitMarginPercent >= parseFloat(config.minProfitPercent || "30") &&
      profitCalc.netProfit >= parseFloat(config.minProfitAmount || "10");

    if (!meetsThreshold) continue;

    const alertData = {
      dealTitle: deal.title,
      sourcePlatform: "eBay (Auto-Scan)",
      sourcePrice: parseFloat(deal.price),
      sourceUrl: deal.listingUrl || undefined,
      avgEbayPrice: avgSoldPrice,
      netProfit: profitCalc.netProfit,
      profitMargin: profitCalc.profitMarginPercent,
      roiPercent: profitCalc.roiPercent,
      category: deal.category || undefined,
    };

    if (config.emailEnabled && config.emailAddress) {
      const result = await sendEmailAlert(
        {
          emailEnabled: true,
          emailAddress: config.emailAddress,
          webhookEnabled: false,
          minProfitPercent: parseFloat(config.minProfitPercent || "30"),
          minProfitAmount: parseFloat(config.minProfitAmount || "10"),
        },
        alertData
      );
      await db.insert(sentAlerts).values({
        alertConfigId: config.id,
        dealId: deal.id,
        method: "email",
        status: result.success ? "sent" : "failed",
        errorMessage: result.error,
      });
    }

    if (config.webhookEnabled && config.webhookUrl) {
      const result = await sendWebhookAlert(
        {
          emailEnabled: false,
          webhookEnabled: true,
          webhookUrl: config.webhookUrl,
          minProfitPercent: parseFloat(config.minProfitPercent || "30"),
          minProfitAmount: parseFloat(config.minProfitAmount || "10"),
        },
        alertData
      );
      await db.insert(sentAlerts).values({
        alertConfigId: config.id,
        dealId: deal.id,
        method: "webhook",
        status: result.success ? "sent" : "failed",
        errorMessage: result.error,
      });
    }
  }
}

export async function scanForDeals(options: ScanOptions = {}): Promise<{
  scanned: number;
  imported: ScannedDeal[];
  skipped: number;
  errors: string[];
}> {
  const ebayAppId = process.env.EBAY_APP_ID;

  if (!ebayAppId) {
    throw new Error("eBay API credentials are required. Set EBAY_APP_ID in your environment.");
  }

  const { minProfitPercent, minProfitAmount } = await getMarginThresholds(options);
  const searchTerms = options.searchTerms?.length ? options.searchTerms : DEFAULT_SEARCH_TERMS;
  const maxPerTerm = options.maxActiveListingsPerTerm ?? 15;
  const ebayPlatformId = await getEbayPlatformId();
  const existingUrls = await getExistingListingUrls();

  const imported: ScannedDeal[] = [];
  const errors: string[] = [];
  let scanned = 0;
  let skipped = 0;

  for (const term of searchTerms) {
    try {
      const categoryId = getCategoryId(term.category);

      const soldResults = await searchEbaySoldListings(term.query, ebayAppId, {
        categoryId,
        limit: 25,
      });

      const activeResults = await searchEbayActiveListings(term.query, ebayAppId, {
        categoryId,
        limit: maxPerTerm,
      });

      if (activeResults.items.length === 0) {
        continue;
      }

      // Use sold median when available; fall back to active-listing median for sandbox/sparse data
      const soldMedian = soldResults.medianPrice || soldResults.avgPrice;
      const activeMedian = activeResults.medianPrice || activeResults.avgPrice;
      const expectedSalePrice = soldMedian > 0 ? soldMedian : activeMedian;

      if (expectedSalePrice <= 0) {
        continue;
      }

      for (const item of activeResults.items) {
        scanned++;

        if (!item.listingUrl || existingUrls.has(item.listingUrl)) {
          skipped++;
          continue;
        }

        const sourcePrice = item.price + (item.shippingCost || 0);

        const profitCalc = calculateProfit({
          sourcePrice,
          avgSalePrice: expectedSalePrice,
          category: term.category,
          shippingCost: item.shippingCost || 0,
          profitThreshold: minProfitPercent,
        });

        if (
          !meetsMarginCriteria(
            profitCalc.profitMarginPercent,
            profitCalc.netProfit,
            minProfitPercent,
            minProfitAmount
          )
        ) {
          continue;
        }

        const [newDeal] = await db
          .insert(deals)
          .values({
            title: item.title,
            price: sourcePrice.toString(),
            platformId: ebayPlatformId,
            listingUrl: item.listingUrl,
            imageUrl: item.imageUrl,
            category: term.category,
            condition: item.condition,
            sellerNotes: `Auto-discovered via eBay scan (query: "${term.query}"${soldMedian <= 0 ? ", active-price benchmark" : ""})`,
          })
          .returning();

        existingUrls.add(item.listingUrl);

        await db.insert(searchHistory).values({
          dealId: newDeal.id,
          searchQuery: term.query,
          platform: "eBay",
          resultsCount: soldResults.total,
          avgPrice: expectedSalePrice.toString(),
        });

        const topSoldItems = soldResults.items.slice(0, 5);
        if (topSoldItems.length > 0) {
          await db.insert(ebayComparisons).values(
            topSoldItems.map((sold) => ({
              dealId: newDeal.id,
              ebayItemId: sold.itemId,
              title: sold.title,
              price: sold.price.toString(),
              shippingCost: (sold.shippingCost || 0).toString(),
              condition: sold.condition,
              listingType: sold.listingType,
              soldDate: sold.soldDate ? new Date(sold.soldDate) : null,
              listingUrl: sold.listingUrl,
              imageUrl: sold.imageUrl,
              similarityScore: calculateSimilarity(item.title, sold.title).toString(),
            }))
          );
        }

        await db.insert(profitAnalyses).values({
          dealId: newDeal.id,
          sourcePrice: sourcePrice.toString(),
          avgEbayPrice: expectedSalePrice.toString(),
          ebayFees: profitCalc.ebayFees.total.toString(),
          shippingCost: (item.shippingCost || 0).toString(),
          netProfit: profitCalc.netProfit.toString(),
          profitMarginPercent: capPercent(profitCalc.profitMarginPercent),
          roiPercent: capPercent(profitCalc.roiPercent),
          isProfitable: true,
          profitThreshold: minProfitPercent.toString(),
          analysisNotes: `Auto-scanned: ${profitCalc.profitMarginPercent.toFixed(1)}% margin, ${profitCalc.roiPercent.toFixed(1)}% ROI${soldMedian <= 0 ? " (active-price benchmark)" : ""}`,
        });

        await sendDealAlerts(newDeal, profitCalc, expectedSalePrice);

        imported.push({
          title: item.title,
          price: sourcePrice,
          listingUrl: item.listingUrl,
          imageUrl: item.imageUrl,
          condition: item.condition,
          category: term.category,
          searchQuery: term.query,
          avgSoldPrice: soldResults.avgPrice,
          medianSoldPrice: soldResults.medianPrice,
          soldCount: soldResults.total,
          netProfit: profitCalc.netProfit,
          profitMarginPercent: profitCalc.profitMarginPercent,
          roiPercent: profitCalc.roiPercent,
          dealId: newDeal.id,
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown scan error";
      errors.push(`"${term.query}": ${message}`);
    }
  }

  return { scanned, imported, skipped, errors };
}
