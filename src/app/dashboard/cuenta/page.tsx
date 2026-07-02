"use client";

import { useEffect, useState } from "react";
import {
  ComposedChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { Wallet, ArrowDownLeft, ArrowUpRight, TrendingUp, AlertTriangle } from "lucide-react";
import MetricCard from "@/components/metric-card";
import { formatCurrency, pnlColor } from "@/lib/utils";
import type { CheckingBalance, Transaction, TransactionListResponse } from "@/lib/types";

async function apiFetch(path: string, params?: Record<string, string>) {
  const url = new URL(`/api/wallbit${path}`, window.location.origin);
  if (params) Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

interface BalancePoint {
  date: string;
  balance: number;
  label: string;
}

export default function CuentaPage() {
  const [currentBalance, setCurrentBalance] = useState(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [balanceHistory, setBalanceHistory] = useState<BalancePoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [range, setRange] = useState<"3mo" | "6mo" | "1y" | "all">("1y");

  async function loadData() {
    setLoading(true);
    setLoadError("");
    try {
      const checkingRes = await apiFetch("/balance/checking");
      const usdBalance = (checkingRes.data as CheckingBalance["data"]).find(
        (b) => b.currency === "USD"
      )?.amount ?? 0;
      setCurrentBalance(usdBalance);

      // Load all cash transactions — page 1 then remaining in parallel
      const firstTx: TransactionListResponse = await apiFetch("/transactions", {
        limit: "50",
        status: "COMPLETED",
        page: "1",
      });
      const collected: Transaction[] = [...firstTx.data.data];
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
        rest.forEach((page) => collected.push(...page));
      }

      setTransactions(collected);

      // Reconstruct balance history by working backwards from current balance
      const cashTx = collected
        .filter((tx) =>
          ["DEPOSIT", "DEPOSIT_CRYPTO", "WITHDRAWAL_LOCAL", "WITHDRAWAL_CRYPTO", "FEE"].includes(tx.type)
        )
        .sort((a, b) => b.created_at.localeCompare(a.created_at)); // newest first

      const points: BalancePoint[] = [];
      let runningBalance = usdBalance;

      // Add today
      points.push({
        date: new Date().toISOString().slice(0, 10),
        balance: runningBalance,
        label: "Today",
      });

      for (const tx of cashTx) {
        const date = tx.created_at.slice(0, 10);
        const isIn = ["DEPOSIT", "DEPOSIT_CRYPTO"].includes(tx.type);
        const amount = isIn ? tx.dest_amount : tx.source_amount;

        // Before this tx, balance was different
        runningBalance = isIn ? runningBalance - amount : runningBalance + amount;

        points.push({
          date,
          balance: Math.max(0, runningBalance),
          label: date,
        });
      }

      // Sort oldest → newest
      const sorted = points
        .sort((a, b) => a.date.localeCompare(b.date))
        .reduce<BalancePoint[]>((acc, p) => {
          // Keep only the last value per day
          const last = acc[acc.length - 1];
          if (last?.date === p.date) {
            acc[acc.length - 1] = p;
          } else {
            acc.push(p);
          }
          return acc;
        }, []);

      setBalanceHistory(sorted);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Error al cargar la cuenta");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadData(); }, []);

  // Filter by range
  const cutoff = (() => {
    const d = new Date();
    if (range === "3mo") d.setMonth(d.getMonth() - 3);
    else if (range === "6mo") d.setMonth(d.getMonth() - 6);
    else if (range === "1y") d.setFullYear(d.getFullYear() - 1);
    else return null;
    return d.toISOString().slice(0, 10);
  })();

  const filteredHistory = cutoff
    ? balanceHistory.filter((p) => p.date >= cutoff)
    : balanceHistory;

  // Cash flow stats
  const deposits = transactions.filter((tx) => ["DEPOSIT", "DEPOSIT_CRYPTO"].includes(tx.type));
  const withdrawals = transactions.filter((tx) => ["WITHDRAWAL_LOCAL", "WITHDRAWAL_CRYPTO"].includes(tx.type));
  const totalDeposited = deposits.reduce((s, tx) => s + tx.dest_amount, 0);
  const totalWithdrawn = withdrawals.reduce((s, tx) => s + tx.source_amount, 0);

  const startBalance = filteredHistory[0]?.balance ?? 0;
  const balanceChange = currentBalance - startBalance;

  const recentCash = transactions
    .filter((tx) =>
      ["DEPOSIT", "DEPOSIT_CRYPTO", "WITHDRAWAL_LOCAL", "WITHDRAWAL_CRYPTO"].includes(tx.type)
    )
    .slice(0, 20);

  const RANGES = [
    { label: "3M", value: "3mo" as const },
    { label: "6M", value: "6mo" as const },
    { label: "1Y", value: "1y" as const },
    { label: "Todo", value: "all" as const },
  ];

  return (
    <div className="p-8 fade-in">
      {loadError && (
        <div className="flex items-start gap-3 bg-wb-red/10 border border-wb-red/30 rounded-xl p-4 mb-6">
          <AlertTriangle size={16} className="text-wb-red mt-0.5 shrink-0" />
          <p className="text-xs text-wb-muted">{loadError}</p>
        </div>
      )}
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-wb-text">Cuenta</h1>
        <p className="text-wb-muted text-sm mt-0.5">Historial del saldo USD reconstruido a partir de las transacciones</p>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <MetricCard
          label="Saldo Actual"
          value={formatCurrency(currentBalance)}
          sub="Cuenta USD"
          icon={<Wallet size={16} />}
          loading={loading}
          accent
        />
        <MetricCard
          label="Total Depositado"
          value={formatCurrency(totalDeposited)}
          sub={`${deposits.length} depósitos`}
          icon={<ArrowDownLeft size={16} />}
          loading={loading}
        />
        <MetricCard
          label="Total Retirado"
          value={formatCurrency(totalWithdrawn)}
          sub={`${withdrawals.length} retiros`}
          icon={<ArrowUpRight size={16} />}
          loading={loading}
        />
      </div>

      {/* Balance chart */}
      <div className="bg-wb-surface border border-wb-border rounded-2xl p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-semibold text-wb-text">Saldo en el Tiempo</h2>
            {!loading && filteredHistory.length > 0 && (
              <p className={`text-xs mt-0.5 ${pnlColor(balanceChange)}`}>
                {balanceChange >= 0 ? "+" : ""}{formatCurrency(balanceChange)} en el período seleccionado
              </p>
            )}
          </div>
          <div className="flex gap-1">
            {RANGES.map((r) => (
              <button
                key={r.value}
                onClick={() => setRange(r.value)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  range === r.value
                    ? "bg-wb-blue text-white"
                    : "bg-wb-border text-wb-muted hover:text-wb-text"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="shimmer h-52 rounded-xl" />
        ) : filteredHistory.length < 2 ? (
          <div className="h-52 flex items-center justify-center">
            <p className="text-wb-muted text-sm">No hay suficientes datos para el período seleccionado</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <ComposedChart data={filteredHistory} margin={{ top: 4, right: 0, left: -8, bottom: 0 }}>
              <defs>
                <linearGradient id="balGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0b99ff" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#0b99ff" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="date"
                tickFormatter={(d) => new Date(d).toLocaleDateString("es-AR", { month: "short", year: "2-digit" })}
                tick={{ fill: "#71717a", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tick={{ fill: "#71717a", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
              />
              <Tooltip
                contentStyle={{ background: "#111", border: "1px solid #1c1c1c", borderRadius: 8, fontSize: 12, color: "#f4f4f5" }}
                formatter={(v: number) => [formatCurrency(v), "Balance"]}
                labelFormatter={(l) => new Date(l).toLocaleDateString("es-AR", { month: "long", day: "numeric", year: "numeric" })}
              />
              <ReferenceLine y={currentBalance} stroke="#0b99ff" strokeDasharray="4 4" strokeOpacity={0.4} />
              <Area type="stepAfter" dataKey="balance" stroke="#0b99ff" strokeWidth={2} fill="url(#balGrad)" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Recent cash transactions */}
      <div className="bg-wb-surface border border-wb-border rounded-2xl overflow-hidden">
        <div className="px-6 py-3 border-b border-wb-border">
          <h2 className="text-xs font-semibold text-wb-muted uppercase tracking-wider">Últimos Movimientos</h2>
        </div>
        {loading ? (
          <div className="p-6 space-y-3">
            {[...Array(5)].map((_, i) => <div key={i} className="shimmer h-10 rounded-lg" />)}
          </div>
        ) : recentCash.length === 0 ? (
          <p className="text-wb-muted text-sm text-center py-8">No se encontraron movimientos de efectivo</p>
        ) : (
          <div className="divide-y divide-wb-border">
            {recentCash.map((tx) => {
              const isIn = ["DEPOSIT", "DEPOSIT_CRYPTO"].includes(tx.type);
              const amount = isIn ? tx.dest_amount : tx.source_amount;
              const label = tx.type === "DEPOSIT" ? "Depósito" : tx.type === "DEPOSIT_CRYPTO" ? "Depósito Cripto" : tx.type === "WITHDRAWAL_LOCAL" ? "Retiro" : "Retiro Cripto";
              return (
                <div key={tx.uuid} className="flex items-center gap-4 px-6 py-4 hover:bg-wb-border/20 transition-colors">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${isIn ? "bg-wb-green/10" : "bg-wb-red/10"}`}>
                    {isIn ? <ArrowDownLeft size={14} className="text-wb-green" /> : <ArrowUpRight size={14} className="text-wb-red" />}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-wb-text">{label}</p>
                    <p className="text-xs text-wb-muted">
                      {new Date(tx.created_at).toLocaleDateString("es-AR", { month: "short", day: "numeric", year: "numeric" })}
                    </p>
                  </div>
                  <span className={`font-semibold tabular-nums ${isIn ? "text-wb-green" : "text-wb-red"}`}>
                    {isIn ? "+" : "-"}{formatCurrency(amount)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
