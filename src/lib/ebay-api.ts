import axios from "axios";

const isSandbox = () =>
  process.env.EBAY_SANDBOX === "true" ||
  process.env.EBAY_APP_ID?.includes("SBX") === true;

// eBay API endpoints (production vs sandbox)
const EBAY_OAUTH_URL = isSandbox()
  ? "https://api.sandbox.ebay.com/identity/v1/oauth2/token"
  : "https://api.ebay.com/identity/v1/oauth2/token";
const EBAY_BROWSE_URL = isSandbox()
  ? "https://api.sandbox.ebay.com/browse/v1"
  : "https://api.ebay.com/browse/v1";
const EBAY_FINDING_URL = isSandbox()
  ? "https://svcs.sandbox.ebay.com/services/search/FindingService/v1"
  : "https://svcs.ebay.com/services/search/FindingService/v1";

// eBay Category IDs for common arbitrage categories
export const EBAY_CATEGORIES = {
  antiques: "2008",
  "video games": "139973",
  electronics: "58058",
  collectibles: "1",
  "clothing & accessories": "11450",
  "home & garden": "11700",
  "toys & hobbies": "220",
  "sports memorabilia": "64482",
  "coins & paper money": "256",
  "stamps": "260",
  "art": "550",
  "books": "267",
  "music": "11233",
  "movies": "11232",
};

export interface eBayItem {
  itemId: string;
  title: string;
  price: number;
  currency: string;
  condition: string;
  listingType: string;
  soldDate?: string;
  imageUrl?: string;
  listingUrl: string;
  shippingCost?: number;
}

export interface eBaySearchResult {
  items: eBayItem[];
  total: number;
  avgPrice: number;
  medianPrice?: number;
}

function findingApiParams(
  operation: string,
  appId: string,
  extra: Record<string, string | number> = {},
  limit = 25
) {
  return {
    "OPERATION-NAME": operation,
    "SERVICE-VERSION": "1.0.0",
    "SECURITY-APPNAME": appId,
    "RESPONSE-DATA-FORMAT": "JSON",
    "REST-PAYLOAD": "",
    "paginationInput.entriesPerPage": limit,
    "paginationInput.pageNumber": 1,
    ...extra,
  };
}

/**
 * Get OAuth token from eBay
 * Uses Client Credentials grant for Browse API
 */
