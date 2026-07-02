"use client";

import { useEffect, useState } from "react";
import { format, parseISO } from "date-fns";
import {
  ArrowDownLeft,
  ArrowUpRight,
  TrendingUp,
  TrendingDown,
  DollarSign,
  BarChart2,
  AlertTriangle,
} from "lucide-react";
import MetricCard from "@/components/metric-card";
import { formatCurrency, formatPct, pnlColor } from "@/lib/utils";
import type { Transaction, TransactionListResponse } from "@/lib/types";

async function apiFetch(path: string, params?: Record<string, string>) {
  const url = new URL(`/api/wallbit${path}`, window.location.origin);
  if (params) Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

interface ParsedTrade {
  uuid: string;
  date: string;
  symbol: string;
  direction: "BUY" | "SELL";
  shares: number;
  pricePerShare: number;
  totalUSD: number;
  pnl?: number;
  pnlPct?: number;
}

interface CashFlow {
  uuid: string;
  date: string;
  type: "DEPOSIT" | "WITHDRAWAL" | "DIVIDEND" | "FEE";
  label: string;
  amount: number;
}

interface SymbolSummary {
  symbol: string;
  totalInvested: number;    // sum of buy USD
  totalProceeds: number;    // sum of sell USD
  totalBuyShares: number;
  totalSellShares: number;
  remainingShares: number;
  avgCost: number;          // weighted avg cost per share
  realizedPnl: number;
  unrealizedPnl: number;
  currentPrice: number;
  currentValue: number;
}

type Tab = "by-symbol" | "trades" | "cashflow";

export default function TradesPage() {
  const [allTx, setAllTx] = useState<Transaction[]>([]);
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("by-symbol");

  async function loadAll() {
    setLoading(true);
    setError("");
    try {
      // Fetch page 1 to discover total pages, then fan out remaining pages in parallel
      const first: TransactionListResponse = await apiFetch("/transactions", {
        limit: "50",
        status: "COMPLETED",
        page: "1",
      });
      const totalPages = first.data.pages;
      const collected: Transaction[] = [...first.data.data];

      if (totalPages > 1) {
        const rest = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, i) =>
            apiFetch("/transactions", {
              limit: "50",
              status: "COMPLETED",
              page: String(i + 2),
            }).then((r: TransactionListResponse) => r.data.data)
          )
        );
        rest.forEach((page) => collected.push(...page));
      }

      setAllTx(collected);

      // Collect symbols and fetch prices in parallel
      const symbols = new Set<string>();
      for (const tx of collected) {
        if (tx.type !== "TRADE" || tx.status !== "COMPLETED") continue;
        const isBuy = tx.source_currency?.code === "USD";
        const symbol = isBuy ? tx.dest_currency?.code : tx.source_currency?.code;
        if (symbol && symbol !== "USD") symbols.add(symbol);
      }

      const priceResults = await Promise.allSettled(
        Array.from(symbols).map((sym) =>
          apiFetch(`/assets/${sym}`).then((r) => ({ sym, price: (r.data?.price ?? 0) as number }))
        )
      );
      const priceMap: Record<string, number> = {};
      for (const r of priceResults) {
        if (r.status === "fulfilled") priceMap[r.value.sym] = r.value.price;
      }
      setPrices(priceMap);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al cargar transacciones");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  // Parse raw trades — BUY = source_currency is USD (you spend USD to get stock)
  const rawTrades: ParsedTrade[] = [];
  for (const tx of allTx) {
    if (tx.type !== "TRADE" || tx.status !== "COMPLETED") continue;
    const isBuy = tx.source_currency?.code === "USD";
    const symbol = isBuy ? tx.dest_currency?.code : tx.source_currency?.code;
    if (!symbol || symbol === "USD") continue;
    const shares = isBuy ? tx.dest_amount : tx.source_amount;
    const totalUSD = isBuy ? tx.source_amount : tx.dest_amount;
    const pricePerShare = shares > 0 ? totalUSD / shares : 0;
    rawTrades.push({ uuid: tx.uuid, date: tx.created_at, symbol, direction: isBuy ? "BUY" : "SELL", shares, pricePerShare, totalUSD });
  }

  // Sort oldest→newest and compute P&L using weighted-average-cost pool per symbol.
  // After each SELL the pool's remaining cost = avgCost × remainingShares, so subsequent
  // sells and unrealized P&L always use the correct running cost basis.
  const sortedTrades = [...rawTrades].sort((a, b) => a.date.localeCompare(b.date));

  interface Pool { shares: number; cost: number }
  const pools: Record<string, Pool> = {};
  const tradesWithPnl: ParsedTrade[] = [];
  // Accumulators for symbolSummaries
  const symStats: Record<string, {
    totalInvested: number; totalProceeds: number;
    totalBuyShares: number; totalSellShares: number; realizedPnl: number;
  }> = {};

  for (const t of sortedTrades) {
    if (!pools[t.symbol]) pools[t.symbol] = { shares: 0, cost: 0 };
    if (!symStats[t.symbol]) symStats[t.symbol] = { totalInvested: 0, totalProceeds: 0, totalBuyShares: 0, totalSellShares: 0, realizedPnl: 0 };
    const pool = pools[t.symbol];
    const stat = symStats[t.symbol];

    if (t.direction === "BUY") {
      pool.shares += t.shares;
      pool.cost += t.totalUSD;
      stat.totalInvested += t.totalUSD;
      stat.totalBuyShares += t.shares;
      tradesWithPnl.push(t);
    } else {
      stat.totalProceeds += t.totalUSD;
      stat.totalSellShares += t.shares;
      if (pool.shares > 0) {
        const avgCost = pool.cost / pool.shares;
        const costBasis = avgCost * t.shares;
        const pnl = t.totalUSD - costBasis;
        const pnlPct = costBasis > 0 ? (pnl / costBasis) * 100 : 0;
        // Reduce pool by sold shares
        pool.shares = Math.max(0, pool.shares - t.shares);
        pool.cost = Math.max(0, pool.cost - costBasis);
        stat.realizedPnl += pnl;
        tradesWithPnl.push({ ...t, pnl, pnlPct });
      } else {
        tradesWithPnl.push(t);
      }
    }
  }

  const displayTrades = [...tradesWithPnl].reverse();

  // Build per-symbol summaries using final pool state for accurate remaining cost basis
  const symbolSummaries: SymbolSummary[] = Array.from(Object.entries(symStats)).map(([symbol, s]) => {
    const pool = pools[symbol] ?? { shares: 0, cost: 0 };
    const remainingShares = pool.shares;
    const avgCost = remainingShares > 0 ? pool.cost / remainingShares : 0;
    const currentPrice = prices[symbol] ?? 0;
    const currentValue = remainingShares * currentPrice;
    const unrealizedPnl = currentPrice > 0 ? currentValue - pool.cost : 0;
    return { symbol, ...s, remainingShares, avgCost, currentPrice, currentValue, unrealizedPnl };
  }).sort((a, b) => b.totalInvested - a.totalInvested);

  // Cash flows
  const cashFlows: CashFlow[] = allTx
    .filter((tx) =>
      ["DEPOSIT", "WITHDRAWAL_LOCAL", "WITHDRAWAL_CRYPTO", "DEPOSIT_CRYPTO", "DIVIDEND", "FEE"].includes(tx.type)
    )
    .map((tx) => {
      const isIn = ["DEPOSIT", "DEPOSIT_CRYPTO", "DIVIDEND"].includes(tx.type);
      const amount = isIn ? tx.dest_amount : -tx.source_amount;
      const label =
        tx.type === "DEPOSIT" ? "Depósito"
        : tx.type === "DEPOSIT_CRYPTO" ? "Depósito Crypto"
        : tx.type === "DIVIDEND" ? "Dividendo"
        : tx.type === "WITHDRAWAL_LOCAL" ? "Retiro"
        : tx.type === "WITHDRAWAL_CRYPTO" ? "Retiro Crypto"
        : "Comisión";
      const cfType: CashFlow["type"] =
        tx.type === "DIVIDEND" ? "DIVIDEND"
        : tx.type === "FEE" ? "FEE"
        : isIn ? "DEPOSIT"
        : "WITHDRAWAL";
      return { uuid: tx.uuid, date: tx.created_at, type: cfType, label, amount };
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  // Summary metrics
  const totalDeposited = cashFlows.filter((c) => c.amount > 0 && c.type !== "DIVIDEND").reduce((s, c) => s + c.amount, 0);
  const totalWithdrawn = cashFlows.filter((c) => c.amount < 0).reduce((s, c) => s + Math.abs(c.amount), 0);
  const totalDividends = cashFlows.filter((c) => c.type === "DIVIDEND").reduce((s, c) => s + c.amount, 0);
  const netCashIn = totalDeposited - totalWithdrawn;
  const totalRealizedPnl = symbolSummaries.reduce((s, sym) => s + sym.realizedPnl, 0);
  const totalUnrealizedPnl = symbolSummaries.reduce((s, sym) => s + sym.unrealizedPnl, 0);

  const tabClass = (t: Tab) =>
    `px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
      tab === t ? "bg-wb-blue text-white" : "text-wb-muted hover:text-wb-text"
    }`;

  return (
    <div className="p-8 fade-in">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-wb-text">Trades & Cash Flow</h1>
        <p className="text-wb-muted text-sm mt-0.5">
          Historial de operaciones, P&amp;L por acción y flujo de caja
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-3 bg-wb-red/10 border border-wb-red/30 rounded-xl p-4 mb-6">
          <AlertTriangle size={16} className="text-wb-red mt-0.5 shrink-0" />
          <p className="text-xs text-wb-muted">{error}</p>
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        <MetricCard
          label="Total Depositado"
          value={formatCurrency(totalDeposited)}
          sub={`Retirado: ${formatCurrency(totalWithdrawn)}`}
          icon={<ArrowDownLeft size={16} />}
          loading={loading}
        />
        <MetricCard
          label="Flujo Neto"
          value={formatCurrency(netCashIn)}
          sub={netCashIn >= 0 ? "Más entradas que salidas" : "Más retirado que depositado"}
          subPositive={netCashIn >= 0}
          icon={<DollarSign size={16} />}
          loading={loading}
        />
        <MetricCard
          label="P&L Realizado"
          value={formatCurrency(totalRealizedPnl)}
          sub={`Dividendos: ${formatCurrency(totalDividends)}`}
          subPositive={totalRealizedPnl >= 0}
          icon={totalRealizedPnl >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
          loading={loading}
        />
        <MetricCard
          label="P&L No Realizado"
          value={formatCurrency(totalUnrealizedPnl)}
          sub="Posiciones abiertas a precio actual"
          subPositive={totalUnrealizedPnl >= 0}
          icon={<BarChart2 size={16} />}
          loading={loading}
        />
      </div>

      {/* Tab selector */}
      <div className="flex gap-1 mb-6 bg-wb-surface border border-wb-border rounded-xl p-1 w-fit">
        <button onClick={() => setTab("by-symbol")} className={tabClass("by-symbol")}>
          Por Acción
        </button>
        <button onClick={() => setTab("trades")} className={tabClass("trades")}>
          Transacciones
        </button>
        <button onClick={() => setTab("cashflow")} className={tabClass("cashflow")}>
          Flujo de Caja
        </button>
      </div>

      {/* By-symbol table */}
      {tab === "by-symbol" && (
        <div className="bg-wb-surface border border-wb-border rounded-2xl overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3">
              {[...Array(8)].map((_, i) => <div key={i} className="shimmer h-10 rounded-lg" />)}
            </div>
          ) : symbolSummaries.length === 0 ? (
            <p className="text-wb-muted text-sm text-center py-12">No hay operaciones</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-wb-border">
                    {["Acción", "Invertido", "Vendido", "Acciones", "P. Promedio", "P. Actual", "P&L Realizado", "P&L No Realizado", "P&L Total"].map((h) => (
                      <th key={h} className="text-left text-xs font-medium text-wb-muted px-5 py-3 first:pl-6 last:pr-6">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-wb-border">
                  {symbolSummaries.map((s) => {
                    const totalPnl = s.realizedPnl + s.unrealizedPnl;
                    const hasCurrentPrice = s.currentPrice > 0;
                    return (
                      <tr key={s.symbol} className="hover:bg-wb-border/20 transition-colors">
                        <td className="px-5 py-3 pl-6 font-mono font-semibold text-wb-text">
                          {s.symbol}
                        </td>
                        <td className="px-5 py-3 tabular-nums text-wb-text">
                          {formatCurrency(s.totalInvested)}
                        </td>
                        <td className="px-5 py-3 tabular-nums text-wb-text">
                          {s.totalProceeds > 0 ? formatCurrency(s.totalProceeds) : <span className="text-wb-muted">—</span>}
                        </td>
                        <td className="px-5 py-3 tabular-nums text-wb-text">
                          {s.remainingShares > 0.0001
                            ? (s.remainingShares < 1 ? s.remainingShares.toFixed(6) : s.remainingShares.toFixed(4))
                            : <span className="text-wb-muted">Cerrada</span>}
                        </td>
                        <td className="px-5 py-3 tabular-nums text-wb-text">
                          {formatCurrency(s.avgCost)}
                        </td>
                        <td className="px-5 py-3 tabular-nums text-wb-text">
                          {hasCurrentPrice ? formatCurrency(s.currentPrice) : <span className="text-wb-muted">—</span>}
                        </td>
                        <td className={`px-5 py-3 tabular-nums font-semibold ${s.realizedPnl !== 0 ? pnlColor(s.realizedPnl) : "text-wb-muted"}`}>
                          {s.totalSellShares > 0
                            ? `${s.realizedPnl >= 0 ? "+" : ""}${formatCurrency(s.realizedPnl)}`
                            : <span className="text-wb-muted">—</span>}
                        </td>
                        <td className={`px-5 py-3 tabular-nums font-semibold ${hasCurrentPrice && s.remainingShares > 0.0001 ? pnlColor(s.unrealizedPnl) : "text-wb-muted"}`}>
                          {hasCurrentPrice && s.remainingShares > 0.0001
                            ? `${s.unrealizedPnl >= 0 ? "+" : ""}${formatCurrency(s.unrealizedPnl)}`
                            : <span className="text-wb-muted">—</span>}
                        </td>
                        <td className={`px-5 py-3 pr-6 tabular-nums font-bold ${pnlColor(totalPnl)}`}>
                          {(s.totalSellShares > 0 || (hasCurrentPrice && s.remainingShares > 0.0001))
                            ? `${totalPnl >= 0 ? "+" : ""}${formatCurrency(totalPnl)}`
                            : <span className="text-wb-muted">—</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-wb-border bg-wb-border/20">
                    <td className="px-5 py-3 pl-6 text-xs font-semibold text-wb-muted" colSpan={6}>Total</td>
                    <td className={`px-5 py-3 tabular-nums font-bold text-sm ${pnlColor(totalRealizedPnl)}`}>
                      {totalRealizedPnl >= 0 ? "+" : ""}{formatCurrency(totalRealizedPnl)}
                    </td>
                    <td className={`px-5 py-3 tabular-nums font-bold text-sm ${pnlColor(totalUnrealizedPnl)}`}>
                      {totalUnrealizedPnl >= 0 ? "+" : ""}{formatCurrency(totalUnrealizedPnl)}
                    </td>
                    <td className={`px-5 py-3 pr-6 tabular-nums font-bold text-sm ${pnlColor(totalRealizedPnl + totalUnrealizedPnl)}`}>
                      {(totalRealizedPnl + totalUnrealizedPnl) >= 0 ? "+" : ""}{formatCurrency(totalRealizedPnl + totalUnrealizedPnl)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Individual trades table */}
      {tab === "trades" && (
        <div className="bg-wb-surface border border-wb-border rounded-2xl overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3">
              {[...Array(8)].map((_, i) => <div key={i} className="shimmer h-10 rounded-lg" />)}
            </div>
          ) : displayTrades.length === 0 ? (
            <p className="text-wb-muted text-sm text-center py-12">No hay operaciones</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-wb-border">
                    {["Fecha", "Acción", "Tipo", "Acciones", "Precio / Acción", "Total USD", "P&L Realizado"].map((h) => (
                      <th key={h} className="text-left text-xs font-medium text-wb-muted px-5 py-3 first:pl-6 last:pr-6">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-wb-border">
                  {displayTrades.map((t) => (
                    <tr key={t.uuid} className="hover:bg-wb-border/20 transition-colors">
                      <td className="px-5 py-3 first:pl-6 text-wb-muted text-xs tabular-nums whitespace-nowrap">
                        {format(parseISO(t.date), "d MMM yyyy")}
                      </td>
                      <td className="px-5 py-3 font-mono font-semibold text-wb-text">
                        {t.symbol}
                      </td>
                      <td className="px-5 py-3">
                        <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                          t.direction === "BUY" ? "bg-wb-green/10 text-wb-green" : "bg-wb-red/10 text-wb-red"
                        }`}>
                          {t.direction === "BUY" ? <ArrowDownLeft size={10} /> : <ArrowUpRight size={10} />}
                          {t.direction === "BUY" ? "Compra" : "Venta"}
                        </span>
                      </td>
                      <td className="px-5 py-3 tabular-nums text-wb-text">
                        {t.shares < 1 ? t.shares.toFixed(6) : t.shares.toFixed(4)}
                      </td>
                      <td className="px-5 py-3 tabular-nums text-wb-text">
                        {formatCurrency(t.pricePerShare)}
                      </td>
                      <td className="px-5 py-3 tabular-nums text-wb-text font-medium">
                        {formatCurrency(t.totalUSD)}
                      </td>
                      <td className={`px-5 py-3 last:pr-6 tabular-nums font-semibold ${
                        t.direction === "BUY" ? "text-wb-muted" : t.pnl !== undefined ? pnlColor(t.pnl) : "text-wb-muted"
                      }`}>
                        {t.direction === "BUY" ? "—"
                          : t.pnl !== undefined
                          ? `${t.pnl >= 0 ? "+" : ""}${formatCurrency(t.pnl)} (${formatPct(t.pnlPct ?? 0)})`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Cash flow table */}
      {tab === "cashflow" && (
        <div className="bg-wb-surface border border-wb-border rounded-2xl overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3">
              {[...Array(8)].map((_, i) => <div key={i} className="shimmer h-10 rounded-lg" />)}
            </div>
          ) : cashFlows.length === 0 ? (
            <p className="text-wb-muted text-sm text-center py-12">No hay movimientos de caja</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-wb-border">
                    {["Fecha", "Tipo", "Monto"].map((h) => (
                      <th key={h} className="text-left text-xs font-medium text-wb-muted px-5 py-3 first:pl-6 last:pr-6">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-wb-border">
                  {cashFlows.map((c) => (
                    <tr key={c.uuid} className="hover:bg-wb-border/20 transition-colors">
                      <td className="px-5 py-3 first:pl-6 text-wb-muted text-xs tabular-nums whitespace-nowrap">
                        {format(parseISO(c.date), "d MMM yyyy")}
                      </td>
                      <td className="px-5 py-3">
                        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded-full ${
                          c.amount >= 0 ? "bg-wb-green/10 text-wb-green" : "bg-wb-red/10 text-wb-red"
                        }`}>
                          {c.amount >= 0 ? <ArrowDownLeft size={10} /> : <ArrowUpRight size={10} />}
                          {c.label}
                        </span>
                      </td>
                      <td className={`px-5 py-3 last:pr-6 tabular-nums font-semibold ${pnlColor(c.amount)}`}>
                        {c.amount >= 0 ? "+" : ""}{formatCurrency(Math.abs(c.amount))}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-wb-border bg-wb-border/20">
                    <td className="px-5 py-3 pl-6 text-xs font-semibold text-wb-muted" colSpan={2}>
                      Flujo Neto
                    </td>
                    <td className={`px-5 py-3 pr-6 tabular-nums font-bold text-sm ${pnlColor(netCashIn)}`}>
                      {netCashIn >= 0 ? "+" : ""}{formatCurrency(netCashIn)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
