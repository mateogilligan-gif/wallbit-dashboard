"use client";

import { useEffect, useState } from "react";
import { Coins, Calendar, TrendingUp, DollarSign, AlertTriangle } from "lucide-react";
import MetricCard from "@/components/metric-card";
import { formatCurrency } from "@/lib/utils";
import type { StockBalance, Asset } from "@/lib/types";

async function apiFetch(path: string) {
  const url = new URL(`/api/wallbit${path}`, window.location.origin);
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

interface DividendPosition {
  symbol: string;
  name: string;
  logo_url?: string;
  shares: number;
  currentPrice: number;
  dividendPerShare: number;   // annual
  dividendYield: number;      // percent
  annualIncome: number;       // dividendPerShare × shares
  exDate?: string;
  paymentDate?: string;
}

export default function DividendosPage() {
  const [positions, setPositions] = useState<DividendPosition[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  async function loadData() {
    setLoading(true);
    setLoadError("");
    try {
      const stocksRes = await apiFetch("/balance/stocks");
      const rawPositions = (stocksRes.data as StockBalance["data"]).filter(
        (p) => p.symbol !== "USD" && p.shares > 0
      );

      const results = await Promise.allSettled(
        rawPositions.map(async (p) => {
          const assetRes = await apiFetch(`/assets/${p.symbol}`);
          const asset = assetRes.data as Asset;
          const div = asset.dividend;

          const annualDPS = div?.amount ?? 0;
          const divYield = div?.yield ?? 0;
          const annualIncome = annualDPS * p.shares;

          return {
            symbol: p.symbol,
            name: asset.name ?? p.symbol,
            logo_url: asset.logo_url,
            shares: p.shares,
            currentPrice: asset.price ?? 0,
            dividendPerShare: annualDPS,
            dividendYield: divYield,
            annualIncome,
            exDate: div?.ex_date ?? undefined,
            paymentDate: div?.payment_date ?? undefined,
          } as DividendPosition;
        })
      );

      const built = results
        .filter((r) => r.status === "fulfilled")
        .map((r) => (r as PromiseFulfilledResult<DividendPosition>).value)
        .filter((p) => p.dividendPerShare > 0)
        .sort((a, b) => b.annualIncome - a.annualIncome);

      setPositions(built);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Error al cargar dividendos");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadData(); }, []);

  const totalAnnual = positions.reduce((s, p) => s + p.annualIncome, 0);
  const totalMonthly = totalAnnual / 12;
  const totalQuarterly = totalAnnual / 4;
  const avgYield = positions.length > 0
    ? positions.reduce((s, p) => s + p.dividendYield, 0) / positions.length
    : 0;

  // Upcoming payments (next 90 days)
  const today = new Date();
  const in90 = new Date(today.getTime() + 90 * 24 * 60 * 60 * 1000);
  const upcoming = positions
    .filter((p) => {
      if (!p.paymentDate) return false;
      const d = new Date(p.paymentDate);
      return d >= today && d <= in90;
    })
    .sort((a, b) => new Date(a.paymentDate!).getTime() - new Date(b.paymentDate!).getTime());

  return (
    <div className="p-8 fade-in">
      {loadError && (
        <div className="flex items-start gap-3 bg-wb-red/10 border border-wb-red/30 rounded-xl p-4 mb-6">
          <AlertTriangle size={16} className="text-wb-red mt-0.5 shrink-0" />
          <p className="text-xs text-wb-muted">{loadError}</p>
        </div>
      )}
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-wb-text">Dividendos</h1>
        <p className="text-wb-muted text-sm mt-0.5">Ingreso proyectado de tus posiciones que pagan dividendos</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        <MetricCard
          label="Ingreso Anual"
          value={formatCurrency(totalAnnual)}
          sub={`De ${positions.length} posiciones`}
          icon={<Coins size={16} />}
          loading={loading}
          accent
        />
        <MetricCard
          label="Mensual (prom)"
          value={formatCurrency(totalMonthly)}
          sub="Anual ÷ 12"
          icon={<DollarSign size={16} />}
          loading={loading}
        />
        <MetricCard
          label="Trimestral (prom)"
          value={formatCurrency(totalQuarterly)}
          sub="Anual ÷ 4"
          icon={<TrendingUp size={16} />}
          loading={loading}
        />
        <MetricCard
          label="Rendimiento Prom"
          value={`${avgYield.toFixed(2)}%`}
          sub="Entre acciones con dividendo"
          icon={<Calendar size={16} />}
          loading={loading}
        />
      </div>

      {/* Upcoming payments */}
      {upcoming.length > 0 && (
        <div className="bg-wb-surface border border-wb-blue/20 rounded-2xl p-6 mb-6">
          <h2 className="text-sm font-semibold text-wb-text mb-4 flex items-center gap-2">
            <Calendar size={14} className="text-wb-blue" />
            Próximos Pagos (90 días)
          </h2>
          <div className="space-y-3">
            {upcoming.map((p) => (
              <div key={p.symbol} className="flex items-center gap-4">
                <div className="w-8 h-8 rounded-lg bg-wb-border overflow-hidden shrink-0 flex items-center justify-center">
                  {p.logo_url
                    ? <img src={p.logo_url} alt={p.symbol} className="w-full h-full object-contain" />
                    : <span className="text-xs font-bold text-wb-muted">{p.symbol[0]}</span>}
                </div>
                <div className="flex-1">
                  <span className="font-mono text-sm font-semibold text-wb-text">{p.symbol}</span>
                  <span className="text-xs text-wb-muted ml-2">Pago: {new Date(p.paymentDate!).toLocaleDateString("es-AR", { month: "short", day: "numeric" })}</span>
                </div>
                <span className="text-sm font-semibold text-wb-green">+{formatCurrency(p.annualIncome / 4)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Full table */}
      <div className="bg-wb-surface border border-wb-border rounded-2xl overflow-hidden">
        <div className="px-6 py-3 border-b border-wb-border">
          <h2 className="text-xs font-semibold text-wb-muted uppercase tracking-wider">Todas las posiciones con dividendo</h2>
        </div>
        {loading ? (
          <div className="p-6 space-y-3">
            {[...Array(5)].map((_, i) => <div key={i} className="shimmer h-12 rounded-lg" />)}
          </div>
        ) : positions.length === 0 ? (
          <div className="p-12 text-center">
            <Coins size={32} className="text-wb-muted mx-auto mb-3" />
            <p className="text-wb-text font-medium mb-1">Sin posiciones con dividendo</p>
            <p className="text-xs text-wb-muted">Tus posiciones actuales no tienen datos de dividendo o no pagan dividendos</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-wb-border">
                  {["Acción", "Acciones", "Div / Acción (anual)", "Rendimiento", "Ingreso Anual", "Trimestral", "Ex-Date", "Pago"].map((h) => (
                    <th key={h} className="text-left text-xs font-medium text-wb-muted px-5 py-3 first:pl-6 last:pr-6 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-wb-border">
                {positions.map((p) => (
                  <tr key={p.symbol} className="hover:bg-wb-border/20 transition-colors">
                    <td className="px-5 py-4 first:pl-6">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-wb-border overflow-hidden shrink-0 flex items-center justify-center">
                          {p.logo_url
                            ? <img src={p.logo_url} alt={p.symbol} className="w-full h-full object-contain" />
                            : <span className="text-xs font-bold text-wb-muted">{p.symbol[0]}</span>}
                        </div>
                        <div>
                          <p className="font-mono font-semibold text-wb-text">{p.symbol}</p>
                          <p className="text-xs text-wb-muted truncate max-w-[120px]">{p.name}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 tabular-nums text-wb-text">{p.shares.toFixed(4)}</td>
                    <td className="px-5 py-4 tabular-nums text-wb-text">{formatCurrency(p.dividendPerShare)}</td>
                    <td className="px-5 py-4 tabular-nums text-wb-green font-semibold">{p.dividendYield.toFixed(2)}%</td>
                    <td className="px-5 py-4 tabular-nums font-semibold text-wb-text">{formatCurrency(p.annualIncome)}</td>
                    <td className="px-5 py-4 tabular-nums text-wb-muted">{formatCurrency(p.annualIncome / 4)}</td>
                    <td className="px-5 py-4 text-wb-muted text-xs whitespace-nowrap">
                      {p.exDate ? new Date(p.exDate).toLocaleDateString("es-AR", { month: "short", day: "numeric", year: "2-digit" }) : "—"}
                    </td>
                    <td className="px-5 py-4 last:pr-6 text-wb-muted text-xs whitespace-nowrap">
                      {p.paymentDate ? new Date(p.paymentDate).toLocaleDateString("es-AR", { month: "short", day: "numeric", year: "2-digit" }) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-wb-border bg-wb-border/20">
                  <td colSpan={4} className="px-5 py-3 pl-6 text-xs font-semibold text-wb-muted">Total</td>
                  <td className="px-5 py-3 tabular-nums font-bold text-wb-green">{formatCurrency(totalAnnual)}</td>
                  <td className="px-5 py-3 tabular-nums font-bold text-wb-text">{formatCurrency(totalQuarterly)}</td>
                  <td colSpan={2} className="px-5 py-3 pr-6" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
