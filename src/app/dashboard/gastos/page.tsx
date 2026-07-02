"use client";

import { useEffect, useState } from "react";
import { format, subMonths, addMonths, startOfMonth, endOfMonth, getDate, parseISO, getDaysInMonth } from "date-fns";
import { es } from "date-fns/locale";
import {
  CreditCard, ChevronLeft, ChevronRight, AlertTriangle,
  TrendingDown, Hash, Calendar, DollarSign,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie, Legend,
} from "recharts";
import MetricCard from "@/components/metric-card";
import { formatCurrency } from "@/lib/utils";
import type { Transaction, TransactionListResponse } from "@/lib/types";

// ── Types ─────────────────────────────────────────────────────────────────────

type Category =
  | "Comida"
  | "Transporte"
  | "Compras"
  | "Entretenimiento"
  | "Salud"
  | "Servicios"
  | "Otro";

// ── Category config ───────────────────────────────────────────────────────────

const CATEGORY_CONFIG: Record<Category, { color: string; keywords: string[] }> = {
  Comida: {
    color: "#f97316",
    keywords: ["pizza", "restaurant", "restauran", "cafe", "coffee", "food", "burger", "sushi",
      "uber eats", "rappi", "pedidos", "pedidosya", "mcdonalds", "starbucks", "subway",
      "delivery", "panaderia", "heladeria", "rotiseria", "sandwicheria", "almuerzo", "cena",
      "desayuno", "comida", "grill", "bar", "bistro", "cantina"],
  },
  Transporte: {
    color: "#0b99ff",
    keywords: ["uber", "taxi", "cabify", "subte", "bus", "tren", "peaje", "nafta", "shell",
      "ypf", "axion", "combustible", "fuel", "autopista", "colectivo", "metrobus",
      "vtc", "transfer", "parking", "garage", "remis"],
  },
  Compras: {
    color: "#eab308",
    keywords: ["amazon", "mercadolibre", "mercado libre", "tienda", "shop", "store", "zara",
      "nike", "adidas", "h&m", "falabella", "fravega", "garbarino", "easy",
      "home depot", "ikea", "sodimac", "ropa", "clothes", "purchase", "compra"],
  },
  Entretenimiento: {
    color: "#a855f7",
    keywords: ["netflix", "spotify", "disney", "youtube", "cinema", "cine", "theater",
      "hbo", "prime", "twitch", "steam", "playstation", "xbox", "nintendo",
      "gaming", "game", "teatro", "show", "evento", "concierto", "concert"],
  },
  Salud: {
    color: "#22c55e",
    keywords: ["farmacia", "pharmacy", "doctor", "medico", "hospital", "clinica",
      "salud", "health", "dentista", "psicologo", "gym", "fitness",
      "osde", "swiss medical", "prepaga", "obra social"],
  },
  Servicios: {
    color: "#06b6d4",
    keywords: ["internet", "luz", "gas", "agua", "telefono", "claro", "personal",
      "movistar", "telecom", "fibertel", "arnet", "cable", "edesur", "edenor",
      "aysa", "hosting", "domain", "phone"],
  },
  Otro: { color: "#71717a", keywords: [] },
};

const EXPENSE_TYPES = new Set(["CARD_PAYMENT", "WITHDRAWAL_LOCAL", "WITHDRAWAL_CRYPTO", "WITHDRAWAL"]);

function categorize(tx: Transaction): Category {
  const text = ((tx.comment ?? "") + " " + (tx.external_address ?? ""))
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
  for (const [cat, { keywords }] of Object.entries(CATEGORY_CONFIG) as [Category, { color: string; keywords: string[] }][]) {
    if (cat === "Otro") continue;
    if (keywords.some((kw) => text.includes(kw))) return cat;
  }
  return "Otro";
}

function isExpense(tx: Transaction): boolean {
  return EXPENSE_TYPES.has(tx.type);
}

// ── API ───────────────────────────────────────────────────────────────────────

