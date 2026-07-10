# 🎯 Arbitrage Tracker - Valuation & ROI Dashboard

A TOS-compliant arbitrage tracking system with automated valuation, ROI tracking, and multi-platform price comparison.

## ✨ Features

### 📊 Analytics Dashboard
- **Real-time metrics**: Total deals, profitable opportunities, average margins
- **Category analysis**: Break down deals and profits by category
- **Top opportunities**: See your most profitable finds at a glance
- **Search activity**: Track which platforms you're searching most

### 💎 AI-Powered Valuation
- **Multi-platform analysis**: eBay sold listings, Etsy active listings
- **Price distribution**: Min, Q1, Median, Q3, Max pricing
- **Market insights**: Demand level, competition analysis
- **Optimal pricing**: Fast sale vs. max profit strategies
- **Confidence scoring**: Know how reliable the valuation is

### 💰 ROI Tracker
- **Profit calculator**: Track actual returns on sold items
- **Fee estimation**: Automatic calculation of platform fees
- **Performance metrics**: ROI%, profit margin, days to sell

### 🔔 Smart Alerts
- **Email notifications**: Get alerted when profitable deals are found
- **Webhook support**: Integrate with Slack, Discord, etc.
- **SMS alerts**: Via Twilio integration
- **Customizable thresholds**: Set your minimum profit requirements

## 🔗 Platform API Integrations

### ✅ Fully Supported (Automated)

| Platform | API Status | Data Available | Setup Required |
|----------|-----------|----------------|----------------|
| **eBay** | ✅ Official API | Sold listings, active listings, categories | eBay Developer Account |
| **Etsy** | ✅ Official API | Active listings, shop data | Etsy API Key |

### ⚠️ Manual Entry (ToS Compliance)

| Platform | API Status | Reason |
|----------|-----------|--------|
| Facebook Marketplace | ❌ No API | ToS prohibits automated access |
| Craigslist | ❌ No API | ToS prohibits automated access |
| Mercari | ❌ No Public API | Limited API access |
| Poshmark | ❌ No Public API | Limited API access |
| OfferUp | ❌ No API | No public API |

**Note**: For platforms without APIs, use manual entry. This is the approach professional resellers use - browse deals manually, then use this tool to analyze profitability.

## 🚀 Getting Started

### 1. Environment Setup

Create or update your `.env` file:

```env
# Database (already configured)
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db

# eBay API (Required for valuations)
# Get at: https://developer.ebay.com/
EBAY_APP_ID=your_ebay_app_id
EBAY_APP_SECRET=your_ebay_app_secret

# Etsy API (Optional for additional data)
# Get at: https://www.etsy.com/developers
ETSY_API_KEY=your_etsy_api_key

# Email Alerts (Optional)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
SMTP_FROM=your_email@gmail.com

# SMS Alerts via Twilio (Optional)
TWILIO_ACCOUNT_SID=your_twilio_sid
TWILIO_AUTH_TOKEN=your_twilio_token
TWILIO_PHONE_NUMBER=+1234567890
```

### 2. Get eBay API Credentials

