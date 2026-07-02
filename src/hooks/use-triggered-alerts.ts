"use client";

import { useState, useEffect, useCallback } from "react";

interface PriceAlert {
  id: string;
  symbol: string;
  targetPrice: number;
  direction: "above" | "below";
  dismissed?: boolean;
  triggeredAt?: string;
}

const STORAGE_KEY = "wb_price_alerts";
const REFRESH_MS = 5 * 60 * 1000; // 5 minutes

export function useTriggeredAlerts() {
  const [count, setCount] = useState(0);
  const [triggeredSymbols, setTriggeredSymbols] = useState<string[]>([]);

  const check = useCallback(async () => {
    let alerts: PriceAlert[] = [];
    try {
      alerts = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    } catch {
      return;
    }

    const active = alerts.filter((a) => !a.dismissed);
    if (active.length === 0) {
      setCount(0);
      setTriggeredSymbols([]);
      return;
    }

    const symbols = Array.from(new Set(active.map((a) => a.symbol)));
    const priceMap: Record<string, number> = {};

    await Promise.allSettled(
      symbols.map(async (sym) => {
        try {
          const res = await fetch(`/api/wallbit/assets/${encodeURIComponent(sym)}`);
          if (res.ok) {
            const json = await res.json();
            priceMap[sym] = json.data?.price ?? 0;
          }
        } catch {
          // skip symbol on error
        }
      })
    );

    const triggered = active.filter((a) => {
      const price = priceMap[a.symbol];
      if (!price) return false;
      return (
        (a.direction === "above" && price >= a.targetPrice) ||
        (a.direction === "below" && price <= a.targetPrice)
      );
    });

    setCount(triggered.length);
    const seen = new Set<string>();
    const uniq: string[] = [];
    triggered.forEach((a) => { if (!seen.has(a.symbol)) { seen.add(a.symbol); uniq.push(a.symbol); } });
    setTriggeredSymbols(uniq);
  }, []);

  useEffect(() => {
    check();
    const interval = setInterval(check, REFRESH_MS);
    return () => clearInterval(interval);
  }, [check]);

  return { count, triggeredSymbols };
}
