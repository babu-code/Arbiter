"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Target,
  Package,
  Search,
  Bell,
  Settings,
  Plus,
  ExternalLink,
  ClipboardList,
  CheckCircle2,
  XCircle,
  BarChart3,
  DollarSign,
  Info,
  Link2,
  Loader2,
  Radar,
} from "lucide-react";

interface Deal {
  id: number;
  title: string;
  description?: string;
  price: string;
  platformId?: number;
  listingUrl?: string;
  imageUrl?: string;
  location?: string;
  category?: string;
  condition?: string;
  sellerNotes?: string;
  isCollected: boolean;
  createdAt: string;
}

interface Platform {
  id: number;
  name: string;
  url?: string;
}

interface ProfitAnalysis {
  id: number;
  dealId: number;
  sourcePrice: string;
  avgEbayPrice: string;
  ebayFees: string;
  netProfit: string;
  profitMarginPercent: string;
  roiPercent: string;
  isProfitable: boolean;
}

interface AlertConfig {
  id: number;
  emailEnabled: boolean;
  emailAddress?: string;
  webhookEnabled: boolean;
  webhookUrl?: string;
  minProfitPercent: string;
  minProfitAmount: string;
  isActive: boolean;
}

const inputClass =
  "w-full px-4 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] text-slate-200 placeholder-slate-500 focus:border-[#3B82F6]/60";