1. Go to [eBay Developers Program](https://developer.ebay.com/)
2. Sign up for a developer account
3. Create a new application
4. Copy your **App ID (Client ID)** and **App Secret (Client Secret)**
5. Add to `.env` file

### 3. Get Etsy API Credentials (Optional)

1. Go to [Etsy Developers](https://www.etsy.com/developers)
2. Create an app
3. Copy your **API Key**
4. Add to `.env` file

### 4. Run the Application

```bash
# Install dependencies
npm install

# Push database schema
npx drizzle-kit push

# Seed initial data
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db npx tsx src/db/seed.ts

# Start development server
npm run dev
```

## 📖 How to Use

### Finding Profitable Deals

1. **Browse platforms manually** (Facebook Marketplace, Craigslist, etc.)
2. **Add deal to tracker** with price and details
3. **Click "Compare"** to analyze against eBay sold listings
4. **Review profit calculation** with automatic fee deduction
5. **Get alerts** when margin exceeds your threshold (default 30%)

### Using the Valuation Tool

1. Go to **Dashboard → Valuation**
2. Enter item name/description
3. Select category for better accuracy
4. (Optional) Enter your cost for profit analysis
5. Choose pricing goal (fast sale, balanced, max profit)
6. **Get comprehensive valuation** with:
   - Recommended price
   - Price distribution chart
   - Market demand/competition analysis
   - Optimal pricing strategy

### Tracking ROI

1. Mark deals as "collected" when purchased
2. Enter actual purchase price
3. When sold, enter sale price and fees
4. View ROI metrics in dashboard

## 📊 Valuation Algorithm

The valuation engine combines data from multiple sources:

### Confidence Scoring
- **50+ samples**: 95% confidence
- **25-49 samples**: 80% confidence
- **10-24 samples**: 60% confidence
- **5-9 samples**: 40% confidence
- **1-4 samples**: 20% confidence

### Price Recommendations
- **Fast Sale**: 5% below 25th percentile (3-5 days)
- **Balanced**: Median price (10-14 days)
- **Max Profit**: 5% above 75th percentile (30-45 days)

### Market Insights
- **Demand**: Based on total sample size across platforms
- **Competition**: Based on price variance (coefficient of variation)

## 🎯 Profit Calculation

```
Net Profit = Sale Price - Source Cost - Platform Fees - Payment Fees - Shipping

Platform Fees (eBay example):
- Final Value Fee: 12.9% of sale price
- Payment Processing: 2.9% + $0.30
- Insertion Fee: $0 (first 250 listings/month)

Profit Margin = (Net Profit / Sale Price) × 100
ROI = (Net Profit / Source Cost) × 100
```

## 📁 Project Structure

```
src/
├── app/
│   ├── api/
│   │   ├── deals/          # Deal CRUD operations
│   │   ├── ebay/           # eBay comparison API
│   │   ├── valuation/      # Multi-platform valuation
│   │   ├── analytics/      # Dashboard analytics
│   │   ├── alerts/         # Alert management
│   │   └── platforms/      # Platform management
│   ├── dashboard/          # Analytics dashboard
│   └── page.tsx            # Main deals page
├── db/
│   ├── schema.ts           # Database schema
│   └── seed.ts             # Initial data seeding
└── lib/
    ├── ebay-api.ts         # eBay API integration
    ├── etsy-api.ts         # Etsy API integration
    ├── mercari-api.ts      # Mercari placeholder
    ├── valuation-engine.ts # Valuation algorithms
    ├── profit-calculator.ts # Profit calculations
    └── alert-service.ts    # Alert delivery
```

## 🔒 Legal & Compliance

This tool is designed to be **100% Terms of Service compliant**:

- ✅ Uses official APIs where available (eBay, Etsy)
- ✅ Manual entry for platforms without APIs
- ✅ No automated scraping of prohibited platforms
- ✅ Respects rate limits and API terms
- ✅ Professional reseller best practices

**Why manual entry?**
Professional arbitrage resellers use this exact approach. Manual entry ensures:
- You verify deal quality before tracking
- No risk of IP bans or legal issues
- Sustainable long-term business practice
- Better deal selection (AI can't replace human judgment)

## 🚧 Future Enhancements

- [ ] StockX API integration (sneakers/collectibles)
- [ ] GOAT API integration (sneakers)
- [ ] Grailed API integration (clothing)
- [ ] Browser extension for quick deal capture
- [ ] Mobile app for on-the-go tracking
- [ ] Machine learning price predictions
- [ ] Inventory management
- [ ] Tax reporting exports

## 📝 License

MIT License - See LICENSE file for details.

## 🤝 Support

For issues or questions, please open an issue on GitHub.

---

**Built with**: Next.js 16, PostgreSQL, Drizzle ORM, TypeScript, Tailwind CSS, Recharts