export async function getEbayOAuthToken(
  appId: string,
  appSecret: string
): Promise<string | null> {
  try {
    const response = await axios.post(
      EBAY_OAUTH_URL,
      "grant_type=client_credentials",
      {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Basic ${Buffer.from(`${appId}:${appSecret}`).toString("base64")}`,
        },
      }
    );

    return response.data.access_token;
  } catch (error) {
    console.error("Failed to get eBay OAuth token:", error);
    return null;
  }
}

/**
 * Get eBay Browse API token with proper scope
 */
export async function getEbayBrowseToken(
  appId: string,
  appSecret: string
): Promise<string | null> {
  return getEbayOAuthToken(appId, appSecret);
}

/**
 * Search eBay Browse API for items
 * This is the modern, recommended API for item search
 */
export async function searchEbayBrowseApi(
  query: string,
  authToken: string,
  options?: {
    categoryIds?: string[];
    limit?: number;
    offset?: number;
    sort?: string;
  }
): Promise<eBaySearchResult> {
  try {
    const params = new URLSearchParams({
      q: query,
      limit: (options?.limit || 25).toString(),
    });

    if (options?.offset) {
      params.append("offset", options.offset.toString());
    }

    if (options?.sort) {
      params.append("sort", options.sort);
    } else {
      params.append("sort", "MATCHINGDESCENDING");
    }

    if (options?.categoryIds && options.categoryIds.length > 0) {
      params.append("category_ids", options.categoryIds.join(","));
    }

    const response = await axios.get(
      `${EBAY_BROWSE_URL}/item_summary/search?${params.toString()}`,
      {
        headers: {
          "X-EBAY-C-MARKETPLACE-ID": "EBAY_US",
          Authorization: `Bearer ${authToken}`,
        },
      }
    );

    const items: eBayItem[] =
      response.data.itemSummaries?.map((item: any) => ({
        itemId: item.itemId,
        title: item.title,
        price: parseFloat(item.price?.value) || 0,
        currency: item.price?.currency || "USD",
        condition: item.condition || "Unknown",
        listingType: "fixed_price",
        imageUrl: item.image?.imageUrl,
        listingUrl: item.itemWebUrl || "",
        shippingCost: item.shippingOptions?.[0]?.shippingCost?.amount
          ? parseFloat(item.shippingOptions[0].shippingCost.amount)
          : 0,
      })) || [];

    const prices = items.map((i) => i.price).filter((p) => p > 0);
    const avgPrice = prices.length > 0 ? prices.reduce((a, b) => a + b, 0) / prices.length : 0;
    const sortedPrices = [...prices].sort((a, b) => a - b);
    const medianPrice =
      sortedPrices.length > 0
        ? sortedPrices[Math.floor(sortedPrices.length / 2)]
        : 0;

    return {
      items,
      total: response.data.total || items.length,
      avgPrice,
      medianPrice,
    };
  } catch (error) {
    console.error("eBay Browse API search error:", error);
    return { items: [], total: 0, avgPrice: 0, medianPrice: 0 };
  }
}

/**
 * Search eBay for active/fixed-price listings using Finding API
 * Only requires App ID (no OAuth)
 */
export async function searchEbayActiveListings(
  query: string,
  appId: string,
  options?: {
    categoryId?: string;
    limit?: number;
    sortOrder?: string;
  }
): Promise<eBaySearchResult> {
  try {
    const params = findingApiParams("findItemsByKeywords", appId, {
      keywords: query,
      "itemFilter(0).name": "ListingType",
      "itemFilter(0).value": "FixedPrice",
      sortOrder: options?.sortOrder || "PricePlusShippingLowest",
      ...(options?.categoryId ? { categoryId: options.categoryId } : {}),
    }, options?.limit || 25);

    const response = await axios.get(EBAY_FINDING_URL, { params });

    const searchResult = response.data.findItemsByKeywordsResponse?.[0];
    const items: eBayItem[] =
      searchResult?.searchResult?.[0]?.item?.map((item: any) => ({
        itemId: item.itemId?.[0],
        title: item.title?.[0],
        price: parseFloat(item.sellingStatus?.[0]?.currentPrice?.[0]?.__value__) || 0,
        currency: item.sellingStatus?.[0]?.currentPrice?.[0]?.["@currencyId"] || "USD",
        condition: item.condition?.[0]?.conditionDisplayName?.[0],
        listingType: item.listingInfo?.[0]?.listingType?.[0],
        imageUrl: item.galleryURL?.[0],
        listingUrl: item.viewItemURL?.[0],
        shippingCost: item.shippingInfo?.[0]?.shippingServiceCost?.[0]?.__value__
          ? parseFloat(item.shippingInfo[0].shippingServiceCost[0].__value__)
          : 0,
      })) || [];

    const prices = items.map((i) => i.price).filter((p) => p > 0);
    const avgPrice = prices.length > 0 ? prices.reduce((a, b) => a + b, 0) / prices.length : 0;
    const sortedPrices = [...prices].sort((a, b) => a - b);
    const medianPrice =
      sortedPrices.length > 0
        ? sortedPrices[Math.floor(sortedPrices.length / 2)]
        : 0;

    return {
      items,
      total: searchResult?.paginationOutput?.[0]?.totalEntries?.[0] || items.length,
      avgPrice,
      medianPrice,
    };
  } catch (error) {
    console.error("eBay active search error:", error);
    return { items: [], total: 0, avgPrice: 0, medianPrice: 0 };
  }
}

/**
 * Search eBay for sold/completed listings using Finding API
 */
export async function searchEbaySoldListings(
  query: string,
  appId: string,
  options?: {
    categoryId?: string;
    daysCompleted?: number;
    limit?: number;
  }
): Promise<eBaySearchResult & { medianPrice: number }> {
  try {
    const params = findingApiParams("findCompletedItems", appId, {
      keywords: query,
      "itemFilter(0).name": "CompletedWithin",
      "itemFilter(0).value": (options?.daysCompleted || 90).toString(),
      "itemFilter(1).name": "SoldItemsOnly",
      "itemFilter(1).value": "true",
      ...(options?.categoryId
        ? {
            "itemFilter(2).name": "Category",
            "itemFilter(2).value": options.categoryId,
          }
        : {}),
    }, options?.limit || 25);

    const response = await axios.get(EBAY_FINDING_URL, { params });

    const searchResult = response.data.findCompletedItemsResponse?.[0];
    const items: eBayItem[] =
      searchResult?.searchResult?.[0]?.item?.map((item: any) => ({
        itemId: item.itemId?.[0],
        title: item.title?.[0],
        price: parseFloat(item.sellingStatus?.[0]?.currentPrice?.[0]?.__value__) || 0,
        currency: item.sellingStatus?.[0]?.currentPrice?.[0]?.["@currencyId"] || "USD",
        condition: item.condition?.[0]?.conditionDisplayName,
        listingType: item.listingInfo?.[0]?.listingType?.[0],
        soldDate: item.listingInfo?.[0]?.endTime?.[0],
        imageUrl: item.galleryURL?.[0],
        listingUrl: item.viewItemURL?.[0],
      })) || [];

    const prices = items.map((i) => i.price).filter((p) => p > 0);
    const avgPrice = prices.length > 0 ? prices.reduce((a, b) => a + b, 0) / prices.length : 0;
    const sortedPrices = [...prices].sort((a, b) => a - b);
    const medianPrice =
      sortedPrices.length > 0
        ? sortedPrices[Math.floor(sortedPrices.length / 2)]
        : 0;

    return {
      items,
      total: searchResult?.paginationOutput?.[0]?.totalEntries?.[0] || items.length,
      avgPrice,
      medianPrice,
    };
  } catch (error) {
    console.error("eBay completed search error:", error);
    return { items: [], total: 0, avgPrice: 0, medianPrice: 0 };
  }
}

/**
 * Get completed/sold listings using Finding API
 * This requires different authentication
 */
export async function searchEbayCompletedListings(
  query: string,
  appId: string
): Promise<eBaySearchResult> {
  try {
    // Finding API endpoint for completed listings
    const response = await axios.get(EBAY_FINDING_URL, {
      params: findingApiParams("findCompletedItems", appId, {
        keywords: query,
        "itemFilter(0).name": "CompletedWithin",
        "itemFilter(0).value": "90",
        "itemFilter(1).name": "SoldItemsOnly",
        "itemFilter(1).value": "true",
      }),
    });

    const searchResult = response.data.findCompletedItemsResponse?.[0];
    const items: eBayItem[] =
      searchResult?.searchResult?.[0]?.item?.map((item: any) => ({
        itemId: item.itemId?.[0],
        title: item.title?.[0],
        price: parseFloat(item.sellingStatus?.[0]?.currentPrice?.[0]?.__value__) || 0,
        currency: item.sellingStatus?.[0]?.currentPrice?.[0]?.["@currencyId"] || "USD",
        condition: item.condition?.[0]?.conditionDisplayName,
        listingType: item.listingInfo?.[0]?.listingType?.[0],
        soldDate: item.listingInfo?.[0]?.endTime?.[0],
        imageUrl: item.galleryURL?.[0],
        listingUrl: item.viewItemURL?.[0],
      })) || [];

    const avgPrice =
      items.length > 0
        ? items.reduce((sum, item) => sum + item.price, 0) / items.length
        : 0;

    return {
      items,
      total: searchResult?.paginationOutput?.[0]?.totalEntries?.[0] || items.length,
      avgPrice,
    };
  } catch (error) {
    console.error("eBay completed search error:", error);
    return { items: [], total: 0, avgPrice: 0 };
  }
}

/**
 * Calculate similarity score between two listings
 */
export function calculateSimilarity(
  sourceTitle: string,
  ebayTitle: string
): number {
  const normalize = (str: string) =>
    str
      .toLowerCase()
      .replace(/[^\w\s]/g, "")
      .split(/\s+/)
      .filter((w) => w.length > 2);

  const sourceWords = new Set(normalize(sourceTitle));
  const ebayWords = normalize(ebayTitle);

  const matches = ebayWords.filter((w) => sourceWords.has(w)).length;
  const total = Math.max(sourceWords.size, ebayWords.length);

  return total > 0 ? Math.round((matches / total) * 100) : 0;
}