async function apiFetch(path: string, params?: Record<string, string>) {
  const url = new URL(`/api/wallbit${path}`, window.location.origin);
  if (params) Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

// ── Aggregations ──────────────────────────────────────────────────────────────

function weekLabel(day: number): string {
  if (day <= 7) return "Sem 1";
  if (day <= 14) return "Sem 2";
  if (day <= 21) return "Sem 3";
  if (day <= 28) return "Sem 4";
  return "Sem 5";
}

function buildWeeklyData(expenses: Transaction[], fromDate: string, toDate: string) {
  const daysInMonth = getDaysInMonth(parseISO(fromDate));
  const buckets: Record<string, number> = {};
  for (let d = 1; d <= daysInMonth; d++) buckets[weekLabel(d)] = 0;

  for (const tx of expenses) {
    const day = getDate(parseISO(tx.created_at));
    const w = weekLabel(day);
    buckets[w] = (buckets[w] ?? 0) + tx.source_amount;
  }
  return Object.entries(buckets).map(([week, amount]) => ({ week, amount }));
}

function buildCategoryData(expenses: Transaction[]) {
  const map = new Map<Category, { total: number; count: number }>();
  for (const tx of expenses) {
    const cat = categorize(tx);
    const prev = map.get(cat) ?? { total: 0, count: 0 };
    map.set(cat, { total: prev.total + tx.source_amount, count: prev.count + 1 });
  }
  return Array.from(map.entries())
    .map(([cat, data]) => ({ cat, ...data, color: CATEGORY_CONFIG[cat].color }))
    .sort((a, b) => b.total - a.total);
}

// ── Custom tooltip ────────────────────────────────────────────────────────────

function WeekTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="custom-tooltip">
      <p className="text-wb-muted text-xs mb-1">{label}</p>
      <p className="font-semibold text-wb-text">{formatCurrency(payload[0].value)}</p>
    </div>
  );
}

