import { db } from "@/db";
import { platforms, feeStructures, alertConfigs } from "@/db/schema";

async function seed() {
  console.log("🌱 Seeding database...");

  // Insert default platforms
  const platformData = [
    { name: "Facebook Marketplace", url: "https://facebook.com/marketplace" },
    { name: "Craigslist", url: "https://craigslist.org" },
    { name: "OfferUp", url: "https://offerup.com" },
    { name: "Mercari", url: "https://mercari.com" },
    { name: "eBay", url: "https://ebay.com" },
    { name: "Etsy", url: "https://etsy.com" },
    { name: "Poshmark", url: "https://poshmark.com" },
    { name: "Local Garage Sale", url: null },
  ];

  console.log("📦 Inserting platforms...");
  for (const platform of platformData) {
    await db.insert(platforms).values(platform).onConflictDoNothing();
  }

  // Insert default fee structures
  const feeData = [
    {
      platformName: "eBay",
      category: null,
      finalValueFeePercent: "12.9",
      insertionFee: "0",
      paymentProcessingPercent: "2.9",
      paymentProcessingFixed: "0.30",
      shippingPercent: "0",
    },
    {
      platformName: "eBay",
      category: "video games",
      finalValueFeePercent: "12.9",
      insertionFee: "0",
      paymentProcessingPercent: "2.9",
      paymentProcessingFixed: "0.30",
      shippingPercent: "0",
    },
    {
      platformName: "eBay",
      category: "antiques",
      finalValueFeePercent: "12.9",
      insertionFee: "0",
      paymentProcessingPercent: "2.9",
      paymentProcessingFixed: "0.30",
      shippingPercent: "0",
    },
    {
      platformName: "Mercari",
      category: null,
      finalValueFeePercent: "10.0",
      insertionFee: "0",
      paymentProcessingPercent: "2.9",
      paymentProcessingFixed: "0.30",
      shippingPercent: "0",
    },
    {
      platformName: "Poshmark",
      category: null,
      finalValueFeePercent: "20.0",
      insertionFee: "0",
      paymentProcessingPercent: "0",
      paymentProcessingFixed: "0",
      shippingPercent: "0",
    },
  ];

  console.log("💰 Inserting fee structures...");
  for (const fee of feeData) {
    await db.insert(feeStructures).values(fee).onConflictDoNothing();
  }

  console.log("✅ Seeding complete!");
}

// Run seed if called directly
if (require.main === module) {
  seed()
    .catch(console.error)
    .finally(() => process.exit(0));
}

export default seed;
