"use client";

import { useEffect, useState } from "react";
import {
  LineChart as LineChartIcon,
  TrendingUp,
  TrendingDown,
  DollarSign,
  AlertTriangle,
} from "lucide-react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import MetricCard from "@/components/metric-card";
import HoldingsTable from "@/components/holdings-table";
import PortfolioChart from "@/components/portfolio-chart";
import {
  formatCurrency,
  formatPct,
  estimateAvgCost,
} from "@/lib/utils";
import type {
  StockBalance,
  Asset,
  TransactionListResponse,
  PortfolioPosition,
} from "@/lib/types";

const SECTOR_COLORS = [
  "#0b99ff", "#22c55e", "#f59e0b", "#a855f7",
  "#f43f5e", "#06b6d4", "#f97316", "#8b5cf6", "#71717a",
];

function buildSectorData(positions: PortfolioPosition[]) {
  const map = new Map<string, number>();
  for (const p of positions) {
    const sector = p.sector?.trim() || "Other";
    map.set(sector, (map.get(sector) ?? 0) + p.currentValue);
  }
  return Array.from(map.entries())
    .map(([sector, value]) => ({ sector, value }))
    .sort((a, b) => b.value - a.value);
}

function SectorTooltip({ active, payload }: { active?: boolean; payload?: { name: string; value: number; payload: { color: string } }[] }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="custom-tooltip">
      <p className="text-xs font-semibold" style={{ color: payload[0].payload.color }}>{payload[0].name}</p>
      <p className="font-semibold text-wb-text">{formatCurrency(payload[0].value)}</p>
    </div>
  );
}