const labelClass = "block text-sm font-medium text-slate-400 mb-2";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<"deals" | "compare" | "alerts" | "settings">("deals");
  const [deals, setDeals] = useState<Deal[]>([]);
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [alertConfigs, setAlertConfigs] = useState<AlertConfig[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // New deal form state
  const [newDeal, setNewDeal] = useState({
    title: "",
    description: "",
    price: "",
    platformId: "",
    listingUrl: "",
    location: "",
    category: "",
    condition: "used",
    sellerNotes: "",
  });

  // Alert config form state
  const [newAlertConfig, setNewAlertConfig] = useState({
    emailEnabled: false,
    emailAddress: "",
    webhookEnabled: false,
    webhookUrl: "",
    minProfitPercent: "30",
    minProfitAmount: "10",
  });

  // Selected deal for comparison
  const [selectedDealId, setSelectedDealId] = useState<number | null>(null);
  const [comparisonResult, setComparisonResult] = useState<any>(null);
  const [comparing, setComparing] = useState(false);

  // Auto-scan state
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<{
    imported: number;
    scanned: number;
    skipped: number;
    message: string;
  } | null>(null);
  const [hasAutoScanned, setHasAutoScanned] = useState(false);

  // Fetch data
  const fetchData = useCallback(async () => {
    try {
      const [dealsRes, platformsRes, alertsRes] = await Promise.all([
        fetch("/api/deals"),
        fetch("/api/platforms"),
        fetch("/api/alerts"),
      ]);

      const dealsData = await dealsRes.json();
      const platformsData = await platformsRes.json();
      const alertsData = await alertsRes.json();

      if (dealsData.success) setDeals(dealsData.data);
      if (platformsData.success) setPlatforms(platformsData.data);
      if (alertsData.success) setAlertConfigs(alertsData.data);
    } catch (err) {
      setError("Failed to fetch data");
      console.error(err);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Auto-scan for profitable deals on load
  const handleScan = useCallback(async () => {
    setScanning(true);
    setError(null);

    try {
      const res = await fetch("/api/deals/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      const data = await res.json();
      if (data.success) {
        setScanResult({
          imported: data.data.imported.length,
          scanned: data.data.scanned,
          skipped: data.data.skipped,
          message: data.message,
        });
        if (data.data.imported.length > 0) {
          fetchData();
        }
      } else {
        setError(data.error || "Failed to scan for deals");
      }
    } catch (err) {
      setError("Failed to scan for deals");
      console.error(err);
    } finally {
      setScanning(false);
    }
  }, [fetchData]);

  useEffect(() => {
    if (!hasAutoScanned) {
      setHasAutoScanned(true);
      handleScan();
    }
  }, [hasAutoScanned, handleScan]);

  // Create deal
  const handleCreateDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/deals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newDeal,
          price: parseFloat(newDeal.price).toString(),
          platformId: newDeal.platformId ? parseInt(newDeal.platformId) : null,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setNewDeal({
          title: "",
          description: "",
          price: "",
          platformId: "",
          listingUrl: "",
          location: "",
          category: "",
          condition: "used",
          sellerNotes: "",
        });
        fetchData();
        setActiveTab("deals");
      } else {
        setError(data.error || "Failed to create deal");
      }
    } catch (err) {
      setError("Failed to create deal");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Compare deal with eBay
  const handleCompare = async () => {
    if (!selectedDealId) return;

    setComparing(true);
    setError(null);

    try {
      const res = await fetch("/api/ebay/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dealId: selectedDealId }),
      });

      const data = await res.json();
      if (data.success) {
        setComparisonResult(data.data);
      } else {
        setError(data.error || "Failed to compare deal");
      }
    } catch (err) {
      setError("Failed to compare deal");
      console.error(err);
    } finally {
      setComparing(false);
    }
  };

  // Create alert config
  const handleCreateAlertConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newAlertConfig),
      });

      const data = await res.json();
      if (data.success) {
        setNewAlertConfig({
          emailEnabled: false,
          emailAddress: "",
          webhookEnabled: false,
          webhookUrl: "",
          minProfitPercent: "30",
          minProfitAmount: "10",
        });
        fetchData();
      } else {
        setError(data.error || "Failed to create alert config");
      }
    } catch (err) {
      setError("Failed to create alert config");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Get profit badge color
  const getProfitBadgeColor = (isProfitable: boolean, margin?: number) => {
    if (!isProfitable) return "bg-[#EF4444]/15 text-[#EF4444]";
    if ((margin || 0) >= 50) return "bg-[#10B981]/15 text-[#10B981]";
    if ((margin || 0) >= 30) return "bg-[#F59E0B]/15 text-[#F59E0B]";
    return "bg-[#F59E0B]/15 text-[#F59E0B]";
  };

  return (
    <div className="min-h-screen bg-[#0F1115]">
      {/* Header */}
      <header className="glass-strong sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#3B82F6]/15 text-[#3B82F6]">
                <Target className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-white">
                  Arbitrage Tracker
                </h1>
                <p className="text-sm text-slate-400 mt-0.5">
                  Find profitable resale opportunities
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="px-3 py-1.5 rounded-full bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/20 font-medium">
                {deals.length} Deals Tracked
              </span>
              <span className="px-3 py-1.5 rounded-full bg-[#3B82F6]/10 text-[#3B82F6] border border-[#3B82F6]/20 font-medium">
                {alertConfigs.length} Alert Configs
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="border-b border-white/[0.06] bg-[#16181D]/60">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex gap-1">
            {[
              { id: "deals", label: "Deals", icon: Package },
              { id: "compare", label: "Compare", icon: Search },
              { id: "alerts", label: "Alerts", icon: Bell },
              { id: "settings", label: "Settings", icon: Settings },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-2 px-4 py-3.5 text-sm font-medium border-b-2 ${
                    activeTab === tab.id
                      ? "border-[#3B82F6] text-[#3B82F6]"
                      : "border-transparent text-slate-500 hover:text-slate-300"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-10">
        {error && (
          <div className="mb-8 flex items-center gap-3 p-4 rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/25 text-[#EF4444]">
            <XCircle className="h-5 w-5 shrink-0" />
            {error}
          </div>
        )}

        {/* Deals Tab */}
        {activeTab === "deals" && (
          <div className="grid lg:grid-cols-3 gap-8 animate-fade-in">
            {/* New Deal Form */}
            <div className="lg:col-span-1">
              <div className="glass rounded-2xl p-6">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-white mb-6">
                  <Plus className="h-5 w-5 text-[#3B82F6]" />
                  Add New Deal
                </h2>
                <form onSubmit={handleCreateDeal} className="space-y-4">
                  <div>
                    <label className={labelClass}>Title *</label>
                    <input
                      type="text"
                      required
                      value={newDeal.title}
                      onChange={(e) => setNewDeal({ ...newDeal, title: e.target.value })}
                      className={inputClass}
                      placeholder="e.g., Vintage Nintendo Game"
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Price *</label>
                    <input
                      type="number"
                      required
                      step="0.01"
                      value={newDeal.price}
                      onChange={(e) => setNewDeal({ ...newDeal, price: e.target.value })}
                      className={inputClass}
                      placeholder="0.00"
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Category</label>
                    <select
                      value={newDeal.category}
                      onChange={(e) => setNewDeal({ ...newDeal, category: e.target.value })}
                      className={inputClass}
                    >
                      <option value="">Select category</option>
                      <option value="antiques">Antiques</option>
                      <option value="video games">Video Games</option>
                      <option value="electronics">Electronics</option>
                      <option value="collectibles">Collectibles</option>
                      <option value="clothing">Clothing</option>
                      <option value="home">Home & Garden</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className={labelClass}>Platform</label>
                    <select
                      value={newDeal.platformId}
                      onChange={(e) => setNewDeal({ ...newDeal, platformId: e.target.value })}
                      className={inputClass}
                    >
                      <option value="">Select platform</option>
                      {platforms.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={labelClass}>Listing URL</label>
                    <input
                      type="url"
                      value={newDeal.listingUrl}
                      onChange={(e) => setNewDeal({ ...newDeal, listingUrl: e.target.value })}
                      className={inputClass}
                      placeholder="https://..."
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Condition</label>
                    <select
                      value={newDeal.condition}
                      onChange={(e) => setNewDeal({ ...newDeal, condition: e.target.value })}
                      className={inputClass}
                    >
                      <option value="new">New</option>
                      <option value="used">Used</option>
                      <option value="refurbished">Refurbished</option>
                      <option value="for parts">For Parts</option>
                    </select>
                  </div>

                  <div>
                    <label className={labelClass}>Description</label>
                    <textarea
                      value={newDeal.description}
                      onChange={(e) => setNewDeal({ ...newDeal, description: e.target.value })}
                      className={inputClass}
                      rows={3}
                      placeholder="Additional details..."
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-[#3B82F6] text-white font-medium rounded-xl hover:bg-[#2563EB] shadow-lg shadow-[#3B82F6]/20 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Adding...
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4" />
                        Add Deal
                      </>
                    )}
                  </button>
                </form>
              </div>
            </div>

            {/* Deals List */}
            <div className="lg:col-span-2">
              <div className="glass rounded-2xl overflow-hidden">
                <div className="p-6 border-b border-white/[0.06] flex items-center justify-between gap-4">
                  <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
                    <ClipboardList className="h-5 w-5 text-[#3B82F6]" />
                    Tracked Deals
                  </h2>
                  <button
                    onClick={handleScan}
                    disabled={scanning}
                    className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-xl bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/20 hover:bg-[#10B981]/20 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {scanning ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Scanning eBay...
                      </>
                    ) : (
                      <>
                        <Radar className="h-4 w-4" />
                        Scan for Deals
                      </>
                    )}
                  </button>
                </div>

                {(scanning || scanResult) && (
                  <div
                    className={`px-6 py-4 border-b border-white/[0.06] ${
                      scanning
                        ? "bg-[#3B82F6]/[0.06] text-[#60A5FA]"
                        : scanResult && scanResult.imported > 0
                          ? "bg-[#10B981]/[0.06] text-[#10B981]"
                          : "bg-white/[0.03] text-slate-400"
                    }`}
                  >
                    {scanning ? (
                      <p className="text-sm flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Searching eBay for active listings below sold prices...
                      </p>
                    ) : scanResult ? (
                      <p className="text-sm">
                        {scanResult.message}
                        {scanResult.scanned > 0 && (
                          <span className="text-slate-500">
                            {" "}
                            ({scanResult.scanned} listings checked
                            {scanResult.skipped > 0 && `, ${scanResult.skipped} skipped`})
                          </span>
                        )}
                      </p>
                    ) : null}
                  </div>
                )}
                <div className="divide-y divide-white/[0.06]">
                  {deals.length === 0 ? (
                    <div className="p-12 text-center text-slate-500">
                      <Package className="h-10 w-10 mx-auto mb-4 opacity-40" />
                      <p className="text-lg text-slate-400">
                        {scanning ? "Scanning for profitable deals..." : "No deals yet"}
                      </p>
                      <p className="text-sm mt-1">
                        {scanning
                          ? "Checking eBay active listings against sold prices"
                          : "Add a deal manually or click Scan for Deals"}
                      </p>
                    </div>
                  ) : (
                    deals.map((deal) => (
                      <div key={deal.id} className="p-5 hover:bg-white/[0.03] transition-colors">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-medium text-white">{deal.title}</h3>
                              {deal.sellerNotes?.startsWith("Auto-discovered") && (
                                <span className="px-2 py-0.5 text-xs rounded-md bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/20">
                                  Auto
                                </span>
                              )}
                              {deal.category && (
                                <span className="px-2 py-0.5 text-xs rounded-md bg-white/[0.06] text-slate-400 border border-white/[0.06]">
                                  {deal.category}
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-slate-500 mt-1.5">
                              <span className="text-[#10B981] font-medium">
                                ${parseFloat(deal.price).toFixed(2)}
                              </span>
                              {" "}• {deal.condition}
                              {deal.location && ` • ${deal.location}`}
                            </p>
                            {deal.listingUrl && (
                              <a
                                href={deal.listingUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-sm text-[#3B82F6] hover:text-[#60A5FA] mt-2"
                              >
                                View Listing
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => {
                                setSelectedDealId(deal.id);
                                setActiveTab("compare");
                              }}
                              className="flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-xl bg-[#3B82F6]/10 text-[#3B82F6] border border-[#3B82F6]/20 hover:bg-[#3B82F6]/20"
                            >
                              <Search className="h-3.5 w-3.5" />
                              Compare
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Compare Tab */}
        {activeTab === "compare" && (
          <div className="max-w-4xl mx-auto animate-fade-in">
            <div className="glass rounded-2xl p-6 mb-8">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-white mb-2">
                <Search className="h-5 w-5 text-[#3B82F6]" />
                Compare with eBay
              </h2>
              <p className="text-slate-400 mb-6">
                Select a deal to compare with eBay sold listings and calculate potential profit.
              </p>

              <div className="flex gap-4 items-center">
                <select
                  value={selectedDealId || ""}
                  onChange={(e) => {
                    setSelectedDealId(parseInt(e.target.value) || null);
                    setComparisonResult(null);
                  }}
                  className={`flex-1 ${inputClass}`}
                >
                  <option value="">Select a deal...</option>
                  {deals.map((deal) => (
                    <option key={deal.id} value={deal.id}>
                      {deal.title} - ${parseFloat(deal.price).toFixed(2)}
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleCompare}
                  disabled={!selectedDealId || comparing}
                  className="flex items-center gap-2 px-6 py-2.5 bg-[#3B82F6] text-white font-medium rounded-xl hover:bg-[#2563EB] shadow-lg shadow-[#3B82F6]/20 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {comparing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Comparing...
                    </>
                  ) : (
                    <>
                      <Search className="h-4 w-4" />
                      Compare
                    </>
                  )}
                </button>
              </div>
            </div>

            {comparisonResult && (
              <div className="space-y-8">
                {/* Profit Summary */}
                <div
                  className={`rounded-2xl p-6 border ${
                    comparisonResult.isProfitable
                      ? "bg-[#10B981]/[0.06] border-[#10B981]/25"
                      : "bg-[#EF4444]/[0.06] border-[#EF4444]/25"
                  }`}
                >
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="flex items-center gap-2 text-xl font-semibold text-white">
                      {comparisonResult.isProfitable ? (
                        <>
                          <CheckCircle2 className="h-6 w-6 text-[#10B981]" />
                          Profitable!
                        </>
                      ) : (
                        <>
                          <XCircle className="h-6 w-6 text-[#EF4444]" />
                          Not Profitable
                        </>
                      )}
                    </h3>
                    <span
                      className={`px-4 py-2 rounded-full font-semibold ${getProfitBadgeColor(
                        comparisonResult.isProfitable,
                        parseFloat(comparisonResult.profitMargin)
                      )}`}
                    >
                      {parseFloat(comparisonResult.profitMargin).toFixed(1)}% Margin
                    </span>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="glass rounded-xl p-4">
                      <p className="text-sm text-slate-400">Source Price</p>
                      <p className="text-2xl font-semibold text-white mt-1">
                        ${parseFloat(comparisonResult.deal.price).toFixed(2)}
                      </p>
                    </div>
                    <div className="glass rounded-xl p-4">
                      <p className="text-sm text-slate-400">Avg eBay Price</p>
                      <p className="text-2xl font-semibold text-white mt-1">
                        ${parseFloat(comparisonResult.ebayResults.avgPrice || 0).toFixed(2)}
                      </p>
                    </div>
                    <div className="glass rounded-xl p-4">
                      <p className="text-sm text-slate-400">Net Profit</p>
                      <p
                        className={`text-2xl font-semibold mt-1 ${
                          parseFloat(comparisonResult.netProfit) >= 0
                            ? "text-[#10B981]"
                            : "text-[#EF4444]"
                        }`}
                      >
                        ${parseFloat(comparisonResult.netProfit).toFixed(2)}
                      </p>
                    </div>
                    <div className="glass rounded-xl p-4">
                      <p className="text-sm text-slate-400">ROI</p>
                      <p className="text-2xl font-semibold text-white mt-1">
                        {parseFloat(comparisonResult.profitAnalysis.roiPercent).toFixed(1)}%
                      </p>
                    </div>
                  </div>
                </div>

                {/* eBay Results */}
                {comparisonResult.ebayResults.items && comparisonResult.ebayResults.items.length > 0 && (
                  <div className="glass rounded-2xl p-6">
                    <h3 className="flex items-center gap-2 text-lg font-semibold text-white mb-6">
                      <BarChart3 className="h-5 w-5 text-[#3B82F6]" />
                      Comparable eBay Listings ({comparisonResult.ebayResults.total} found)
                    </h3>
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {comparisonResult.ebayResults.items.slice(0, 9).map((item: any, idx: number) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 hover:border-[#3B82F6]/30 hover:bg-white/[0.04] transition-colors"
                        >
                          {item.imageUrl && (
                            <img
                              src={item.imageUrl}
                              alt={item.title}
                              className="w-full h-32 object-cover rounded-lg mb-3"
                            />
                          )}
                          <h4 className="font-medium text-slate-200 text-sm line-clamp-2">
                            {item.title}
                          </h4>
                          <p className="text-lg font-semibold text-[#10B981] mt-2">
                            ${parseFloat(item.price).toFixed(2)}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">
                            {item.condition} • {item.listingType}
                          </p>
                          {item.listingUrl && (
                            <a
                              href={item.listingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-[#3B82F6] hover:text-[#60A5FA] mt-2"
                            >
                              View on eBay
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Fee Breakdown */}
                <div className="glass rounded-2xl p-6">
                  <h3 className="flex items-center gap-2 text-lg font-semibold text-white mb-6">
                    <DollarSign className="h-5 w-5 text-[#10B981]" />
                    Fee Breakdown
                  </h3>
                  <div className="space-y-1">
                    <div className="flex justify-between py-3 border-b border-white/[0.06]">
                      <span className="text-slate-400">Final Value Fee (12.9%)</span>
                      <span className="font-medium text-[#EF4444]">
                        -${parseFloat(comparisonResult.profitAnalysis.ebayFees).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between py-3 border-b border-white/[0.06]">
                      <span className="text-slate-400">Payment Processing (2.9% + $0.30)</span>
                      <span className="font-medium text-slate-300">Included above</span>
                    </div>
                    <div className="flex justify-between py-3 border-b border-white/[0.06]">
                      <span className="text-slate-400">Shipping Cost</span>
                      <span className="font-medium text-slate-300">$0.00 (estimate)</span>
                    </div>
                    <div className="flex justify-between items-center py-3.5 px-4 rounded-xl bg-white/[0.04] mt-3">
                      <span className="font-semibold text-white">Total Fees</span>
                      <span className="font-semibold text-[#EF4444]">
                        -${parseFloat(comparisonResult.profitAnalysis.ebayFees).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {!comparisonResult && (
              <div className="text-center py-16 text-slate-500">
                <Search className="h-12 w-12 mx-auto mb-4 opacity-30" />
                <p className="text-lg text-slate-400">
                  Select a deal and click Compare to see profit analysis
                </p>
              </div>
            )}
          </div>
        )}

        {/* Alerts Tab */}
        {activeTab === "alerts" && (
          <div className="grid lg:grid-cols-2 gap-8 animate-fade-in">
            {/* Alert Config Form */}
            <div>
              <div className="glass rounded-2xl p-6">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-white mb-6">
                  <Bell className="h-5 w-5 text-[#F59E0B]" />
                  Create Alert
                </h2>
                <form onSubmit={handleCreateAlertConfig} className="space-y-4">
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      id="emailEnabled"
                      checked={newAlertConfig.emailEnabled}
                      onChange={(e) =>
                        setNewAlertConfig({ ...newAlertConfig, emailEnabled: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#3B82F6] rounded"
                    />
                    <label htmlFor="emailEnabled" className="text-sm font-medium text-slate-300">
                      Email Alerts
                    </label>
                  </div>

                  {newAlertConfig.emailEnabled && (
                    <div>
                      <label className={labelClass}>Email Address</label>
                      <input
                        type="email"
                        value={newAlertConfig.emailAddress}
                        onChange={(e) =>
                          setNewAlertConfig({ ...newAlertConfig, emailAddress: e.target.value })
                        }
                        className={inputClass}
                        placeholder="you@example.com"
                      />
                    </div>
                  )}

                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      id="webhookEnabled"
                      checked={newAlertConfig.webhookEnabled}
                      onChange={(e) =>
                        setNewAlertConfig({ ...newAlertConfig, webhookEnabled: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#3B82F6] rounded"
                    />
                    <label htmlFor="webhookEnabled" className="text-sm font-medium text-slate-300">
                      Webhook Alerts
                    </label>
                  </div>

                  {newAlertConfig.webhookEnabled && (
                    <div>
                      <label className={labelClass}>Webhook URL</label>
                      <input
                        type="url"
                        value={newAlertConfig.webhookUrl}
                        onChange={(e) =>
                          setNewAlertConfig({ ...newAlertConfig, webhookUrl: e.target.value })
                        }
                        className={inputClass}
                        placeholder="https://your-webhook-url.com"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className={labelClass}>Min Profit %</label>
                      <input
                        type="number"
                        value={newAlertConfig.minProfitPercent}
                        onChange={(e) =>
                          setNewAlertConfig({ ...newAlertConfig, minProfitPercent: e.target.value })
                        }
                        className={inputClass}
                        placeholder="30"
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Min Profit $</label>
                      <input
                        type="number"
                        value={newAlertConfig.minProfitAmount}
                        onChange={(e) =>
                          setNewAlertConfig({ ...newAlertConfig, minProfitAmount: e.target.value })
                        }
                        className={inputClass}
                        placeholder="10"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-[#3B82F6] text-white font-medium rounded-xl hover:bg-[#2563EB] shadow-lg shadow-[#3B82F6]/20 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      <>
                        <Bell className="h-4 w-4" />
                        Create Alert
                      </>
                    )}
                  </button>
                </form>
              </div>
            </div>

            {/* Alert Configs List */}
            <div>
              <div className="glass rounded-2xl overflow-hidden">
                <div className="p-6 border-b border-white/[0.06]">
                  <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
                    <ClipboardList className="h-5 w-5 text-[#3B82F6]" />
                    Alert Configurations
                  </h2>
                </div>
                <div className="divide-y divide-white/[0.06]">
                  {alertConfigs.length === 0 ? (
                    <div className="p-12 text-center text-slate-500">
                      <Bell className="h-10 w-10 mx-auto mb-4 opacity-40" />
                      <p className="text-lg text-slate-400">No alert configurations</p>
                      <p className="text-sm mt-1">Create one to get notified of profitable deals</p>
                    </div>
                  ) : (
                    alertConfigs.map((config) => (
                      <div key={config.id} className="p-5">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  config.isActive ? "bg-[#10B981]" : "bg-slate-600"
                                }`}
                              />
                              <span className="font-medium text-slate-200">
                                {config.emailEnabled && config.emailAddress
                                  ? `Email: ${config.emailAddress}`
                                  : ""}
                                {config.webhookEnabled && config.webhookUrl
                                  ? `Webhook: ${config.webhookUrl}`
                                  : ""}
                              </span>
                            </div>
                            <p className="text-sm text-slate-500 mt-1.5">
                              Min {config.minProfitPercent}% profit or ${config.minProfitAmount}
                            </p>
                          </div>
                          <span
                            className={`px-2.5 py-1 text-xs font-medium rounded-full ${
                              config.isActive
                                ? "bg-[#10B981]/15 text-[#10B981]"
                                : "bg-white/[0.06] text-slate-500"
                            }`}
                          >
                            {config.isActive ? "Active" : "Inactive"}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Settings Tab */}
        {activeTab === "settings" && (
          <div className="max-w-4xl mx-auto animate-fade-in">
            <div className="glass rounded-2xl p-6 mb-8">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-white mb-6">
                <Settings className="h-5 w-5 text-[#3B82F6]" />
                Settings
              </h2>

              <div className="space-y-8">
                <div>
                  <h3 className="flex items-center gap-2 text-md font-medium text-white mb-2">
                    <BarChart3 className="h-4 w-4 text-[#3B82F6]" />
                    Fee Configuration
                  </h3>
                  <p className="text-sm text-slate-400 mb-4">
                    Default eBay fees are applied (12.9% final value fee + 2.9% + $0.30 payment processing).
                    You can customize fees per category in the database.
                  </p>
                  <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-5">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div>
                        <p className="text-slate-500">Final Value Fee</p>
                        <p className="font-semibold text-white mt-1">12.9%</p>
                      </div>
                      <div>
                        <p className="text-slate-500">Payment Processing</p>
                        <p className="font-semibold text-white mt-1">2.9% + $0.30</p>
                      </div>
                      <div>
                        <p className="text-slate-500">Insertion Fee</p>
                        <p className="font-semibold text-white mt-1">$0 (first 250/mo)</p>
                      </div>
                      <div>
                        <p className="text-slate-500">Profit Threshold</p>
                        <p className="font-semibold text-[#10B981] mt-1">30%</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="flex items-center gap-2 text-md font-medium text-white mb-2">
                    <Link2 className="h-4 w-4 text-[#3B82F6]" />
                    API Configuration
                  </h3>
                  <p className="text-sm text-slate-400 mb-4">
                    Configure API keys for eBay integration. Set these environment variables:
                  </p>
                  <div className="rounded-xl bg-black/40 border border-white/[0.06] p-5 font-mono text-sm">
                    <p className="text-slate-400">EBAY_APP_ID=<span className="text-[#3B82F6]">your_ebay_app_id</span></p>
                    <p className="text-slate-400 mt-3">SMTP_HOST=<span className="text-[#3B82F6]">smtp.gmail.com</span></p>
                    <p className="text-slate-400">SMTP_PORT=<span className="text-[#3B82F6]">587</span></p>
                    <p className="text-slate-400">SMTP_USER=<span className="text-[#3B82F6]">your_email@gmail.com</span></p>
                    <p className="text-slate-400">SMTP_PASS=<span className="text-[#3B82F6]">your_app_password</span></p>
                  </div>
                </div>

                <div>
                  <h3 className="flex items-center gap-2 text-md font-medium text-white mb-2">
                    <Info className="h-4 w-4 text-[#F59E0B]" />
                    About
                  </h3>
                  <p className="text-sm text-slate-400">
                    This arbitrage tracker helps you find profitable resale opportunities by comparing
                    prices across platforms. Add deals you find manually (to comply with platform Terms of Service),
                    then compare with eBay sold listings to calculate potential profit after fees.
                  </p>
                  <p className="text-sm text-slate-400 mt-3">
                    <strong className="text-slate-300">Note:</strong> This tool does not scrape platforms automatically. All deal
                    entries are manual to ensure compliance with platform Terms of Service.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.06] mt-16">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <p className="flex items-center justify-center gap-2 text-center text-sm text-slate-500">
            <Target className="h-4 w-4 text-[#3B82F6]" />
            Arbitrage Tracker • Built with Next.js & PostgreSQL •
            <span className="text-slate-600">Always comply with platform Terms of Service</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
