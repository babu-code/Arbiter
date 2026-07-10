import axios from "axios";

// Mercari doesn't have a public API for general search
// This is a placeholder for when/if they release one
// For now, we'll use web scraping alternatives that comply with ToS

export interface MercariItem {
  itemId: string;
  title: string;
  price: number;
  currency: string;
  condition: string;
  status: string; // "on_sale", "sold_out"
  imageUrl?: string;
  listingUrl: string;
  shippingCost?: number;
  soldDate?: string;
}

export interface MercariSearchResult {
  items: MercariItem[];
  total: number;
  avgPrice: number;
  medianPrice: number;
}

/**
 * Note: Mercari does not have a public API for search.
 * This function is a placeholder for future API integration.
 * For now, users should manually enter Mercari deals.
 */
export async function searchMercariListings(
  query: string,
  status: "on_sale" | "sold" = "on_sale"
): Promise<MercariSearchResult> {
  // Mercari API is not publicly available for general search
  // Return empty result with message
  console.log("Mercari API not available - manual entry required");
  
  return {
    items: [],
    total: 0,
    avgPrice: 0,
    medianPrice: 0,
  };
}
