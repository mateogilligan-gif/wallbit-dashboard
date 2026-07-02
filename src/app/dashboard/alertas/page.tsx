"use client";

import { useEffect, useState } from "react";
import { Bell, BellRing, Plus, Trash2, TrendingUp, TrendingDown, CheckCircle } from "lucide-react";
import { formatCurrency, pnlColor } from "@/lib/utils";
import type { Asset } from "@/lib/types";

async function apiFetch(path: string) {
  const url = new URL(`/api/wallbit${path}`, window.location.origin);
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

interface PriceAlert {
  id: string;
  symbol: string;
  targetPrice: number;
  direction: "above" | "below";
  createdAt: string;
  triggeredAt?: string;
  dismissed?: boolean;
}

const STORAGE_KEY = "wb_price_alerts";

function loadAlerts(): PriceAlert[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function saveAlerts(alerts: PriceAlert[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(alerts));
}

export default function AlertasPage() {
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);

  // Form state
  const [symbol, setSymbol] = useState("");
  const [targetPrice, setTargetPrice] = useState("");
  const [direction, setDirection] = useState<"above" | "below">("above");
  const [addError, setAddError] = useState("");
  const [adding, setAdding] = useState(false);

  // Load saved alerts from localStorage
  useEffect(() => {
    const saved = loadAlerts();
    setAlerts(saved);
    setLoading(false);
    if (saved.length > 0) checkPrices(saved);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function checkPrices(alertList: PriceAlert[]) {
    setChecking(true);
    const symbols = Array.from(new Set(alertList.map((a) => a.symbol)));
    const priceMap: Record<string, number> = {};

    await Promise.allSettled(
      symbols.map(async (sym) => {
        try {
          const res = await apiFetch(`/assets/${sym}`);
          priceMap[sym] = (res.data as Asset).price ?? 0;
        } catch {
          // skip
        }
      })
    );

    setPrices(priceMap);

    // Mark triggered alerts
    const updated = alertList.map((a) => {
      const current = priceMap[a.symbol];
      if (!current || a.dismissed) return a;
      const triggered =
        (a.direction === "above" && current >= a.targetPrice) ||
        (a.direction === "below" && current <= a.targetPrice);
      if (triggered && !a.triggeredAt) {
        return { ...a, triggeredAt: new Date().toISOString() };
      }
      return a;
    });

    setAlerts(updated);
    saveAlerts(updated);
    setChecking(false);
  }

  async function handleAdd() {
    setAddError("");
    const sym = symbol.trim().toUpperCase();
    const price = parseFloat(targetPrice);

    if (!sym) { setAddError("Enter a stock symbol"); return; }
    if (isNaN(price) || price <= 0) { setAddError("Enter a valid price"); return; }

    setAdding(true);
    try {
      // Verify symbol exists
      const res = await apiFetch(`/assets/${sym}`);
      const asset = res.data as Asset;
      const currentPrice = asset.price;

      const newAlert: PriceAlert = {
        id: `${sym}-${Date.now()}`,
        symbol: sym,
        targetPrice: price,
        direction,
        createdAt: new Date().toISOString(),
      };

      // Check if already triggered
      const triggered =
        (direction === "above" && currentPrice >= price) ||
        (direction === "below" && currentPrice <= price);
      if (triggered) newAlert.triggeredAt = new Date().toISOString();

      const updated = [...alerts, newAlert];
      setAlerts(updated);
      saveAlerts(updated);
      setPrices((p) => ({ ...p, [sym]: currentPrice }));
      setSymbol("");
      setTargetPrice("");
    } catch {
      setAddError("Symbol not found in Wallbit");
    } finally {
      setAdding(false);
    }
  }

  function dismiss(id: string) {
    const updated = alerts.map((a) => a.id === id ? { ...a, dismissed: true } : a);
    setAlerts(updated);
    saveAlerts(updated);
  }

  function deleteAlert(id: string) {
    const updated = alerts.filter((a) => a.id !== id);
    setAlerts(updated);
    saveAlerts(updated);
  }

  const triggered = alerts.filter((a) => a.triggeredAt && !a.dismissed);
  const active = alerts.filter((a) => !a.triggeredAt);
  const dismissed = alerts.filter((a) => a.dismissed);

  return (
    <div className="p-8 fade-in">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-wb-text">Price Alerts</h1>
        <p className="text-wb-muted text-sm mt-0.5">Recibí una alerta cuando una acción llegue a tu precio objetivo</p>
      </div>

      {/* Triggered alerts banner */}
      {triggered.length > 0 && (
        <div className="mb-6 space-y-2">
          {triggered.map((a) => {
            const current = prices[a.symbol] ?? 0;
            return (
              <div key={a.id} className="flex items-center gap-3 bg-wb-amber/10 border border-wb-amber/30 rounded-xl px-4 py-3">
                <BellRing size={16} className="text-wb-amber shrink-0" />
                <p className="text-sm text-wb-text flex-1">
                  <span className="font-semibold">{a.symbol}</span> alcanzó tu objetivo de{" "}
                  <span className="font-semibold">{formatCurrency(a.targetPrice)}</span>{" "}
                  {a.direction === "above" ? "↑" : "↓"} — actualmente{" "}
                  <span className={pnlColor(current - a.targetPrice)}>{formatCurrency(current)}</span>
                </p>
                <button onClick={() => dismiss(a.id)} className="text-xs text-wb-muted hover:text-wb-text transition-colors">Dismiss</button>
              </div>
            );
          })}
        </div>
      )}

      {/* Add alert form */}
      <div className="bg-wb-surface border border-wb-border rounded-2xl p-6 mb-6">
        <h2 className="text-sm font-semibold text-wb-text mb-4">New Alert</h2>
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <label className="text-xs text-wb-muted mb-1.5 block">Símbolo</label>
            <input
              type="text"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              placeholder="AAPL"
              className="w-28 bg-wb-bg border border-wb-border rounded-lg px-3 py-2 text-sm text-wb-text placeholder-wb-muted focus:outline-none focus:border-wb-blue transition-colors"
            />
          </div>
          <div>
            <label className="text-xs text-wb-muted mb-1.5 block">Dirección</label>
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value as "above" | "below")}
              className="bg-wb-bg border border-wb-border rounded-lg px-3 py-2 text-sm text-wb-text focus:outline-none focus:border-wb-blue transition-colors"
            >
              <option value="above">Sube de</option>
              <option value="below">Baja de</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-wb-muted mb-1.5 block">Precio Objetivo (USD)</label>
            <input
              type="number"
              value={targetPrice}
              onChange={(e) => setTargetPrice(e.target.value)}
              placeholder="150.00"
              min="0"
              step="0.01"
              className="w-36 bg-wb-bg border border-wb-border rounded-lg px-3 py-2 text-sm text-wb-text placeholder-wb-muted focus:outline-none focus:border-wb-blue transition-colors"
            />
          </div>
          <button
            onClick={handleAdd}
            disabled={adding}
            className="flex items-center gap-2 bg-wb-blue hover:bg-wb-blue/90 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors disabled:opacity-50"
          >
            <Plus size={14} />
            {adding ? "Agregando..." : "Agregar Alerta"}
          </button>
        </div>
        {addError && <p className="text-xs text-wb-red mt-2">{addError}</p>}
        <p className="text-xs text-wb-muted mt-3">
          Las alertas se verifican cada vez que abrís esta página.{" "}
          <button
            onClick={() => checkPrices(alerts)}
            disabled={checking}
            className="text-wb-blue hover:underline"
          >
            {checking ? "Verificando..." : "Verificar ahora"}
          </button>
        </p>
      </div>

      {/* Active alerts */}
      {loading ? (
        <div className="space-y-3">{[...Array(3)].map((_, i) => <div key={i} className="shimmer h-16 rounded-xl" />)}</div>
      ) : active.length === 0 && triggered.length === 0 ? (
        <div className="bg-wb-surface border border-wb-border rounded-2xl p-12 text-center">
          <Bell size={32} className="text-wb-muted mx-auto mb-3" />
          <p className="text-wb-text font-medium mb-1">No active alerts</p>
          <p className="text-xs text-wb-muted">Agregá una alerta arriba para saber cuando una acción llega a tu objetivo</p>
        </div>
      ) : (
        <div className="bg-wb-surface border border-wb-border rounded-2xl overflow-hidden">
          <div className="px-6 py-3 border-b border-wb-border">
            <h2 className="text-xs font-semibold text-wb-muted uppercase tracking-wider">Active ({active.length})</h2>
          </div>
          <div className="divide-y divide-wb-border">
            {active.map((a) => {
              const current = prices[a.symbol];
              const diff = current !== undefined ? ((current - a.targetPrice) / a.targetPrice) * 100 : null;
              return (
                <div key={a.id} className="flex items-center gap-4 px-6 py-4 hover:bg-wb-border/20 transition-colors">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${a.direction === "above" ? "bg-wb-green/10" : "bg-wb-red/10"}`}>
                    {a.direction === "above"
                      ? <TrendingUp size={14} className="text-wb-green" />
                      : <TrendingDown size={14} className="text-wb-red" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono font-semibold text-wb-text">{a.symbol}</span>
                      <span className="text-xs text-wb-muted">
                        {a.direction === "above" ? "above" : "below"} {formatCurrency(a.targetPrice)}
                      </span>
                    </div>
                    {current !== undefined && (
                      <p className="text-xs text-wb-muted mt-0.5">
                        Current: <span className="text-wb-text">{formatCurrency(current)}</span>
                        {diff !== null && (
                          <span className={`ml-2 ${pnlColor(a.direction === "above" ? -diff : diff)}`}>
                            {Math.abs(diff).toFixed(1)}% {a.direction === "above" ? "below target" : "above target"}
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                  <button onClick={() => deleteAlert(a.id)} className="text-wb-muted hover:text-wb-red transition-colors p-1">
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Dismissed */}
      {dismissed.length > 0 && (
        <div className="mt-4 bg-wb-surface border border-wb-border rounded-2xl overflow-hidden">
          <div className="px-6 py-3 border-b border-wb-border">
            <h2 className="text-xs font-semibold text-wb-muted uppercase tracking-wider">Triggered & Dismissed ({dismissed.length})</h2>
          </div>
          <div className="divide-y divide-wb-border">
            {dismissed.map((a) => (
              <div key={a.id} className="flex items-center gap-4 px-6 py-4 opacity-50">
                <CheckCircle size={16} className="text-wb-green shrink-0" />
                <div className="flex-1">
                  <span className="font-mono font-semibold text-wb-text">{a.symbol}</span>
                  <span className="text-xs text-wb-muted ml-2">{a.direction} {formatCurrency(a.targetPrice)} — triggered</span>
                </div>
                <button onClick={() => deleteAlert(a.id)} className="text-wb-muted hover:text-wb-red transition-colors p-1">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
