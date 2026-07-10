interface FeeStructure {
  finalValueFeePercent: number;
  insertionFee: number;
  paymentProcessingPercent: number;
  paymentProcessingFixed: number;
  shippingPercent: number;
}

interface ProfitCalculation {
  sourcePrice: number;
  avgSalePrice: number;
  ebayFees: {
    finalValueFee: number;
    insertionFee: number;
    paymentProcessing: number;
    total: number;
  };
  shippingCost: number;
  otherCosts: number;
  totalCosts: number;
  netProfit: number;
  profitMarginPercent: number;
  roiPercent: number;
  isProfitable: boolean;
  breakEvenPrice: number;
}

// Default eBay fee structure (varies by category)
const DEFAULT_EBAY_FEES: FeeStructure = {
  finalValueFeePercent: 12.9, // Standard rate for most categories
  insertionFee: 0, // First 250 listings free per month
  paymentProcessingPercent: 2.9,
  paymentProcessingFixed: 0.30,
  shippingPercent: 0, // eBay doesn't charge fees on shipping anymore for most categories
};

// Category-specific fee overrides
const CATEGORY_FEES: Record<string, Partial<FeeStructure>> = {
  "video games": { finalValueFeePercent: 12.9 },
  antiques: { finalValueFeePercent: 12.9 },
  electronics: { finalValueFeePercent: 12.9 },
  collectibles: { finalValueFeePercent: 12.9 },
  "clothing & accessories": { finalValueFeePercent: 12.9 },
  "home & garden": { finalValueFeePercent: 12.9 },
};

/**
 * Get fee structure for a category
 */
export function getFeeStructure(category?: string): FeeStructure {
  const baseFees = { ...DEFAULT_EBAY_FEES };
  
  if (category) {
    const categoryKey = Object.keys(CATEGORY_FEES).find(
      (key) => category.toLowerCase().includes(key)
    );
    if (categoryKey) {
      return { ...baseFees, ...CATEGORY_FEES[categoryKey] };
    }
  }
  
  return baseFees;
}

/**
 * Calculate profit for an arbitrage opportunity
 */
export function calculateProfit(params: {
  sourcePrice: number;
  avgSalePrice: number;
  category?: string;
  shippingCost?: number;
  otherCosts?: number;
  profitThreshold?: number;
}): ProfitCalculation {
  const {
    sourcePrice,
    avgSalePrice,
    category,
    shippingCost = 0,
    otherCosts = 0,
    profitThreshold = 30,
  } = params;

  const fees = getFeeStructure(category);

  // Calculate eBay fees
  const finalValueFee = (avgSalePrice * fees.finalValueFeePercent) / 100;
  const paymentProcessing =
    (avgSalePrice * fees.paymentProcessingPercent) / 100 + fees.paymentProcessingFixed;
  const totalEbayFees = finalValueFee + fees.insertionFee + paymentProcessing;

  // Total costs
  const totalCosts = sourcePrice + shippingCost + otherCosts + totalEbayFees;

  // Net profit
  const netProfit = avgSalePrice - totalCosts;

  // Profit margin (profit as % of sale price)
  const profitMarginPercent =
    avgSalePrice > 0 ? (netProfit / avgSalePrice) * 100 : 0;

  // ROI (profit as % of investment)
  const roiPercent = sourcePrice > 0 ? (netProfit / sourcePrice) * 100 : 0;

  // Break-even price
  const breakEvenPrice = sourcePrice + totalEbayFees + shippingCost + otherCosts;

  return {
    sourcePrice,
    avgSalePrice,
    ebayFees: {
      finalValueFee: parseFloat(finalValueFee.toFixed(2)),
      insertionFee: fees.insertionFee,
      paymentProcessing: parseFloat(paymentProcessing.toFixed(2)),
      total: parseFloat(totalEbayFees.toFixed(2)),
    },
    shippingCost,
    otherCosts,
    totalCosts: parseFloat(totalCosts.toFixed(2)),
    netProfit: parseFloat(netProfit.toFixed(2)),
    profitMarginPercent: parseFloat(profitMarginPercent.toFixed(2)),
    roiPercent: parseFloat(roiPercent.toFixed(2)),
    isProfitable: profitMarginPercent >= profitThreshold && netProfit > 0,
    breakEvenPrice: parseFloat(breakEvenPrice.toFixed(2)),
  };
}

/**
 * Format currency for display
 */
export function formatCurrency(amount: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(amount);
}

/**
 * Get profit status label
 */
export function getProfitStatus(margin: number, threshold: number): string {
  if (margin < 0) return "LOSS";
  if (margin < threshold) return "LOW MARGIN";
  if (margin < threshold + 10) return "GOOD";
  if (margin < threshold + 20) return "GREAT";
  return "EXCELLENT";
}
