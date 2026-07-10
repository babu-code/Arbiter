import axios from "axios";

const ETSY_BASE_URL = "https://openapi.etsy.com/v3/application";

export interface EtsyItem {
  listingId: string;
  title: string;
  price: number;
  currency: string;
  condition: string;
  state: string; // "active", "inactive"
  imageUrl?: string;
  listingUrl: string;
  shippingCost?: number;
  soldDate?: string;
  shopName?: string;
}

export interface EtsySearchResult {
  items: EtsyItem[];
  total: number;
  avgPrice: number;
  medianPrice: number;
}

/**
 * Search Etsy listings
 * Requires Etsy API key (get at https://www.etsy.com/developers)
 */
export async function searchEtsyListings(
  query: string,
  apiKey: string,
  limit: number = 25
): Promise<EtsySearchResult> {
  if (!apiKey) {
    return {
      items: [],
      total: 0,
      avgPrice: 0,
      medianPrice: 0,
    };
  }

  try {
    const response = await axios.get(`${ETSY_BASE_URL}/listings`, {
      params: {
        limit,
        query,
        fields: "listing_id,title,price,currency_key,state,url,Images,Shop",
        includes: "Images,Shop",
      },
      headers: {
        "x-api-key": apiKey,
      },
    });

    const items: EtsyItem[] = response.data.results.map((listing: any) => ({
      listingId: listing.listing_id?.toString(),
      title: listing.title,
      price: parseFloat(listing.price) || 0,
      currency: listing.currency_key || "USD",
      condition: "varies",
      state: listing.state || "active",
      imageUrl: listing.Images?.[0]?.url_570xN,
      listingUrl: listing.url,
      shopName: listing.Shop?.shop_name,
    }));

    const prices = items.map((i) => i.price).filter((p) => p > 0);
    const avgPrice = prices.length > 0 ? prices.reduce((a, b) => a + b, 0) / prices.length : 0;
    const sortedPrices = [...prices].sort((a, b) => a - b);
    const medianPrice =
      sortedPrices.length > 0
        ? sortedPrices[Math.floor(sortedPrices.length / 2)]
        : 0;

    return {
      items,
      total: response.data.count || items.length,
      avgPrice,
      medianPrice,
    };
  } catch (error) {
    console.error("Etsy search error:", error);
    return {
      items: [],
      total: 0,
      avgPrice: 0,
      medianPrice: 0,
    };
  }
}

/**
 * Get sold/completed Etsy listings
 * Note: Etsy API has limited sold listing access
 */
export async function searchEtsySoldListings(
  query: string,
  apiKey: string,
  limit: number = 25
): Promise<EtsySearchResult> {
  // Etsy doesn't provide direct sold listing search in v3 API
  // This would require the v2 API with different authentication
  console.log("Etsy sold listings require v2 API authentication");
  
  return {
    items: [],
    total: 0,
    avgPrice: 0,
    medianPrice: 0,
  };
}
