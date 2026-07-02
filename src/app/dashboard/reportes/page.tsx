"use client";

import { useEffect, useState } from "react";
import { format, parseISO } from "date-fns";
import { Download, AlertTriangle, FileBarChart, FileText, ChevronDown, ChevronUp } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import type { Transaction, TransactionListResponse } from "@/lib/types";

// ── Types ─────────────────────────────────────────────────────────────────────

interface TradeRow {
  date: string;
  symbol: string;
  action: "BUY" | "SELL";
  shares: number;
  pricePerShare: number;
  totalUSD: number;
}

interface PnlRow {
  symbol: string;
  totalSharesBought: number;
  avgBuyPrice: number;
  totalUSDInvested: number;
  totalSharesSold: number;
  totalUSDFromSells: number;
  realizedPnl: number;
  currentSharesHeld: number;
}

// ── API ───────────────────────────────────────────────────────────────────────

async function apiFetch(path: string, params?: Record<string, string>) {
  const url = new URL(`/api/wallbit${path}`, window.location.origin);
  if (params) Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

async function fetchAllTrades(): Promise<Transaction[]> {
  const first: TransactionListResponse = await apiFetch("/transactions", {
    limit: "50",
    status: "COMPLETED",
    page: "1",
  });
  const all: Transaction[] = [...first.data.data];
  if (first.data.pages > 1) {
    const rest = await Promise.all(
      Array.from({ length: first.data.pages - 1 }, (_, i) =>
        apiFetch("/transactions", {
          limit: "50",
          status: "COMPLETED",
          page: String(i + 2),
        }).then((r: TransactionListResponse) => r.data.data)
      )
    );
    rest.forEach((page) => all.push(...page));
  }
  return all;
}

// ── Dataset builders ──────────────────────────────────────────────────────────

function buildTradeRows(transactions: Transaction[]): TradeRow[] {
  return transactions
    .filter((tx) => tx.type === "TRADE")
    .map((tx) => {
      const isBuy = tx.source_currency?.code === "USD";
      const symbol = isBuy ? (tx.dest_currency?.code ?? "") : (tx.source_currency?.code ?? "");
      const shares = isBuy ? tx.dest_amount : tx.source_amount;
      const totalUSD = isBuy ? tx.source_amount : tx.dest_amount;
      const pricePerShare = shares > 0 ? totalUSD / shares : 0;
      return {
        date: tx.created_at.slice(0, 10),
        symbol,
        action: isBuy ? "BUY" : "SELL",
        shares,
        pricePerShare,
        totalUSD,
      } as TradeRow;
    })
    .sort((a, b) => b.date.localeCompare(a.date)); // newest first for preview
}

function buildPnlRows(transactions: Transaction[]): PnlRow[] {
  // Process in chronological order for correct pool math
  const trades = transactions
    .filter((tx) => tx.type === "TRADE")
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

  const bySymbol = new Map<string, {
    totalSharesBought: number;
    totalUSDInvested: number;
    totalSharesSold: number;
    totalUSDFromSells: number;
    realizedPnl: number;
    poolShares: number;
    poolCost: number;
  }>();

  for (const tx of trades) {
    const isBuy = tx.source_currency?.code === "USD";
    const symbol = isBuy ? (tx.dest_currency?.code ?? "") : (tx.source_currency?.code ?? "");
    if (!symbol) continue;

    if (!bySymbol.has(symbol)) {
      bySymbol.set(symbol, {
        totalSharesBought: 0,
        totalUSDInvested: 0,
        totalSharesSold: 0,
        totalUSDFromSells: 0,
        realizedPnl: 0,
        poolShares: 0,
        poolCost: 0,
      });
    }

    const row = bySymbol.get(symbol)!;

    if (isBuy) {
      const shares = tx.dest_amount;
      const usd = tx.source_amount;
      row.totalSharesBought += shares;
      row.totalUSDInvested += usd;
      row.poolShares += shares;
      row.poolCost += usd;
    } else {
      const shares = tx.source_amount;
      const usdReceived = tx.dest_amount;
      const avgCost = row.poolShares > 0 ? row.poolCost / row.poolShares : 0;
      const costOfSold = avgCost * shares;
      row.totalSharesSold += shares;
      row.totalUSDFromSells += usdReceived;
      row.realizedPnl += usdReceived - costOfSold;
      row.poolShares = Math.max(0, row.poolShares - shares);
      row.poolCost = Math.max(0, row.poolCost - costOfSold);
    }
  }

  return Array.from(bySymbol.entries())
    .map(([symbol, data]) => ({
      symbol,
      totalSharesBought: data.totalSharesBought,
      avgBuyPrice: data.totalSharesBought > 0 ? data.totalUSDInvested / data.totalSharesBought : 0,
      totalUSDInvested: data.totalUSDInvested,
      totalSharesSold: data.totalSharesSold,
      totalUSDFromSells: data.totalUSDFromSells,
      realizedPnl: data.realizedPnl,
      currentSharesHeld: data.poolShares,
    }))
    .sort((a, b) => a.symbol.localeCompare(b.symbol));
}

// ── CSV export ────────────────────────────────────────────────────────────────

function downloadCSV(rows: string[][], filename: string) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function exportTradeHistory(rows: TradeRow[]) {
  downloadCSV(
    [
      ["Date", "Symbol", "Action", "Shares", "Price per Share", "Total USD"],
      ...rows.map((r) => [
        r.date,
        r.symbol,
        r.action,
        r.shares.toFixed(6),
        r.pricePerShare.toFixed(4),
        r.totalUSD.toFixed(2),
      ]),
    ],
    `wallbit-trade-history-${format(new Date(), "yyyy-MM-dd")}.csv`
  );
}

function exportPnlSummary(rows: PnlRow[]) {
  downloadCSV(
    [
      [
        "Symbol",
        "Total Shares Bought",
        "Avg Buy Price",
        "Total USD Invested",
        "Total Shares Sold",
        "Total USD from Sells",
        "Realized P&L",
        "Current Shares Held",
      ],
      ...rows.map((r) => [
        r.symbol,
        r.totalSharesBought.toFixed(6),
        r.avgBuyPrice.toFixed(4),
        r.totalUSDInvested.toFixed(2),
        r.totalSharesSold.toFixed(6),
        r.totalUSDFromSells.toFixed(2),
        r.realizedPnl.toFixed(2),
        r.currentSharesHeld.toFixed(6),
      ]),
    ],
    `wallbit-pnl-summary-${format(new Date(), "yyyy-MM-dd")}.csv`
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

const PREVIEW_LIMIT = 10;

function TradeHistorySection({ rows, loading }: { rows: TradeRow[]; loading: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? rows : rows.slice(0, PREVIEW_LIMIT);

  return (
    <div className="bg-wb-surface border border-wb-border rounded-2xl overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-wb-border">
        <div>
          <h2 className="text-sm font-semibold text-wb-text flex items-center gap-2">
            <FileText size={14} className="text-wb-blue" />
            Historial de Operaciones
          </h2>
          {!loading && (
            <p className="text-xs text-wb-muted mt-0.5">
              {rows.length} operaciones completadas · ordenadas por fecha
            </p>
          )}
        </div>
        <button
          onClick={() => exportTradeHistory(rows)}
          disabled={loading || rows.length === 0}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-wb-blue text-white text-xs font-semibold
            hover:opacity-90 transition-opacity disabled:opacity-40"
        >
          <Download size={12} />
          Export Trade History CSV
        </button>
      </div>

      {loading ? (
        <div className="p-6 space-y-2">
          {[...Array(5)].map((_, i) => <div key={i} className="shimmer h-9 rounded-lg" />)}
        </div>
      ) : rows.length === 0 ? (
        <p className="text-wb-muted text-sm text-center py-10">Sin operaciones</p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-wb-border">
                  {["Fecha", "Símbolo", "Acción", "Acciones", "Precio/Acción", "Total USD"].map((h) => (
                    <th
                      key={h}
                      className="text-left text-xs font-medium text-wb-muted px-5 py-3 first:pl-6 last:pr-6 last:text-right"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-wb-border">
                {visible.map((row, i) => (
                  <tr key={i} className="hover:bg-wb-border/20 transition-colors">
                    <td className="px-5 py-2.5 pl-6 text-wb-muted text-xs tabular-nums whitespace-nowrap">
                      {format(parseISO(row.date), "d MMM yyyy")}
                    </td>
                    <td className="px-5 py-2.5 font-mono text-xs font-semibold text-wb-text">
                      {row.symbol}
                    </td>
                    <td className="px-5 py-2.5">
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                          row.action === "BUY"
                            ? "bg-wb-green/10 text-wb-green"
                            : "bg-wb-red/10 text-wb-red"
                        }`}
                      >
                        {row.action}
                      </span>
                    </td>
                    <td className="px-5 py-2.5 text-wb-text text-xs tabular-nums">
                      {row.shares.toFixed(6)}
                    </td>
                    <td className="px-5 py-2.5 text-wb-text text-xs tabular-nums">
                      {formatCurrency(row.pricePerShare)}
                    </td>
                    <td className="px-5 py-2.5 pr-6 text-right text-xs tabular-nums font-semibold text-wb-text">
                      {formatCurrency(row.totalUSD)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {rows.length > PREVIEW_LIMIT && (
            <button
              onClick={() => setExpanded((v) => !v)}
              className="w-full flex items-center justify-center gap-1.5 py-3 text-xs text-wb-muted
                hover:text-wb-text transition-colors border-t border-wb-border"
            >
              {expanded ? (
                <><ChevronUp size={13} /> Mostrar menos</>
              ) : (
                <><ChevronDown size={13} /> Ver {rows.length - PREVIEW_LIMIT} operaciones más</>
              )}
            </button>
          )}
        </>
      )}
    </div>
  );
}

function PnlSummarySection({ rows, loading }: { rows: PnlRow[]; loading: boolean }) {
  const totalRealizedPnl = rows.reduce((s, r) => s + r.realizedPnl, 0);

  return (
    <div className="bg-wb-surface border border-wb-border rounded-2xl overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-wb-border">
        <div>
          <h2 className="text-sm font-semibold text-wb-text flex items-center gap-2">
            <FileBarChart size={14} className="text-wb-blue" />
            Resumen de P&amp;G por Símbolo
          </h2>
          {!loading && rows.length > 0 && (
            <p className="text-xs text-wb-muted mt-0.5">
              {rows.length} símbolos · P&G realizado total:{" "}
              <span className={totalRealizedPnl >= 0 ? "text-wb-green" : "text-wb-red"}>
                {totalRealizedPnl >= 0 ? "+" : ""}{formatCurrency(totalRealizedPnl)}
              </span>
            </p>
          )}
        </div>
        <button
          onClick={() => exportPnlSummary(rows)}
          disabled={loading || rows.length === 0}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-wb-blue text-white text-xs font-semibold
            hover:opacity-90 transition-opacity disabled:opacity-40"
        >
          <Download size={12} />
          Export P&amp;L Summary CSV
        </button>
      </div>

      {loading ? (
        <div className="p-6 space-y-2">
          {[...Array(5)].map((_, i) => <div key={i} className="shimmer h-9 rounded-lg" />)}
        </div>
      ) : rows.length === 0 ? (
        <p className="text-wb-muted text-sm text-center py-10">Sin operaciones</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-wb-border">
                {[
                  "Símbolo",
                  "Acc. Compradas",
                  "Precio Prom. Compra",
                  "Total Invertido",
                  "Acc. Vendidas",
                  "Total de Ventas",
                  "P&G Realizado",
                  "Acc. en Cartera",
                ].map((h, i) => (
                  <th
                    key={h}
                    className={`text-xs font-medium text-wb-muted px-4 py-3 whitespace-nowrap ${
                      i === 0 ? "pl-6 text-left" : "text-right"
                    } ${i === 7 ? "pr-6" : ""}`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-wb-border">
              {rows.map((row) => (
                <tr key={row.symbol} className="hover:bg-wb-border/20 transition-colors">
                  <td className="px-4 py-2.5 pl-6 font-mono text-xs font-bold text-wb-text">
                    {row.symbol}
                  </td>
                  <td className="px-4 py-2.5 text-right text-xs tabular-nums text-wb-muted">
                    {row.totalSharesBought.toFixed(4)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-xs tabular-nums text-wb-text">
                    {formatCurrency(row.avgBuyPrice)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-xs tabular-nums text-wb-text">
                    {formatCurrency(row.totalUSDInvested)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-xs tabular-nums text-wb-muted">
                    {row.totalSharesSold > 0 ? row.totalSharesSold.toFixed(4) : "—"}
                  </td>
                  <td className="px-4 py-2.5 text-right text-xs tabular-nums text-wb-text">
                    {row.totalSharesSold > 0 ? formatCurrency(row.totalUSDFromSells) : "—"}
                  </td>
                  <td className="px-4 py-2.5 text-right text-xs tabular-nums font-semibold">
                    {row.totalSharesSold > 0 ? (
                      <span className={row.realizedPnl >= 0 ? "text-wb-green" : "text-wb-red"}>
                        {row.realizedPnl >= 0 ? "+" : ""}{formatCurrency(row.realizedPnl)}
                      </span>
                    ) : (
                      <span className="text-wb-muted">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 pr-6 text-right text-xs tabular-nums text-wb-text font-medium">
                    {row.currentSharesHeld >= 0.001 ? row.currentSharesHeld.toFixed(4) : "0"}
                  </td>
                </tr>
              ))}
            </tbody>
            {rows.length > 1 && (
              <tfoot>
                <tr className="border-t border-wb-border bg-wb-border/20">
                  <td className="px-4 py-3 pl-6 text-xs font-semibold text-wb-muted" colSpan={3}>
                    Total
                  </td>
                  <td className="px-4 py-3 text-right text-xs tabular-nums font-bold text-wb-text">
                    {formatCurrency(rows.reduce((s, r) => s + r.totalUSDInvested, 0))}
                  </td>
                  <td className="px-4 py-3 text-right text-xs text-wb-muted" />
                  <td className="px-4 py-3 text-right text-xs tabular-nums font-bold text-wb-text">
                    {formatCurrency(rows.reduce((s, r) => s + r.totalUSDFromSells, 0))}
                  </td>
                  <td className="px-4 py-3 text-right text-xs tabular-nums font-bold">
                    <span className={totalRealizedPnl >= 0 ? "text-wb-green" : "text-wb-red"}>
                      {totalRealizedPnl >= 0 ? "+" : ""}{formatCurrency(totalRealizedPnl)}
                    </span>
                  </td>
                  <td className="px-4 py-3 pr-6" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function ReportesPage() {
  const [tradeRows, setTradeRows] = useState<TradeRow[]>([]);
  const [pnlRows, setPnlRows] = useState<PnlRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    async function load() {
      setLoading(true);
      setLoadError("");
      try {
        const all = await fetchAllTrades();
        setTradeRows(buildTradeRows(all));
        setPnlRows(buildPnlRows(all));
      } catch (e) {
        setLoadError(e instanceof Error ? e.message : "Error al cargar operaciones");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <div className="p-8 fade-in">
      {loadError && (
        <div className="flex items-start gap-3 bg-wb-red/10 border border-wb-red/30 rounded-xl p-4 mb-6">
          <AlertTriangle size={16} className="text-wb-red mt-0.5 shrink-0" />
          <p className="text-xs text-wb-muted">{loadError}</p>
        </div>
      )}

      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-wb-text">Reportes</h1>
        <p className="text-wb-muted text-sm mt-0.5">
          Exportá tu historial completo de operaciones y resumen de ganancias/pérdidas
        </p>
      </div>

      <div className="space-y-6">
        <TradeHistorySection rows={tradeRows} loading={loading} />
        <PnlSummarySection rows={pnlRows} loading={loading} />
      </div>
    </div>
  );
}