function PieTooltip({ active, payload }: { active?: boolean; payload?: { name: string; value: number; payload: { color: string } }[] }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="custom-tooltip">
      <p className="text-xs font-semibold" style={{ color: payload[0].payload.color }}>{payload[0].name}</p>
      <p className="font-semibold text-wb-text">{formatCurrency(payload[0].value)}</p>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function GastosPage() {
  const [monthDate, setMonthDate] = useState(() => startOfMonth(new Date()));
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const fromDate = format(startOfMonth(monthDate), "yyyy-MM-dd");
  const toDate = format(endOfMonth(monthDate), "yyyy-MM-dd");
  const monthLabel = format(monthDate, "MMMM yyyy", { locale: es });

  useEffect(() => {
    async function loadMonth() {
      setLoading(true);
      setLoadError("");
      setTransactions([]);
      try {
        const first: TransactionListResponse = await apiFetch("/transactions", {
          from_date: fromDate,
          to_date: toDate,
          limit: "50",
          status: "COMPLETED",
          page: "1",
        });
        const allTx: Transaction[] = [...first.data.data];
        if (first.data.pages > 1) {
          const rest = await Promise.all(
            Array.from({ length: first.data.pages - 1 }, (_, i) =>
              apiFetch("/transactions", {
                from_date: fromDate,
                to_date: toDate,
                limit: "50",
                status: "COMPLETED",
                page: String(i + 2),
              }).then((r: TransactionListResponse) => r.data.data)
            )
          );
          rest.forEach((page) => allTx.push(...page));
        }
        setTransactions(allTx);
      } catch (e) {
        setLoadError(e instanceof Error ? e.message : "Error al cargar transacciones");
      } finally {
        setLoading(false);
      }
    }
    loadMonth();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromDate]);

  // ── Derived ─────────────────────────────────────────────────────────────────
  const expenses = transactions.filter(isExpense);
  const totalSpent = expenses.reduce((s, tx) => s + tx.source_amount, 0);
  const daysWithActivity = new Set(expenses.map((tx) => tx.created_at.slice(0, 10))).size;
  const dailyAvg = daysWithActivity > 0 ? totalSpent / daysWithActivity : 0;
  const biggest = expenses.reduce<Transaction | null>((max, tx) => (!max || tx.source_amount > max.source_amount ? tx : max), null);
  const txCount = expenses.length;

  const weeklyData = buildWeeklyData(expenses, fromDate, toDate);
  const maxWeekly = Math.max(...weeklyData.map((w) => w.amount), 1);
  const categoryData = buildCategoryData(expenses);

  const sorted = [...expenses].sort((a, b) => b.created_at.localeCompare(a.created_at));

  const isCurrentMonth =
    format(monthDate, "yyyy-MM") === format(new Date(), "yyyy-MM");

  return (
    <div className="p-8 fade-in">
      {loadError && (
        <div className="flex items-start gap-3 bg-wb-red/10 border border-wb-red/30 rounded-xl p-4 mb-6">
          <AlertTriangle size={16} className="text-wb-red mt-0.5 shrink-0" />
          <p className="text-xs text-wb-muted">{loadError}</p>
        </div>
      )}

      {/* Header + month selector */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-wb-text">Gastos</h1>
          <p className="text-wb-muted text-sm mt-0.5 capitalize">{monthLabel}</p>
        </div>
        <div className="flex items-center gap-2 bg-wb-surface border border-wb-border rounded-xl px-3 py-2">
          <button
            onClick={() => setMonthDate((d) => startOfMonth(subMonths(d, 1)))}
            className="text-wb-muted hover:text-wb-text transition-colors p-0.5"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="text-sm font-medium text-wb-text min-w-[130px] text-center capitalize">
            {monthLabel}
          </span>
          <button
            onClick={() => setMonthDate((d) => startOfMonth(addMonths(d, 1)))}
            disabled={isCurrentMonth}
            className="text-wb-muted hover:text-wb-text transition-colors p-0.5 disabled:opacity-30"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        <MetricCard
          label="Total Gastado"
          value={formatCurrency(totalSpent)}
          sub={`${txCount} transacciones`}
          icon={<CreditCard size={16} />}
          loading={loading}
          accent
        />
        <MetricCard
          label="Promedio Diario"
          value={formatCurrency(dailyAvg)}
          sub="En días con actividad"
          icon={<Calendar size={16} />}
          loading={loading}
        />
        <MetricCard
          label="Gasto Más Alto"
          value={biggest ? formatCurrency(biggest.source_amount) : "—"}
          sub={biggest ? (biggest.comment?.slice(0, 28) ?? "Sin descripción") : "Sin transacciones"}
          icon={<TrendingDown size={16} />}
          loading={loading}
        />
        <MetricCard
          label="N° de Transacciones"
          value={String(txCount)}
          sub="Completadas este mes"
          icon={<Hash size={16} />}
          loading={loading}
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">

        {/* Weekly bar chart */}
        <div className="xl:col-span-2 bg-wb-surface border border-wb-border rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-wb-text mb-4 capitalize">
            Gastos por semana — {monthLabel}
          </h2>
          {loading ? (
            <div className="shimmer h-48 rounded-xl" />
          ) : expenses.length === 0 ? (
            <p className="text-wb-muted text-sm text-center py-16">Sin gastos este mes</p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={weeklyData} barSize={44} margin={{ top: 4, right: 0, left: -10, bottom: 0 }}>
                <XAxis dataKey="week" tick={{ fill: "#71717a", fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#71717a", fontSize: 11 }} axisLine={false} tickLine={false}
                  tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                <Tooltip content={<WeekTooltip />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
                <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                  {weeklyData.map((entry, i) => (
                    <Cell
                      key={i}
                      fill={
                        entry.amount >= maxWeekly * 0.85 ? "#f43f5e"
                          : entry.amount >= maxWeekly * 0.5 ? "#0b99ff"
                          : "#2a2a2a"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Pie chart */}
        <div className="bg-wb-surface border border-wb-border rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-wb-text mb-4">Por Categoría</h2>
          {loading ? (
            <div className="shimmer h-48 rounded-xl" />
          ) : categoryData.length === 0 ? (
            <p className="text-wb-muted text-sm text-center py-16">Sin gastos</p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={categoryData}
                  dataKey="total"
                  nameKey="cat"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={2}
                >
                  {categoryData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<PieTooltip />} />
                <Legend
                  iconType="circle"
                  iconSize={8}
                  formatter={(value) => <span style={{ color: "#71717a", fontSize: 11 }}>{value}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Category breakdown */}
      <div className="bg-wb-surface border border-wb-border rounded-2xl p-6 mb-6">
        <h2 className="text-sm font-semibold text-wb-text mb-4">Desglose por Categoría</h2>
        {loading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="space-y-1.5">
                <div className="shimmer h-4 rounded" />
                <div className="shimmer h-2 rounded" />
              </div>
            ))}
          </div>
        ) : categoryData.length === 0 ? (
          <p className="text-wb-muted text-sm">Sin gastos este mes</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-4">
            {categoryData.map(({ cat, total, count, color }) => {
              const pct = totalSpent > 0 ? (total / totalSpent) * 100 : 0;
              return (
                <div key={cat}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="flex items-center gap-1.5 text-wb-muted">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                      {cat}
                      <span className="text-wb-muted/50">· {count} tx · {pct.toFixed(0)}%</span>
                    </span>
                    <span className="font-semibold text-wb-text tabular-nums">{formatCurrency(total)}</span>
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
        )}
      </div>

      {/* Transaction table */}
      <div className="bg-wb-surface border border-wb-border rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-wb-border flex items-center justify-between">
          <h2 className="text-sm font-semibold text-wb-text capitalize">
            Transacciones — {monthLabel}
          </h2>
          {!loading && (
            <span className="text-xs text-wb-muted">{txCount} registros</span>
          )}
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[...Array(8)].map((_, i) => <div key={i} className="shimmer h-10 rounded-lg" />)}
          </div>
        ) : sorted.length === 0 ? (
          <p className="text-wb-muted text-sm text-center py-12">Sin transacciones este mes</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-wb-border">
                  {["Fecha", "Descripción", "Categoría", "Monto"].map((h, i) => (
                    <th
                      key={h}
                      className={`text-xs font-medium text-wb-muted px-5 py-3 ${
                        i === 0 ? "pl-6 text-left" : i === 3 ? "pr-6 text-right" : "text-left"
                      }`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-wb-border">
                {sorted.map((tx) => {
                  const cat = categorize(tx);
                  const color = CATEGORY_CONFIG[cat].color;
                  const description = tx.comment?.trim() || tx.external_address?.trim() || tx.type;
                  return (
                    <tr key={tx.uuid} className="hover:bg-wb-border/20 transition-colors">
                      <td className="px-5 py-3 pl-6 text-wb-muted text-xs tabular-nums whitespace-nowrap">
                        {format(parseISO(tx.created_at), "d MMM yyyy")}
                      </td>
                      <td className="px-5 py-3 text-wb-text text-xs max-w-[260px] truncate" title={description}>
                        {description}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className="inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded-full"
                          style={{ backgroundColor: `${color}18`, color }}
                        >
                          {cat}
                        </span>
                      </td>
                      <td className="px-5 py-3 pr-6 text-right tabular-nums font-semibold text-wb-red text-xs">
                        −{formatCurrency(tx.source_amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-wb-border bg-wb-border/20">
                  <td className="px-5 py-3 pl-6 text-xs font-semibold text-wb-muted" colSpan={3}>Total</td>
                  <td className="px-5 py-3 pr-6 text-right tabular-nums font-bold text-sm text-wb-text">
                    {formatCurrency(totalSpent)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