async function apiFetch(path: string, params?: Record<string, string>) {
  const url = new URL(`/api/wallbit${path}`, window.location.origin);
  if (params)
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

export default function PortfolioPage() {
  const [positions, setPositions] = useState<PortfolioPosition[]>([]);
  const [investmentCash, setInvestmentCash] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  async function loadPortfolio() {
    setLoading(true);
    setLoadError("");
    try {
      const stocksRes = await apiFetch("/balance/stocks");

      const rawPositions = (stocksRes.data as StockBalance["data"]).filter(
        (p) => p.symbol !== "USD" && p.shares >= 0.001
      );
      const cash = (stocksRes.data as StockBalance["data"]).find(
        (p) => p.symbol === "USD"
      )?.shares ?? 0;
      setInvestmentCash(cash);

      // Fetch page 1, then remaining pages in parallel
      const firstTx: TransactionListResponse = await apiFetch("/transactions", {
        limit: "50",
        status: "COMPLETED",
        page: "1",
      });
      const txList: import("@/lib/types").Transaction[] = [...firstTx.data.data];
      if (firstTx.data.pages > 1) {
        const rest = await Promise.all(
          Array.from({ length: firstTx.data.pages - 1 }, (_, i) =>
            apiFetch("/transactions", {
              limit: "50",
              status: "COMPLETED",
              page: String(i + 2),
            }).then((r: TransactionListResponse) => r.data.data)
          )
        );
        rest.forEach((page) => txList.push(...page));
      }

      const assetResults = await Promise.allSettled(
        rawPositions.map((p) =>
          apiFetch(`/assets/${p.symbol}`).then((r) => r.data as Asset)
        )
      );

      const built: PortfolioPosition[] = rawPositions.map((p, i) => {
        const assetResult = assetResults[i];
        const asset =
          assetResult.status === "fulfilled" ? assetResult.value : null;
        const price = asset?.price ?? 0;
        const value = p.shares * price;
        const avgCost = estimateAvgCost(txList, p.symbol);
        const costBasis = avgCost ? avgCost * p.shares : undefined;
        const pnl = costBasis !== undefined ? value - costBasis : undefined;
        const pnlPct =
          costBasis && pnl !== undefined ? (pnl / costBasis) * 100 : undefined;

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
      setLoadError(e instanceof Error ? e.message : "Error al cargar el portafolio");
    } finally {
      setLoading(false);
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadPortfolio(); }, []);

  // Computed — equities only (shares × price from /balance/stocks + /assets/{symbol})
  const sectorData = buildSectorData(positions);
  const equitiesValue = positions.reduce((s, p) => s + p.currentValue, 0);
  const totalPnl = positions.reduce((s, p) => s + (p.pnl ?? 0), 0);
  const totalCost = positions.reduce(
    (s, p) => s + (p.avgCost ? p.avgCost * p.shares : 0),
    0
  );
  const totalPnlPct = totalCost > 0 ? (totalPnl / totalCost) * 100 : 0;

  return (
    <div className="p-8 fade-in">
      {loadError && (
        <div className="flex items-start gap-3 bg-wb-red/10 border border-wb-red/30 rounded-xl p-4 mb-6">
          <AlertTriangle size={16} className="text-wb-red mt-0.5 shrink-0" />
          <p className="text-xs text-wb-muted">{loadError}</p>
        </div>
      )}
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-wb-text">Portafolio</h1>
        <p className="text-wb-muted text-sm mt-0.5">
          Holdings y rendimiento ·{" "}
          <span className="text-wb-muted/60">precios al cierre anterior</span>
        </p>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <MetricCard
          label="Valor Acciones"
          value={formatCurrency(equitiesValue)}
          sub={`${positions.length} posiciones · al cierre anterior`}
          icon={<LineChartIcon size={16} />}
          loading={loading}
          accent
        />
        <MetricCard
          label="Efectivo Disponible"
          value={formatCurrency(investmentCash)}
          sub="Listo para invertir"
          icon={<DollarSign size={16} />}
          loading={loading}
        />
        <MetricCard
          label="P&G Total"
          value={formatCurrency(totalPnl)}
          sub={formatPct(totalPnlPct)}
          subPositive={totalPnl >= 0}
          icon={totalPnl >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
          loading={loading}
        />
      </div>

      {/* Holdings + Allocation */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
        <div className="xl:col-span-2 bg-wb-surface border border-wb-border rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-wb-text mb-4">Holdings</h2>
          <HoldingsTable
            positions={positions}
            loading={loading}
            onSelect={() => {}}
            selectedSymbol={undefined}
          />
        </div>

        <div className="bg-wb-surface border border-wb-border rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-wb-text mb-4">Asignación</h2>
          <PortfolioChart positions={positions} loading={loading} />
        </div>
      </div>

      {/* Sector breakdown */}
      <div className="bg-wb-surface border border-wb-border rounded-2xl p-6">
        <h2 className="text-sm font-semibold text-wb-text mb-6">Asignación por Sector</h2>

        {loading ? (
          <div className="flex flex-col xl:flex-row gap-8">
            <div className="shimmer h-52 w-52 rounded-full mx-auto xl:mx-0 shrink-0" />
            <div className="flex-1 space-y-3 pt-2">
              {[...Array(5)].map((_, i) => <div key={i} className="shimmer h-8 rounded-lg" />)}
            </div>
          </div>
        ) : sectorData.length === 0 ? (
          <p className="text-wb-muted text-sm">Sin datos de sector</p>
        ) : (
          <div className="flex flex-col xl:flex-row gap-8 items-center xl:items-start">
            {/* Donut chart */}
            <div className="shrink-0 w-full xl:w-56">
              <ResponsiveContainer width="100%" height={224}>
                <PieChart>
                  <Pie
                    data={sectorData}
                    dataKey="value"
                    nameKey="sector"
                    cx="50%"
                    cy="50%"
                    innerRadius={64}
                    outerRadius={96}
                    paddingAngle={2}
                  >
                    {sectorData.map((_, i) => (
                      <Cell key={i} fill={SECTOR_COLORS[i % SECTOR_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={<SectorTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Sector list */}
            <div className="flex-1 w-full space-y-3">
              {sectorData.map(({ sector, value }, i) => {
                const pct = equitiesValue > 0 ? (value / equitiesValue) * 100 : 0;
                const color = SECTOR_COLORS[i % SECTOR_COLORS.length];
                return (
                  <div key={sector}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="flex items-center gap-2 text-wb-muted">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                        {sector}
                        <span className="text-wb-muted/50">{pct.toFixed(1)}%</span>
                      </span>
                      <span className="font-semibold text-wb-text tabular-nums">
                        {formatCurrency(value)}
                      </span>
                    </div>
                    <div className="h-1.5 bg-wb-border rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%`, backgroundColor: color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
