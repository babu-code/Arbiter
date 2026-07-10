import { eBaySearchResult } from "@/lib/ebay-api";
import { EtsySearchResult } from "@/lib/etsy-api";

export interface ValuationData {
  source: string;
  avgPrice: number;
  medianPrice: number;
  minPrice: number;
  maxPrice: number;
  sampleSize: number;
  confidence: number; // 0-100
  priceRange: {
    low: number;
    mid: number;
    high: number;
  };
}

export interface CombinedValuation {
  query: string;
  valuations: ValuationData[];
  recommendedPrice: number;
  confidenceScore: number;
  priceDistribution: {
    min: number;
    q1: number;
    median: number;
    q3: number;
    max: number;
  };
  marketInsights: {
    demand: "low" | "medium" | "high";
    competition: "low" | "medium" | "high";
    recommendedAction: string;
  };
}

/**
 * Calculate valuation from a single data source
 */
export function calculateValuation(
  data: eBaySearchResult | EtsySearchResult,
  source: string
): ValuationData {
  const items = "items" in data ? data.items : [];
  const prices = items
    .map((i: any) => i.price)
    .filter((p: number) => p > 0)
    .sort((a: number, b: number) => a - b);

  const sampleSize = prices.length;
  const avgPrice = data.avgPrice || 0;
  const medianPrice =
    data.medianPrice ||
    (sampleSize > 0 ? prices[Math.floor(sampleSize / 2)] : 0);
  const minPrice = sampleSize > 0 ? prices[0] : 0;
  const maxPrice = sampleSize > 0 ? prices[sampleSize - 1] : 0;

  // Calculate confidence based on sample size
  let confidence = 0;
  if (sampleSize >= 50) confidence = 95;
  else if (sampleSize >= 25) confidence = 80;
  else if (sampleSize >= 10) confidence = 60;
  else if (sampleSize >= 5) confidence = 40;
  else if (sampleSize > 0) confidence = 20;

  // Calculate price ranges
  const q1Index = Math.floor(sampleSize * 0.25);
  const q3Index = Math.floor(sampleSize * 0.75);
  const q1 = sampleSize > 0 ? prices[q1Index] : 0;
  const q3 = sampleSize > 0 ? prices[q3Index] : 0;

  return {
    source,
    avgPrice,
    medianPrice,
    minPrice,
    maxPrice,
    sampleSize,
    confidence,
    priceRange: {
      low: q1,
      mid: medianPrice,
      high: q3,
    },
  };
}

/**
 * Combine valuations from multiple sources
 */
export function combineValuations(
  valuations: ValuationData[],
  query: string
): CombinedValuation {
  if (valuations.length === 0) {
    return {
      query,
      valuations: [],
      recommendedPrice: 0,
      confidenceScore: 0,
      priceDistribution: {
        min: 0,
        q1: 0,
        median: 0,
        q3: 0,
        max: 0,
      },
      marketInsights: {
        demand: "low",
        competition: "low",
        recommendedAction: "Not enough data to make a recommendation",
      },
    };
  }

  // Collect all prices weighted by confidence
  const allPrices: number[] = [];
  let totalConfidence = 0;

  for (const v of valuations) {
    if (v.sampleSize > 0) {
      // Weight prices by confidence
      const weight = v.confidence / 100;
      for (let i = 0; i < Math.ceil(v.sampleSize * weight); i++) {
        allPrices.push(v.medianPrice);
      }
      totalConfidence += v.confidence;
    }
  }

  allPrices.sort((a, b) => a - b);
  const totalSamples = allPrices.length;

  // Calculate combined metrics
  const avgRecommendedPrice =
    totalSamples > 0
      ? allPrices.reduce((a, b) => a + b, 0) / totalSamples
      : 0;

  // Use median as recommended price (more robust to outliers)
  const recommendedPrice =
    totalSamples > 0 ? allPrices[Math.floor(totalSamples / 2)] : 0;

  const confidenceScore =
    valuations.length > 0
      ? Math.round(totalConfidence / valuations.length)
      : 0;

  // Price distribution
  const priceDistribution = {
    min: totalSamples > 0 ? allPrices[0] : 0,
    q1: totalSamples > 0 ? allPrices[Math.floor(totalSamples * 0.25)] : 0,
    median: recommendedPrice,
    q3: totalSamples > 0 ? allPrices[Math.floor(totalSamples * 0.75)] : 0,
    max: totalSamples > 0 ? allPrices[totalSamples - 1] : 0,
  };

  // Market insights
  const totalSampleSize = valuations.reduce((sum, v) => sum + v.sampleSize, 0);
  const avgConfidence = confidenceScore;

  let demand: "low" | "medium" | "high" = "low";
  if (totalSampleSize >= 100) demand = "high";
  else if (totalSampleSize >= 30) demand = "medium";

  let competition: "low" | "medium" | "high" = "low";
  const priceVariance = priceDistribution.max - priceDistribution.min;
  const priceCV =
    priceDistribution.median > 0
      ? priceVariance / priceDistribution.median
      : 0;
  if (priceCV > 1) competition = "high";
  else if (priceCV > 0.5) competition = "medium";

  let recommendedAction = "";
  if (demand === "high" && competition === "low") {
    recommendedAction =
      "Strong opportunity! High demand with low price competition. Consider listing at the higher end of the price range.";
  } else if (demand === "high" && competition === "high") {
    recommendedAction =
      "Competitive market with good demand. Price competitively near the median and focus on listing quality.";
  } else if (demand === "medium") {
    recommendedAction =
      "Moderate demand. Price at or slightly below median for faster sale, or wait for the right buyer at median price.";
  } else {
    recommendedAction =
      "Low demand market. Consider holding the item or pricing aggressively below median for quick sale.";
  }

  return {
    query,
    valuations,
    recommendedPrice,
    confidenceScore,
    priceDistribution,
    marketInsights: {
      demand,
      competition,
      recommendedAction,
    },
  };
}

