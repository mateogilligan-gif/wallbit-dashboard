"use client";

import { useEffect, useState } from "react";
import { format, parseISO } from "date-fns";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  RefreshCw,
  ListOrdered,
} from "lucide-react";
import MetricCard from "@/components/metric-card";
import { formatCurrency } from "@/lib/utils";
import type { Transaction, TransactionListResponse } from "@/lib/types";

async function apiFetch(path: string, params?: Record<string, string>) {
  const url = new URL(`/api/wallbit${path}`, window.location.origin);
  if (params) Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

interface ParsedOrder {
  uuid: string;
  date: string;
  symbol: string;
  direction: "BUY" | "SELL";
  amount: number;
  orderType: string;
  status: string;
  raw: Transaction;
}

function parseOrder(tx: Transaction): ParsedOrder | null {
  if (tx.type !== "TRADE") return null;
  const isBuy = tx.source_currency?.code === "USD";
  const symbol = isBuy ? tx.dest_currency?.code : tx.source_currency?.code;
  if (!symbol) return null;
  const amount = isBuy ? tx.source_amount : tx.dest_amount;
  return {
    uuid: tx.uuid,
    date: tx.created_at,
    symbol,
    direction: isBuy ? "BUY" : "SELL",
    amount,
    orderType: "MARKET", // PENDING trades are always MARKET unless API returns order_type
    status: tx.status,
    raw: tx,
  };
}

const ORDER_TYPE_LABEL: Record<string, string> = {
  MARKET: "Mercado",
  LIMIT: "Límite",
  STOP: "Stop",
  STOP_LIMIT: "Stop Límite",
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<ParsedOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  async function load() {
    setLoading(true);
    setError("");
    try {
      let page = 1;
      let totalPages = 1;
      const collected: Transaction[] = [];

      do {
        const res: TransactionListResponse = await apiFetch("/transactions", {
          status: "PENDING",
          limit: "50",
          page: String(page),
        });
        collected.push(...res.data.data);
        totalPages = res.data.pages;
        page++;
      } while (page <= totalPages && page <= 20);

      const parsed = collected.flatMap((tx) => {
        const o = parseOrder(tx);
        return o ? [o] : [];
      });
      parsed.sort((a, b) => b.date.localeCompare(a.date));
      setOrders(parsed);
      setLastRefresh(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al cargar órdenes");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const totalOrders = orders.length;
  const buyOrders = orders.filter((o) => o.direction === "BUY").length;
  const sellOrders = orders.filter((o) => o.direction === "SELL").length;
  const totalExposure = orders.reduce((s, o) => s + o.amount, 0);

  return (
    <div className="p-8 fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-wb-text">Órdenes Abiertas</h1>
          <p className="text-wb-muted text-sm mt-0.5">
            Transacciones pendientes de ejecución
          </p>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="flex items-center gap-2 text-xs font-medium text-wb-muted hover:text-wb-text bg-wb-surface border border-wb-border rounded-xl px-3 py-2 transition-colors disabled:opacity-50"
        >
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
          Actualizar
        </button>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        <MetricCard
          label="Órdenes Abiertas"
          value={String(totalOrders)}
          sub={`${buyOrders} compras · ${sellOrders} ventas`}
          icon={<ListOrdered size={16} />}
          loading={loading}
          accent={totalOrders > 0}
        />
        <MetricCard
          label="Exposición Total"
          value={formatCurrency(totalExposure)}
          sub="Suma de montos pendientes"
          icon={<Clock size={16} />}
          loading={loading}
        />
        <MetricCard
          label="Órdenes de Compra"
          value={String(buyOrders)}
          sub={buyOrders > 0 ? `${((buyOrders / Math.max(totalOrders, 1)) * 100).toFixed(0)}% del total` : "Sin órdenes"}
          icon={<ArrowDownLeft size={16} />}
          loading={loading}
        />
        <MetricCard
          label="Órdenes de Venta"
          value={String(sellOrders)}
          sub={sellOrders > 0 ? `${((sellOrders / Math.max(totalOrders, 1)) * 100).toFixed(0)}% del total` : "Sin órdenes"}
          icon={<ArrowUpRight size={16} />}
          loading={loading}
        />
      </div>

      {/* Orders table */}
      <div className="bg-wb-surface border border-wb-border rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-wb-border">
          <h2 className="text-sm font-semibold text-wb-text">
            {totalOrders > 0 ? `${totalOrders} orden${totalOrders !== 1 ? "es" : ""} pendiente${totalOrders !== 1 ? "s" : ""}` : "Sin órdenes pendientes"}
          </h2>
          {!loading && (
            <span className="text-xs text-wb-muted">
              Actualizado {format(lastRefresh, "HH:mm:ss")}
            </span>
          )}
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[...Array(6)].map((_, i) => <div key={i} className="shimmer h-12 rounded-lg" />)}
          </div>
        ) : orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <div className="w-10 h-10 rounded-xl bg-wb-border/50 flex items-center justify-center">
              <ListOrdered size={18} className="text-wb-muted" />
            </div>
            <p className="text-wb-muted text-sm">No hay órdenes pendientes</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-wb-border">
                  {["Fecha", "Símbolo", "Dirección", "Tipo de Orden", "Monto", "Status"].map((h) => (
                    <th
                      key={h}
                      className="text-left text-xs font-medium text-wb-muted px-5 py-3 first:pl-6 last:pr-6"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-wb-border">
                {orders.map((o) => (
                  <tr key={o.uuid} className="hover:bg-wb-border/20 transition-colors">
                    <td className="px-5 py-3.5 pl-6 text-wb-muted text-xs tabular-nums whitespace-nowrap">
                      {format(parseISO(o.date), "d MMM yyyy, HH:mm")}
                    </td>
                    <td className="px-5 py-3.5 font-mono font-semibold text-wb-text">
                      {o.symbol}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded-full ${
                          o.direction === "BUY"
                            ? "bg-wb-green/10 text-wb-green"
                            : "bg-wb-red/10 text-wb-red"
                        }`}
                      >
                        {o.direction === "BUY" ? <ArrowDownLeft size={10} /> : <ArrowUpRight size={10} />}
                        {o.direction === "BUY" ? "Compra" : "Venta"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-wb-muted text-xs">
                      {ORDER_TYPE_LABEL[o.orderType] ?? o.orderType}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums font-medium text-wb-text">
                      {formatCurrency(o.amount)}
                    </td>
                    <td className="px-5 py-3.5 pr-6">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded-full bg-wb-amber/10 text-wb-amber">
                        <Clock size={10} />
                        Pendiente
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
