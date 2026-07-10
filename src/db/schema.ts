import { pgTable, serial, text, decimal, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";

// Source platforms where deals are found
export const platforms = pgTable("platforms", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(), // e.g., "Facebook Marketplace", "Craigslist", "OfferUp"
  url: text("url"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// Deals found by the user (manual entry since scraping is against ToS)
export const deals = pgTable("deals", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").default("USD"),
  platformId: integer("platform_id").references(() => platforms.id),
  listingUrl: text("listing_url"),
  imageUrl: text("image_url"),
  location: text("location"),
  category: text("category"), // e.g., "antiques", "video games"
  condition: text("condition"), // e.g., "new", "used", "refurbished"
  sellerNotes: text("seller_notes"),
  isCollected: boolean("is_collected").default(false),
  collectedDate: timestamp("collected_date"),
  collectedPrice: decimal("collected_price", { precision: 10, scale: 2 }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// eBay API configuration
export const ebayConfig = pgTable("ebay_config", {
  id: serial("id").primaryKey(),
  appId: text("app_id").notNull(),
  certId: text("cert_id").notNull(),
  devId: text("dev_id"),
  authToken: text("auth_token"),
  oauthToken: text("oauth_token"),
  tokenExpiry: timestamp("token_expiry"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// eBay comparable listings for price analysis
export const ebayComparisons = pgTable("ebay_comparisons", {
  id: serial("id").primaryKey(),
  dealId: integer("deal_id").notNull().references(() => deals.id),
  ebayItemId: text("ebay_item_id").notNull(),
  title: text("title").notNull(),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  shippingCost: decimal("shipping_cost", { precision: 10, scale: 2 }).default("0"),
  condition: text("condition"),
  listingType: text("listing_type"), // "auction", "fixed_price"
  soldDate: timestamp("sold_date"),
  listingUrl: text("listing_url"),
  imageUrl: text("image_url"),
  similarityScore: decimal("similarity_score", { precision: 5, scale: 2 }), // 0-100
  createdAt: timestamp("created_at").defaultNow(),
});

// Fee calculations for different platforms
export const feeStructures = pgTable("fee_structures", {
  id: serial("id").primaryKey(),
  platformName: text("platform_name").notNull(), // "eBay", "Mercari", etc.
  category: text("category"), // null = default for platform
  finalValueFeePercent: decimal("final_value_fee_percent", { precision: 5, scale: 2 }).notNull(),
  insertionFee: decimal("insertion_fee", { precision: 10, scale: 2 }).default("0"),
  paymentProcessingPercent: decimal("payment_processing_percent", { precision: 5, scale: 2 }).default("2.9"),
  paymentProcessingFixed: decimal("payment_processing_fixed", { precision: 10, scale: 2 }).default("0.30"),
  shippingPercent: decimal("shipping_percent", { precision: 5, scale: 2 }).default("0"),
  isActive: boolean("is_active").default(true),
});

// Profit analysis results
export const profitAnalyses = pgTable("profit_analyses", {
  id: serial("id").primaryKey(),
  dealId: integer("deal_id").notNull().references(() => deals.id),
  sourcePrice: decimal("source_price", { precision: 10, scale: 2 }).notNull(),
  avgEbayPrice: decimal("avg_ebay_price", { precision: 10, scale: 2 }),
  ebayFees: decimal("ebay_fees", { precision: 10, scale: 2 }),
  shippingCost: decimal("shipping_cost", { precision: 10, scale: 2 }),
  otherCosts: decimal("other_costs", { precision: 10, scale: 2 }).default("0"),
  netProfit: decimal("net_profit", { precision: 10, scale: 2 }),
  profitMarginPercent: decimal("profit_margin_percent", { precision: 5, scale: 2 }),
  roiPercent: decimal("roi_percent", { precision: 5, scale: 2 }),
  isProfitable: boolean("is_profitable").default(false),
  profitThreshold: decimal("profit_threshold", { precision: 5, scale: 2 }).default("30"), // 30% threshold
  analysisNotes: text("analysis_notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Alert configurations
export const alertConfigs = pgTable("alert_configs", {
  id: serial("id").primaryKey(),
  userId: text("user_id"), // For multi-user support
  emailEnabled: boolean("email_enabled").default(false),
  emailAddress: text("email_address"),
  webhookEnabled: boolean("webhook_enabled").default(false),
  webhookUrl: text("webhook_url"),
  smsEnabled: boolean("sms_enabled").default(false),
  phoneNumber: text("phone_number"),
  minProfitPercent: decimal("min_profit_percent", { precision: 5, scale: 2 }).default("30"),
  minProfitAmount: decimal("min_profit_amount", { precision: 10, scale: 2 }).default("10"),
  categories: jsonb("categories"), // ["antiques", "video games"]
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Sent alerts log
export const sentAlerts = pgTable("sent_alerts", {
  id: serial("id").primaryKey(),
  alertConfigId: integer("alert_config_id").references(() => alertConfigs.id),
  dealId: integer("deal_id").references(() => deals.id),
  profitAnalysisId: integer("profit_analysis_id").references(() => profitAnalyses.id),
  method: text("method").notNull(), // "email", "webhook", "sms"
  status: text("status").notNull(), // "sent", "failed", "pending"
  errorMessage: text("error_message"),
  sentAt: timestamp("sent_at").defaultNow(),
});

// Search history for tracking what's been compared
export const searchHistory = pgTable("search_history", {
  id: serial("id").primaryKey(),
  dealId: integer("deal_id").references(() => deals.id),
  searchQuery: text("search_query").notNull(),
  platform: text("platform").notNull(), // "eBay"
  resultsCount: integer("results_count").default(0),
  avgPrice: decimal("avg_price", { precision: 10, scale: 2 }),
  searchedAt: timestamp("searched_at").defaultNow(),
});
