"use client";

import { useEffect, useState } from "react";
import {
  Wallet,
  LineChart,
  CreditCard,
  TrendingUp,
  RefreshCw,
  AlertTriangle,
  Bell,
  X,
} from "lucide-react";
import Link from "next/link";
import MetricCard from "@/components/metric-card";
import TransactionList from "@/components/transaction-list";
import PortfolioChart from "@/components/portfolio-chart";
import {
  formatCurrency,
  currentMonthRange,
  aggregateDailySpending,
  estimateAvgCost,
} from "@/lib/utils";
import { useTriggeredAlerts } from "@/hooks/use-triggered-alerts";
import type {
  CheckingBalance,
  StockBalance,
  Asset,
  TransactionListResponse,
  PortfolioPosition,
  Transaction,
} from "@/lib/types";

async function apiFetch(path: string, params?: Record<string, string>) {
  const url = new URL(`/api/wallbit${path}`, window.location.origin);
  if (params)
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`API error ${res.status}`);
  return res.json();
}

const BANNER_DISMISSED_KEY = "wb_alert_banner_dismissed";

export default function OverviewPage() {
  const [checking, setChecking] = useState<CheckingBalance | null>(null);
  const [stocks, setStocks] = useState<StockBalance | null>(null);
  const [positions, setPositions] = useState<PortfolioPosition[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [bannerDismissed, setBannerDismissed] = useState(true); // start hidden until we check sessionStorage
  const { count: alertCount, triggeredSymbols } = useTriggeredAlerts();

  useEffect(() => {
    const dismissed = sessionStorage.getItem(BANNER_DISMISSED_KEY) === "true";
    setBannerDismissed(dismissed);
  }, []);

  function dismissBanner() {
    sessionStorage.setItem(BANNER_DISMISSED_KEY, "true");
    setBannerDismissed(true);
  }

  async function load() {
    setLoadError("");
    try {
      const [checkingRes, stocksRes] = await Promise.all([
        apiFetch("/balance/checking"),
        apiFetch("/balance/stocks"),
      ]);
      setChecking(checkingRes);
      setStocks(stocksRes);

      // Load asset prices for each position
      const positionList = (stocksRes.data as StockBalance["data"]).filter(
        (p) => p.symbol !== "USD" && p.shares >= 0.001
      );

      // Fetch asset prices and all transaction pages in parallel
      const firstTxRes: TransactionListResponse = await apiFetch("/transactions", {
        limit: "50",
        status: "COMPLETED",
        page: "1",
      });
      const txList: import("@/lib/types").Transaction[] = [...firstTxRes.data.data];

      const [assetResults] = await Promise.all([
        Promise.allSettled(
          positionList.map((p) =>
            apiFetch(`/assets/${p.symbol}`).then((r) => r.data as Asset)
          )
        ),
        (async () => {
          if (firstTxRes.data.pages > 1) {
            const rest = await Promise.all(
              Array.from({ length: firstTxRes.data.pages - 1 }, (_, i) =>
                apiFetch("/transactions", {
                  limit: "50",
                  status: "COMPLETED",
                  page: String(i + 2),
                }).then((r: TransactionListResponse) => r.data.data)
              )
            );
            rest.forEach((page) => txList.push(...page));
          }
        })(),
      ]);

      setTransactions(txList);

      const built: PortfolioPosition[] = positionList.map((p, i) => {
        const assetResult = assetResults[i];
        const asset =
          assetResult.status === "fulfilled" ? assetResult.value : null;
        const price = asset?.price ?? 0;
        const value = p.shares * price;
        const avgCost = estimateAvgCost(txList, p.symbol);
        const pnl = avgCost ? value - avgCost * p.shares : undefined;
        const pnlPct =
          avgCost && pnl !== undefined
            ? (pnl / (avgCost * p.shares)) * 100
            : undefined;

        return {
          symbol: p.symbol,
          shares: p.shares,
          currentPrice: price,
          currentValue: value,
          name: asset?.name,
          logo_url: asset?.logo_url,
          sector: asset?.sector ?? undefined,
          avgCost,
          pnl,
          pnlPct,
        };
      });

      setPositions(built);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Error al cargar datos");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function handleRefresh() {
    setRefreshing(true);
    load();
  }

  // Computed values
  const usdBalance =
    checking?.data.find((b) => b.currency === "USD")?.amount ?? 0;
  const investmentUSD =
    stocks?.data.find((b) => b.symbol === "USD")?.shares ?? 0;
  const portfolioValue =
    positions.reduce((s, p) => s + p.currentValue, 0) + investmentUSD;
  const totalNetWorth = usdBalance + portfolioValue;

  const { from, to } = currentMonthRange();
  const monthlySpending = aggregateDailySpending(transactions, from, to).reduce(
    (s, d) => s + d.amount,
    0
  );

  const totalPnl = positions.reduce((s, p) => s + (p.pnl ?? 0), 0);

  return (
    <div className="p-8 fade-in">
      {alertCount > 0 && !bannerDismissed && (
        <div className="flex items-center gap-3 bg-wb-amber/10 border border-wb-amber/30 rounded-xl px-4 py-3 mb-4">
          <Bell size={14} className="text-wb-amber shrink-0" />
          <p className="text-sm text-wb-amber flex-1">
            <span className="font-semibold">{alertCount} {alertCount === 1 ? "alerta" : "alertas"} activa{alertCount === 1 ? "" : "s"}</span>
            {triggeredSymbols.length > 0 && (
              <span className="text-wb-amber/70"> · {triggeredSymbols.join(", ")}</span>
            )}
            {" — "}
            <Link href="/dashboard/alertas" className="underline underline-offset-2 hover:text-wb-amber/80 transition-colors">
              Ver alertas
            </Link>
          </p>
          <button
            onClick={dismissBanner}
            className="text-wb-amber/60 hover:text-wb-amber transition-colors"
            aria-label="Cerrar"
          >
            <X size={14} />
          </button>
        </div>
      )}
      {loadError && (
        <div className="flex items-start gap-3 bg-wb-red/10 border border-wb-red/30 rounded-xl p-4 mb-6">
          <AlertTriangle size={16} className="text-wb-red mt-0.5 shrink-0" />
          <p className="text-xs text-wb-muted">{loadError}</p>
        </div>
      )}
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-wb-text">Inicio</h1>
          <p className="text-wb-muted text-sm mt-0.5">
            Tu resumen financiero
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-wb-surface border border-wb-border
            text-wb-muted hover:text-wb-text text-sm transition-colors disabled:opacity-50"
        >
          <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
          Actualizar
        </button>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        <MetricCard
          label="Patrimonio Neto"
          value={formatCurrency(totalNetWorth)}
          sub="Cuenta + Portafolio"
          icon={<Wallet size={16} />}
          loading={loading}
          accent
        />
        <MetricCard
          label="Valor del Portafolio"
          value={formatCurrency(portfolioValue)}
          sub={`${positions.length} posiciones`}
          icon={<LineChart size={16} />}
          loading={loading}
        />
        <MetricCard
          label="Gastos Este Mes"
          value={formatCurrency(monthlySpending)}
          sub="De transacciones completadas"
          icon={<CreditCard size={16} />}
          loading={loading}
        />
        <MetricCard
          label="P&G No Realizado"
          value={formatCurrency(totalPnl)}
          sub={
            totalPnl >= 0
              ? "Ganancia en posiciones actuales"
              : "Pérdida en posiciones actuales"
          }
          subPositive={totalPnl >= 0}
          icon={<TrendingUp size={16} />}
          loading={loading}
        />
      </div>

      {/* Charts + Transactions */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Portfolio Allocation */}
        <div className="xl:col-span-1 bg-wb-surface border border-wb-border rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-wb-text mb-4">
            Asignación del Portafolio
          </h2>
          <PortfolioChart positions={positions} loading={loading} />

          {/* USD cash */}
          {!loading && investmentUSD > 0 && (
            <p className="text-xs text-wb-muted text-center mt-2">
              +{formatCurrency(investmentUSD)} en efectivo disponible para invertir
            </p>
          )}
        </div>

        {/* Recent Transactions */}
        <div className="xl:col-span-2 bg-wb-surface border border-wb-border rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-wb-text">
              Últimas Transacciones
            </h2>
            <a
              href="/dashboard/gastos"
              className="text-xs text-wb-blue hover:underline"
            >
              Ver todo →
            </a>
          </div>
          <TransactionList
            transactions={transactions.slice(0, 8)}
            loading={loading}
          />
        </div>
      </div>

      {/* Accounts detail */}
      {!loading && (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-wb-surface border border-wb-border rounded-2xl p-6">
            <h3 className="text-xs font-medium text-wb-muted uppercase tracking-wider mb-4">
              Cuenta Corriente
            </h3>
            <div className="space-y-2">
              {checking?.data.map((b) => (
                <div key={b.currency} className="flex justify-between text-sm">
                  <span className="text-wb-muted">{b.currency}</span>
                  <span className="font-semibold text-wb-text">
                    {formatCurrency(b.amount, b.currency)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-wb-surface border border-wb-border rounded-2xl p-6">
            <h3 className="text-xs font-medium text-wb-muted uppercase tracking-wider mb-4">
              Cuenta de Inversión
            </h3>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-wb-muted">Efectivo (USD)</span>
                <span className="font-semibold text-wb-text">
                  {formatCurrency(investmentUSD)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-wb-muted">Acciones</span>
                <span className="font-semibold text-wb-text">
                  {formatCurrency(
                    positions.reduce((s, p) => s + p.currentValue, 0)
                  )}
                </span>
              </div>
              <div className="flex justify-between text-sm pt-2 border-t border-wb-border">
                <span className="text-wb-muted font-medium">Total</span>
                <span className="font-bold text-wb-blue">
                  {formatCurrency(portfolioValue)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