/**
 * Calculate optimal listing price based on goals
 */
export function calculateOptimalPrice(
  valuation: CombinedValuation,
  options: {
    goal: "fast-sale" | "max-profit" | "balanced";
    sourceCost: number;
    fees: {
      platformPercent: number;
      paymentPercent: number;
      paymentFixed: number;
      shipping: number;
    };
  }
): {
  optimalPrice: number;
  expectedProfit: number;
  expectedMargin: number;
  daysToSell: number;
  risk: "low" | "medium" | "high";
} {
  const { priceDistribution } = valuation;
  const { goal, sourceCost, fees } = options;

  // Determine target price based on goal
  let targetPrice: number;
  let daysToSell: number;
  let risk: "low" | "medium" | "high";

  if (goal === "fast-sale") {
    targetPrice = priceDistribution.q1 * 0.95; // 5% below Q1
    daysToSell = 3;
    risk = "low";
  } else if (goal === "max-profit") {
    targetPrice = priceDistribution.q3 * 1.05; // 5% above Q3
    daysToSell = 45;
    risk = "high";
  } else {
    // balanced
    targetPrice = priceDistribution.median;
    daysToSell = 14;
    risk = "medium";
  }

  // Calculate expected profit
  const platformFee = (targetPrice * fees.platformPercent) / 100;
  const paymentFee =
    (targetPrice * fees.paymentPercent) / 100 + fees.paymentFixed;
  const totalFees = platformFee + paymentFee + fees.shipping;
  const expectedProfit = targetPrice - sourceCost - totalFees;
  const expectedMargin =
    targetPrice > 0 ? (expectedProfit / targetPrice) * 100 : 0;

  return {
    optimalPrice: Math.round(targetPrice * 100) / 100,
    expectedProfit: Math.round(expectedProfit * 100) / 100,
    expectedMargin: Math.round(expectedMargin * 100) / 100,
    daysToSell,
    risk,
  };
}

/**
 * Generate valuation report
 */
export function generateValuationReport(
  valuation: CombinedValuation,
  sourceCost: number
): string {
  const { recommendedPrice, confidenceScore, priceDistribution, marketInsights } =
    valuation;

  const profitAtRecommended =
    recommendedPrice -
    sourceCost -
    (recommendedPrice * 0.15) - // Estimated fees
    5; // Estimated shipping

  const marginAtRecommended =
    recommendedPrice > 0 ? (profitAtRecommended / recommendedPrice) * 100 : 0;

  return `
📊 VALUATION REPORT
==================

Item Analysis: ${valuation.query}

💰 RECOMMENDED PRICE: $${recommendedPrice.toFixed(2)}
   Confidence: ${confidenceScore}%

📈 PRICE DISTRIBUTION:
   Min:    $${priceDistribution.min.toFixed(2)}
   25th:   $${priceDistribution.q1.toFixed(2)}
   Median: $${priceDistribution.median.toFixed(2)}
   75th:   $${priceDistribution.q3.toFixed(2)}
   Max:    $${priceDistribution.max.toFixed(2)}

💵 PROFIT ANALYSIS (at recommended price):
   Source Cost: $${sourceCost.toFixed(2)}
   Est. Profit: $${profitAtRecommended.toFixed(2)}
   Est. Margin: ${marginAtRecommended.toFixed(1)}%

🎯 MARKET INSIGHTS:
   Demand: ${marketInsights.demand.toUpperCase()}
   Competition: ${marketInsights.competition.toUpperCase()}
   
   ${marketInsights.recommendedAction}

⚡ QUICK RECOMMENDATIONS:
   • Fast Sale (3 days):  $${(priceDistribution.q1 * 0.95).toFixed(2)}
   • Balanced (14 days):  $${priceDistribution.median.toFixed(2)}
   • Max Profit (45 days): $${(priceDistribution.q3 * 1.05).toFixed(2)}
  `.trim();
}
