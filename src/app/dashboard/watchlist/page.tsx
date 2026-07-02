"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { Search, Plus, Trash2, RefreshCw, Bookmark, AlertTriangle, BadgeCheck } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

// ── Types ─────────────────────────────────────────────────────────────────────

interface WatchedStock {
  symbol: string;
  name: string;
  sector: string | null;
  logo_url: string | null;
  price: number;
  addedAt: number;
}

// ── Storage ───────────────────────────────────────────────────────────────────

const LS_KEY = "wb_watchlist";

function loadFromStorage(): WatchedStock[] {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? (JSON.parse(raw) as WatchedStock[]) : [];
  } catch {
    return [];
  }
}

function saveToStorage(list: WatchedStock[]) {
  localStorage.setItem(LS_KEY, JSON.stringify(list));
}

// ── API ───────────────────────────────────────────────────────────────────────

async function fetchAsset(symbol: string): Promise<WatchedStock | null> {
  try {
    const res = await fetch(`/api/wallbit/assets/${encodeURIComponent(symbol.toUpperCase())}`);
    if (!res.ok) return null;
    const json = await res.json();
    const d = json.data;
    if (!d) return null;
    return {
      symbol: d.symbol ?? symbol.toUpperCase(),
      name: d.name ?? symbol.toUpperCase(),
      sector: d.sector ?? null,
      logo_url: d.logo_url ?? null,
      price: d.price ?? 0,
      addedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

async function refreshPrices(symbols: string[]): Promise<Record<string, number>> {
  const results = await Promise.allSettled(
    symbols.map((s) =>
      fetch(`/api/wallbit/assets/${encodeURIComponent(s)}`)
        .then((r) => r.json())
        .then((j) => ({ symbol: s, price: j.data?.price ?? 0 }))
    )
  );
  const map: Record<string, number> = {};
  for (const r of results) {
    if (r.status === "fulfilled") map[r.value.symbol] = r.value.price;
  }
  return map;
}

async function fetchPortfolioSymbols(): Promise<Set<string>> {
  try {
    const res = await fetch("/api/wallbit/balance/stocks");
    if (!res.ok) return new Set();
    const json = await res.json();
    return new Set(
      (json.data as { symbol: string; shares: number }[])
        .filter((p) => p.symbol !== "USD" && p.shares >= 0.001)
        .map((p) => p.symbol)
    );
  } catch {
    return new Set();
  }
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function WatchlistPage() {
  const [watchlist, setWatchlist] = useState<WatchedStock[]>([]);
  const [portfolioSymbols, setPortfolioSymbols] = useState<Set<string>>(new Set());

  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<WatchedStock | null>(null);
  const [searchError, setSearchError] = useState("");

  const [refreshing, setRefreshing] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Load from localStorage + fetch portfolio on mount
  useEffect(() => {
    setWatchlist(loadFromStorage());
    fetchPortfolioSymbols().then(setPortfolioSymbols);
  }, []);

  // Auto-refresh every 60 seconds
  const doRefresh = useCallback(async (list: WatchedStock[]) => {
    if (list.length === 0) return;
    setRefreshing(true);
    try {
      const prices = await refreshPrices(list.map((s) => s.symbol));
      setWatchlist((prev) => {
        const updated = prev.map((s) =>
          prices[s.symbol] !== undefined ? { ...s, price: prices[s.symbol] } : s
        );
        saveToStorage(updated);
        return updated;
      });
      setLastRefreshed(new Date());
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (watchlist.length === 0) return;
    doRefresh(watchlist);
    timerRef.current = setInterval(() => {
      setWatchlist((current) => { doRefresh(current); return current; });
    }, 60_000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // run once on mount; doRefresh captures latest list via setWatchlist callback

  // Search
  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const sym = query.trim().toUpperCase();
    if (!sym) return;
    setSearching(true);
    setSearchError("");
    setSearchResult(null);
    const asset = await fetchAsset(sym);
    if (asset) {
      setSearchResult(asset);
    } else {
      setSearchError(`No se encontró "${sym}". Verificá el símbolo e intentá de nuevo.`);
    }
    setSearching(false);
  }

  function addToWatchlist(stock: WatchedStock) {
    setWatchlist((prev) => {
      if (prev.some((s) => s.symbol === stock.symbol)) return prev;
      const updated = [stock, ...prev];
      saveToStorage(updated);
      return updated;
    });
    setSearchResult(null);
    setQuery("");
  }

  function removeFromWatchlist(symbol: string) {
    setWatchlist((prev) => {
      const updated = prev.filter((s) => s.symbol !== symbol);
      saveToStorage(updated);
      return updated;
    });
  }

  const alreadyWatching = searchResult
    ? watchlist.some((s) => s.symbol === searchResult.symbol)
    : false;

  return (
    <div className="p-8 fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-wb-text flex items-center gap-2">
            <Bookmark size={20} className="text-wb-blue" />
            Watchlist
          </h1>
          <p className="text-wb-muted text-sm mt-0.5">
            Seguí cualquier acción — precios actualizados cada 60 s
          </p>
        </div>
        {watchlist.length > 0 && (
          <div className="flex items-center gap-3">
            {lastRefreshed && (
              <span className="text-xs text-wb-muted">
                Actualizado {lastRefreshed.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}
              </span>
            )}
            <button
              onClick={() => doRefresh(watchlist)}
              disabled={refreshing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-wb-surface border border-wb-border
                text-wb-muted hover:text-wb-text text-xs font-medium transition-colors disabled:opacity-50"
            >
              <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
              Actualizar
            </button>
          </div>
        )}
      </div>

      {/* Search */}
      <div className="bg-wb-surface border border-wb-border rounded-2xl p-6 mb-6">
        <h2 className="text-sm font-semibold text-wb-text mb-4">Buscar acción</h2>
        <form onSubmit={handleSearch} className="flex gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-wb-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => { setQuery(e.target.value.toUpperCase()); setSearchError(""); setSearchResult(null); }}
              placeholder="Ej: AAPL, MSFT, TSLA…"
              className="w-full pl-9 pr-4 py-2.5 bg-wb-bg border border-wb-border rounded-xl text-sm
                text-wb-text placeholder:text-wb-muted focus:outline-none focus:border-wb-blue transition-colors"
            />
          </div>
          <button
            type="submit"
            disabled={!query.trim() || searching}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-wb-blue text-white text-sm font-semibold
              hover:opacity-90 transition-opacity disabled:opacity-40"
          >
            {searching ? <RefreshCw size={14} className="animate-spin" /> : <Search size={14} />}
            Buscar
          </button>
        </form>

        {/* Search error */}
        {searchError && (
          <div className="flex items-center gap-2 mt-3 text-xs text-wb-red">
            <AlertTriangle size={13} />
            {searchError}
          </div>
        )}

        {/* Search result */}
        {searchResult && (
          <div className="mt-4 flex items-center justify-between p-4 bg-wb-bg border border-wb-border rounded-xl">
            <div className="flex items-center gap-3">
              {searchResult.logo_url ? (
                <img src={searchResult.logo_url} alt={searchResult.symbol} className="w-9 h-9 rounded-lg object-contain bg-white/5 p-0.5" />
              ) : (
                <div className="w-9 h-9 rounded-lg bg-wb-border flex items-center justify-center text-xs font-bold text-wb-text">
                  {searchResult.symbol.slice(0, 2)}
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-wb-text text-sm">{searchResult.symbol}</span>
                  {searchResult.sector && (
                    <span className="text-xs text-wb-muted bg-wb-border px-1.5 py-0.5 rounded-md">
                      {searchResult.sector}
                    </span>
                  )}
                  {portfolioSymbols.has(searchResult.symbol) && (
                    <span className="flex items-center gap-1 text-xs text-wb-green bg-wb-green/10 px-1.5 py-0.5 rounded-md font-medium">
                      <BadgeCheck size={11} />
                      En portafolio
                    </span>
                  )}
                </div>
                <p className="text-xs text-wb-muted">{searchResult.name}</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm font-semibold text-wb-text tabular-nums">
                {formatCurrency(searchResult.price)}
              </span>
              <button
                onClick={() => addToWatchlist(searchResult!)}
                disabled={alreadyWatching}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-wb-blue text-white text-xs font-semibold
                  hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Plus size={13} />
                {alreadyWatching ? "Ya agregada" : "Agregar"}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Watchlist table */}
      <div className="bg-wb-surface border border-wb-border rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-wb-border flex items-center justify-between">
          <h2 className="text-sm font-semibold text-wb-text">
            Mis acciones seguidas
          </h2>
          <span className="text-xs text-wb-muted">{watchlist.length} {watchlist.length === 1 ? "acción" : "acciones"}</span>
        </div>

        {watchlist.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center px-6">
            <Bookmark size={32} className="text-wb-muted/40 mb-3" />
            <p className="text-wb-muted text-sm font-medium">Tu watchlist está vacía</p>
            <p className="text-wb-muted/60 text-xs mt-1">
              Buscá un símbolo arriba y agregalo para seguir su precio
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-wb-border">
                  {["Acción", "Precio", "Sector", ""].map((h, i) => (
                    <th
                      key={i}
                      className={`text-xs font-medium text-wb-muted px-5 py-3 ${
                        i === 0 ? "pl-6 text-left" : i === 1 ? "text-right" : i === 2 ? "text-left" : "pr-6 text-right"
                      }`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-wb-border">
                {watchlist.map((stock) => (
                  <tr key={stock.symbol} className="hover:bg-wb-border/20 transition-colors group">
                    {/* Logo + symbol + name */}
                    <td className="px-5 py-3 pl-6">
                      <div className="flex items-center gap-3">
                        {stock.logo_url ? (
                          <img
                            src={stock.logo_url}
                            alt={stock.symbol}
                            className="w-8 h-8 rounded-lg object-contain bg-white/5 p-0.5 shrink-0"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-lg bg-wb-border flex items-center justify-center text-xs font-bold text-wb-text shrink-0">
                            {stock.symbol.slice(0, 2)}
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-wb-text text-xs">{stock.symbol}</span>
                            {portfolioSymbols.has(stock.symbol) && (
                              <span className="flex items-center gap-1 text-[10px] text-wb-green bg-wb-green/10 px-1.5 py-0.5 rounded-md font-medium">
                                <BadgeCheck size={10} />
                                En portafolio
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-wb-muted truncate max-w-[180px]">{stock.name}</p>
                        </div>
                      </div>
                    </td>

                    {/* Price */}
                    <td className="px-5 py-3 text-right">
                      <span className="text-sm font-semibold text-wb-text tabular-nums">
                        {formatCurrency(stock.price)}
                      </span>
                    </td>

                    {/* Sector */}
                    <td className="px-5 py-3">
                      {stock.sector ? (
                        <span className="text-xs text-wb-muted bg-wb-border px-2 py-0.5 rounded-md">
                          {stock.sector}
                        </span>
                      ) : (
                        <span className="text-xs text-wb-muted/40">—</span>
                      )}
                    </td>

                    {/* Remove */}
                    <td className="px-5 py-3 pr-6 text-right">
                      <button
                        onClick={() => removeFromWatchlist(stock.symbol)}
                        className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg
                          text-wb-muted hover:text-wb-red hover:bg-wb-red/10"
                        title="Quitar de watchlist"
                      >
                        <Trash2 size={13} />
                      </button>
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
