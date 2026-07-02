"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Area,
  ComposedChart,
} from "recharts";
import { TrendingUp, TrendingDown, Activity, Trophy } from "lucide-react";
import MetricCard from "@/components/metric-card";
import { formatCurrency, formatPct, pnlColor, estimateAvgCost } from "@/lib/utils";
import type { StockBalance, Asset, TransactionListResponse, PortfolioPosition } from "@/lib/types";

async function apiFetch(path: string, params?: Record<string, string>) {
  const url = new URL(`/api/wallbit${path}`, window.location.origin);
  if (params) Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

async function fetchHistory(symbol: string, range = "1y"): Promise<{ date: string; price: number }[]> {
  const res = await fetch(`/api/history?symbol=${encodeURIComponent(symbol)}&range=${range}`);
  if (!res.ok) return [];
  const json = await res.json();
  return json.data ?? [];
}

interface PortfolioPoint {
  date: string;
  value: number;
}

interface NormalizedPoint {
  date: string;
  portfolio: number | null;
  spy: number | null;
}

interface StockPoint {
  date: string;
  price: number;
  value: number;
}

const RANGE_OPTIONS = [
  { label: "3M", value: "3mo" },
  { label: "6M", value: "6mo" },
  { label: "1Y", value: "1y" },
  { label: "2Y", value: "2y" },
  { label: "5Y", value: "5y" },
];

function normalize(data: { date: string; value: number }[]): { date: string; value: number | null }[] {
  if (data.length === 0) return [];
  const base = data[0].value;
  if (base === 0) return data.map((d) => ({ date: d.date, value: null }));
  return data.map((d) => ({ date: d.date, value: (d.value / base) * 100 }));
}

export default function PerformancePage() {
  const [positions, setPositions] = useState<PortfolioPosition[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [portfolioHistory, setPortfolioHistory] = useState<PortfolioPoint[]>([]);
  const [spyRawHistory, setSpyRawHistory] = useState<{ date: string; price: number }[]>([]);
  const [portfolioLoading, setPortfolioLoading] = useState(false);
  const [selectedSymbol, setSelectedSymbol] = useState<string>("");
  const [stockHistory, setStockHistory] = useState<StockPoint[]>([]);
  const [stockLoading, setStockLoading] = useState(false);
  const [range, setRange] = useState("1y");

  async function loadPositions() {
    setLoading(true);
    try {
      const stocksRes = await apiFetch("/balance/stocks");
      const rawPositions = (stocksRes.data as StockBalance["data"]).filter(
        (p) => p.symbol !== "USD" && p.shares >= 0.001
      );

      const firstTx: TransactionListResponse = await apiFetch("/transactions", {
        limit: "50",
        status: "COMPLETED",
        page: "1",
      });
      const txList = [...firstTx.data.data];
      if (firstTx.data.pages > 1) {
        const rest = await Promise.all(
          Array.from({ length: firstTx.data.pages - 1 }, (_, i) =>
            apiFetch("/transactions", { limit: "50", status: "COMPLETED", page: String(i + 2) })
              .then((r: TransactionListResponse) => r.data.data)
          )
        );
        rest.forEach((page) => txList.push(...page));
      }

      const assetResults = await Promise.allSettled(
        rawPositions.map((p) => apiFetch(`/assets/${p.symbol}`).then((r) => r.data as Asset))
      );

      const built: PortfolioPosition[] = rawPositions.map((p, i) => {
        const assetResult = assetResults[i];
        const asset = assetResult.status === "fulfilled" ? assetResult.value : null;
        const price = asset?.price ?? 0;
        const value = p.shares * price;
        const avgCost = estimateAvgCost(txList, p.symbol);
        const costBasis = avgCost ? avgCost * p.shares : undefined;
        const pnl = costBasis !== undefined ? value - costBasis : undefined;
        const pnlPct = costBasis && pnl !== undefined ? (pnl / costBasis) * 100 : undefined;
        return { symbol: p.symbol, shares: p.shares, currentPrice: price, currentValue: value, name: asset?.name, logo_url: asset?.logo_url, avgCost, pnl, pnlPct };
      });

      setPositions(built);
      if (built.length > 0) setSelectedSymbol(built[0].symbol);
      return built;
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Error al cargar posiciones");
      return [];
    } finally {
      setLoading(false);
    }
  }

  const loadPortfolioHistory = useCallback(async (pos: PortfolioPosition[], r: string) => {
    setPortfolioLoading(true);
    try {
      // Fetch all positions + SPY in parallel
      const [positionResults, spyData] = await Promise.all([
        Promise.allSettled(
          pos.filter(p => p.shares > 0).map(async (p) => {
            const hist = await fetchHistory(p.symbol, r);
            return { symbol: p.symbol, shares: p.shares, hist };
          })
        ),
        fetchHistory("SPY", r),
      ]);

      setSpyRawHistory(spyData);

      const byDate: Record<string, number> = {};
      for (const result of positionResults) {
        if (result.status !== "fulfilled") continue;
        const { shares, hist } = result.value;
        for (const point of hist) {
          byDate[point.date] = (byDate[point.date] ?? 0) + shares * point.price;
        }
      }

      const sorted = Object.entries(byDate)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, value]) => ({ date, value }));

      setPortfolioHistory(sorted);
    } finally {
      setPortfolioLoading(false);
    }
  }, []);

  const loadStockHistory = useCallback(async (symbol: string, r: string) => {
    if (!symbol) return;
    setStockLoading(true);
    setStockHistory([]);
    try {
      const pos = positions.find(p => p.symbol === symbol);
      const hist = await fetchHistory(symbol, r);
      const shares = pos?.shares ?? 1;
      setStockHistory(hist.map(d => ({ date: d.date, price: d.price, value: d.price * shares })));
    } finally {
      setStockLoading(false);
    }
  }, [positions]);

  useEffect(() => {
    loadPositions().then((pos) => {
      loadPortfolioHistory(pos, range);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (positions.length > 0) loadPortfolioHistory(positions, range);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  useEffect(() => {
    if (selectedSymbol) loadStockHistory(selectedSymbol, range);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSymbol, range]);

  // ── Computed ──────────────────────────────────────────────────────────────────

  const currentPortfolioValue = positions.reduce((s, p) => s + p.currentValue, 0);
  const totalInvested = positions.reduce((s, p) => s + (p.avgCost ? p.avgCost * p.shares : 0), 0);
  const totalPnl = currentPortfolioValue - totalInvested;
  const totalPnlPct = totalInvested > 0 ? (totalPnl / totalInvested) * 100 : 0;

  const portfolioStart = portfolioHistory[0]?.value ?? 0;
  const portfolioChange = portfolioHistory.length > 1 ? currentPortfolioValue - portfolioStart : 0;
  const portfolioChangePct = portfolioStart > 0 ? (portfolioChange / portfolioStart) * 100 : 0;

  const selectedPos = positions.find(p => p.symbol === selectedSymbol);
  const stockStart = stockHistory[0]?.price ?? 0;
  const stockCurrent = stockHistory[stockHistory.length - 1]?.price ?? (selectedPos?.currentPrice ?? 0);
  const stockChange = stockStart > 0 ? stockCurrent - stockStart : 0;
  const stockChangePct = stockStart > 0 ? (stockChange / stockStart) * 100 : 0;

  const chartColor = (change: number) => change >= 0 ? "#22c55e" : "#f43f5e";

  function formatTick(dateStr: string) {
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
  }

  // Build normalized comparison dataset — intersect dates of portfolio & SPY
  const normalizedData: NormalizedPoint[] = (() => {
    if (portfolioHistory.length === 0 || spyRawHistory.length === 0) return [];

    const spyMap = new Map(spyRawHistory.map((d) => [d.date, d.price]));
    const portfolioMap = new Map(portfolioHistory.map((d) => [d.date, d.value]));

    // All dates where both series have data
    const dates = portfolioHistory
      .map((d) => d.date)
      .filter((date) => spyMap.has(date))
      .sort();

    if (dates.length === 0) return [];

    const portfolioBase = portfolioMap.get(dates[0]) ?? 0;
    const spyBase = spyMap.get(dates[0]) ?? 0;
    if (portfolioBase === 0 || spyBase === 0) return [];

    return dates.map((date) => ({
      date,
      portfolio: ((portfolioMap.get(date) ?? portfolioBase) / portfolioBase) * 100,
      spy: ((spyMap.get(date) ?? spyBase) / spyBase) * 100,
    }));
  })();

  const spyReturn = normalizedData.length > 0
    ? (normalizedData[normalizedData.length - 1].spy ?? 100) - 100
    : 0;
  const portfolioReturnNorm = normalizedData.length > 0
    ? (normalizedData[normalizedData.length - 1].portfolio ?? 100) - 100
    : 0;

  const portfolioWon = portfolioReturnNorm > spyReturn;
  const tied = Math.abs(portfolioReturnNorm - spyReturn) < 0.05;

  return (
    <div className="p-8 fade-in">
      {loadError && (
        <div className="flex items-start gap-3 bg-wb-red/10 border border-wb-red/30 rounded-xl p-4 mb-6">
          <TrendingDown size={16} className="text-wb-red mt-0.5 shrink-0" />
          <p className="text-xs text-wb-muted">{loadError}</p>
        </div>
      )}
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-wb-text">Performance</h1>
        <p className="text-wb-muted text-sm mt-0.5">Portfolio & individual stock history</p>
      </div>

      {/* Range selector */}
      <div className="flex gap-2 mb-6">
        {RANGE_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            onClick={() => setRange(opt.value)}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
              range === opt.value
                ? "bg-wb-blue text-white"
                : "bg-wb-surface border border-wb-border text-wb-muted hover:text-wb-text"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <MetricCard
          label="Total Invested"
          value={formatCurrency(totalInvested)}
          sub="From transaction history"
          icon={<Activity size={16} />}
          loading={loading}
        />
        <MetricCard
          label="Current Value"
          value={formatCurrency(currentPortfolioValue)}
          sub={`${positions.length} positions`}
          icon={<TrendingUp size={16} />}
          loading={loading}
          accent
        />
        <MetricCard
          label="Total P&L"
          value={formatCurrency(totalPnl)}
          sub={formatPct(totalPnlPct)}
          subPositive={totalPnl >= 0}
          icon={totalPnl >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
          loading={loading}
        />
      </div>

      {/* Portfolio vs S&P 500 (normalized) */}
      <div className="bg-wb-surface border border-wb-border rounded-2xl p-6 mb-6">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h2 className="text-sm font-semibold text-wb-text">Portfolio vs S&P 500</h2>
            <p className="text-xs text-wb-muted mt-0.5">
              Both normalized to 100 at period start · combined value of current holdings × historical prices
            </p>
          </div>
          {portfolioHistory.length > 0 && (
            <span className={`text-sm font-semibold ${pnlColor(portfolioChange)}`}>
              {portfolioChange >= 0 ? "+" : ""}{formatCurrency(portfolioChange)} ({formatPct(portfolioChangePct)})
            </span>
          )}
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 mb-4">
          <span className="flex items-center gap-1.5 text-xs text-wb-muted">
            <span className="w-3 h-0.5 bg-wb-blue inline-block rounded" />
            Mi Portafolio
          </span>
          <span className="flex items-center gap-1.5 text-xs text-wb-muted">
            <span className="w-3 h-0.5 bg-[#f59e0b] inline-block rounded" />
            S&P 500 (SPY)
          </span>
        </div>

        {portfolioLoading ? (
          <div className="shimmer h-52 rounded-xl" />
        ) : normalizedData.length === 0 ? (
          <p className="text-wb-muted text-sm text-center py-12">No historical data available</p>
        ) : (
          <>
            <ResponsiveContainer width="100%" height={220}>
              <ComposedChart data={normalizedData} margin={{ top: 4, right: 0, left: -8, bottom: 0 }}>
                <XAxis
                  dataKey="date"
                  tickFormatter={formatTick}
                  tick={{ fill: "#71717a", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tick={{ fill: "#71717a", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v.toFixed(0)}`}
                  domain={["auto", "auto"]}
                />
                <Tooltip
                  contentStyle={{ background: "#111", border: "1px solid #1c1c1c", borderRadius: 8, fontSize: 12, color: "#f4f4f5" }}
                  formatter={(v: number, name: string) => [
                    `${v.toFixed(2)} (${v >= 100 ? "+" : ""}${(v - 100).toFixed(2)}%)`,
                    name === "portfolio" ? "Mi Portafolio" : "S&P 500 (SPY)",
                  ]}
                  labelFormatter={(l) => new Date(l).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
                />
                <ReferenceLine y={100} stroke="#3f3f3f" strokeDasharray="3 3" />
                <Line type="monotone" dataKey="portfolio" stroke="#0b99ff" strokeWidth={2} dot={false} connectNulls />
                <Line type="monotone" dataKey="spy" stroke="#f59e0b" strokeWidth={2} dot={false} connectNulls />
              </ComposedChart>
            </ResponsiveContainer>

            {/* Return comparison summary */}
            <div className="mt-5 pt-5 border-t border-wb-border grid grid-cols-3 gap-4">
              <div className="text-center">
                <p className="text-xs text-wb-muted mb-1">Mi Portafolio</p>
                <p className={`text-lg font-bold tabular-nums ${portfolioReturnNorm >= 0 ? "text-wb-green" : "text-wb-red"}`}>
                  {portfolioReturnNorm >= 0 ? "+" : ""}{portfolioReturnNorm.toFixed(2)}%
                </p>
              </div>

              <div className="text-center border-x border-wb-border flex flex-col items-center justify-center gap-1">
                {tied ? (
                  <p className="text-xs text-wb-muted font-medium">Empate</p>
                ) : (
                  <>
                    <Trophy size={14} className={portfolioWon ? "text-wb-green" : "text-wb-amber"} />
                    <p className="text-xs font-semibold text-wb-text">
                      {portfolioWon ? "Ganaste al mercado" : "El mercado ganó"}
                    </p>
                    <p className="text-xs text-wb-muted">
                      por {Math.abs(portfolioReturnNorm - spyReturn).toFixed(2)} pp
                    </p>
                  </>
                )}
              </div>

              <div className="text-center">
                <p className="text-xs text-wb-muted mb-1">S&P 500 (SPY)</p>
                <p className={`text-lg font-bold tabular-nums ${spyReturn >= 0 ? "text-wb-green" : "text-wb-red"}`}>
                  {spyReturn >= 0 ? "+" : ""}{spyReturn.toFixed(2)}%
                </p>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Individual stock chart */}
      <div className="bg-wb-surface border border-wb-border rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-wb-text">Stock Performance</h2>
          {selectedPos && stockHistory.length > 0 && (
            <span className={`text-sm font-semibold ${pnlColor(stockChange)}`}>
              {stockChange >= 0 ? "+" : ""}{formatCurrency(stockChange)} ({formatPct(stockChangePct)})
            </span>
          )}
        </div>

        {/* Stock selector */}
        <div className="flex flex-wrap gap-2 mb-5">
          {positions.map((p) => (
            <button
              key={p.symbol}
              onClick={() => setSelectedSymbol(p.symbol)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                selectedSymbol === p.symbol
                  ? "bg-wb-blue text-white"
                  : "bg-wb-border text-wb-muted hover:text-wb-text"
              }`}
            >
              {p.symbol}
            </button>
          ))}
        </div>

        {stockLoading ? (
          <div className="shimmer h-52 rounded-xl" />
        ) : stockHistory.length === 0 ? (
          <p className="text-wb-muted text-sm text-center py-12">No data for {selectedSymbol}</p>
        ) : (
          <>
            <div className="flex items-baseline gap-3 mb-4">
              <span className="text-2xl font-semibold text-wb-text">{formatCurrency(stockCurrent)}</span>
              <span className="text-xs text-wb-muted">{selectedPos?.name ?? selectedSymbol} · {selectedPos?.shares.toFixed(4)} shares</span>
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <ComposedChart data={stockHistory} margin={{ top: 4, right: 0, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="stockGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={chartColor(stockChange)} stopOpacity={0.2} />
                    <stop offset="95%" stopColor={chartColor(stockChange)} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" tickFormatter={formatTick} tick={{ fill: "#71717a", fontSize: 10 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                <YAxis tick={{ fill: "#71717a", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v.toFixed(0)}`} />
                <Tooltip
                  contentStyle={{ background: "#111", border: "1px solid #1c1c1c", borderRadius: 8, fontSize: 12, color: "#f4f4f5" }}
                  formatter={(v: number, name: string) => [formatCurrency(v), name === "price" ? "Price" : "Position Value"]}
                  labelFormatter={(l) => new Date(l).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
                />
                {selectedPos?.avgCost && (
                  <ReferenceLine y={selectedPos.avgCost} stroke="#f59e0b" strokeDasharray="4 4" label={{ value: `Avg cost $${selectedPos.avgCost.toFixed(2)}`, fill: "#f59e0b", fontSize: 10 }} />
                )}
                <Area type="monotone" dataKey="price" stroke={chartColor(stockChange)} strokeWidth={2} fill="url(#stockGrad)" dot={false} />
              </ComposedChart>
            </ResponsiveContainer>

            {selectedPos?.avgCost && (
              <p className="text-xs text-wb-muted mt-3">
                Dashed line = your average cost (${selectedPos.avgCost.toFixed(2)}) · P&L:{" "}
                <span className={pnlColor(selectedPos.pnl ?? 0)}>
                  {formatCurrency(selectedPos.pnl ?? 0)} ({formatPct(selectedPos.pnlPct ?? 0)})
                </span>
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
