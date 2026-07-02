import { type ClassValue, clsx } from "clsx";
import { format, parseISO, startOfMonth, endOfMonth, eachDayOfInterval } from "date-fns";
import type { Transaction, DailySpending } from "./types";

// ── Class name helper ─────────────────────────────────────────────────────────

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

// ── Number formatting ─────────────────────────────────────────────────────────

export function formatCurrency(
  amount: number,
  currency = "USD",
  compact = false
): string {
  // Fallback to USD if currency code is not a valid ISO 4217 code
  const safeCurrency = /^[A-Z]{3}$/.test(currency) ? currency : "USD";
  try {
    if (compact && Math.abs(amount) >= 1000) {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: safeCurrency,
        notation: "compact",
        maximumFractionDigits: 1,
      }).format(amount);
    }
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: safeCurrency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `$${amount.toFixed(2)}`;
  }
}

export function formatNumber(n: number, decimals = 2): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

export function formatPct(n: number, decimals = 2): string {
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(decimals)}%`;
}

export function formatShares(n: number): string {
  if (n < 0.001) return n.toFixed(6);
  if (n < 1) return n.toFixed(4);
  return n.toFixed(2);
}

// ── Date helpers ──────────────────────────────────────────────────────────────

export function formatDate(dateStr: string, fmt = "MMM d, yyyy"): string {
  try {
    return format(parseISO(dateStr), fmt);
  } catch {
    return dateStr;
  }
}

export function formatDateShort(dateStr: string): string {
  return formatDate(dateStr, "MMM d");
}

export function currentMonthRange() {
  const now = new Date();
  return {
    from: format(startOfMonth(now), "yyyy-MM-dd"),
    to: format(endOfMonth(now), "yyyy-MM-dd"),
  };
}

// ── Transaction helpers ───────────────────────────────────────────────────────

/** Human-readable label for transaction types */
export function txTypeLabel(type: string): string {
  const map: Record<string, string> = {
    WITHDRAWAL_LOCAL: "Bank Transfer",
    WITHDRAWAL_CRYPTO: "Crypto Withdrawal",
    DEPOSIT: "Deposit",
    DEPOSIT_CRYPTO: "Crypto Deposit",
    TRADE: "Trade",
    CARD_PAYMENT: "Card Payment",
    INTERNAL_TRANSFER: "Internal Transfer",
    DIVIDEND: "Dividend",
    FEE: "Fee",
  };
  return map[type] ?? type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Returns true for outgoing (spending) transactions */
export function isExpense(tx: Transaction): boolean {
  const expenseTypes = [
    "WITHDRAWAL_LOCAL",
    "WITHDRAWAL_CRYPTO",
    "CARD_PAYMENT",
    "FEE",
  ];
  return expenseTypes.includes(tx.type) && tx.status === "COMPLETED";
}

/** Aggregate transactions into daily spending totals */
export function aggregateDailySpending(
  transactions: Transaction[],
  from: string,
  to: string
): DailySpending[] {
  const days = eachDayOfInterval({
    start: parseISO(from),
    end: parseISO(to),
  });

  const byDay: Record<string, number> = {};
  for (const day of days) {
    byDay[format(day, "yyyy-MM-dd")] = 0;
  }

  for (const tx of transactions) {
    if (!isExpense(tx)) continue;
    const day = tx.created_at.slice(0, 10);
    if (byDay[day] !== undefined) {
      byDay[day] += tx.source_amount;
    }
  }

  return Object.entries(byDay).map(([date, amount]) => ({ date, amount }));
}

/**
 * Weighted-average-cost pool method.
 * BUY adds to the pool; SELL removes the proportional cost basis so
 * only unsold shares remain. Ignoring SELLs causes drift when shares
 * are partially sold and repurchased.
 */
export function estimateAvgCost(
  transactions: Transaction[],
  symbol: string
): number | undefined {
  const relevant = transactions
    .filter((tx) => {
      if (tx.type !== "TRADE" || tx.status !== "COMPLETED") return false;
      const isBuy = tx.source_currency?.code === "USD" && tx.dest_currency?.code === symbol;
      const isSell = tx.source_currency?.code === symbol;
      return isBuy || isSell;
    })
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

  if (!relevant.length) return undefined;

  let poolShares = 0;
  let poolCost = 0;

  for (const tx of relevant) {
    const isBuy = tx.source_currency?.code === "USD" && tx.dest_currency?.code === symbol;
    if (isBuy) {
      poolShares += tx.dest_amount;
      poolCost += tx.source_amount;
    } else if (poolShares > 0) {
      const soldShares = tx.source_amount;
      const avgCost = poolCost / poolShares;
      poolShares -= soldShares;
      poolCost -= avgCost * soldShares;
      if (poolShares < 0) { poolShares = 0; poolCost = 0; }
    }
  }

  return poolShares > 0 ? poolCost / poolShares : undefined;
}

// ── Color helpers ─────────────────────────────────────────────────────────────

export function pnlColor(value: number): string {
  if (value > 0) return "text-wb-green";
  if (value < 0) return "text-wb-red";
  return "text-wb-muted";
}

export function pnlBg(value: number): string {
  if (value > 0) return "bg-wb-green-dim text-wb-green";
  if (value < 0) return "bg-wb-red-dim text-wb-red";
  return "bg-wb-border text-wb-muted";
}

/** Distinct colors for portfolio allocation chart */
export const CHART_COLORS = [
  "#0b99ff",
  "#22c55e",
  "#f59e0b",
  "#a78bfa",
  "#f43f5e",
  "#06b6d4",
  "#84cc16",
  "#fb923c",
];
