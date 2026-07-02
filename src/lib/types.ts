// ── Wallbit API types ─────────────────────────────────────────────────────────

export interface CheckingBalance {
  data: Array<{
    currency: string;
    amount: number;
  }>;
}

export interface StockBalance {
  data: Array<{
    symbol: string;
    shares: number;
  }>;
}

export interface TransactionCurrency {
  code: string;
  alias: string;
}

export interface Transaction {
  uuid: string;
  type: string;
  external_address: string | null;
  source_currency: TransactionCurrency | null;
  dest_currency: TransactionCurrency | null;
  source_amount: number;
  dest_amount: number;
  status: string;
  created_at: string;
  comment: string | null;
}

export interface TransactionListData {
  data: Transaction[];
  pages: number;
  current_page: number;
  count: number;
}

export interface TransactionListResponse {
  data: TransactionListData;
}

export interface AssetDividend {
  amount: number | null;
  yield: number | null;
  ex_date: string | null;
  payment_date: string | null;
}

export interface Asset {
  symbol: string;
  name: string;
  price: number;
  asset_type: string | null;
  exchange: string | null;
  sector: string | null;
  market_cap_m: string | null;
  description: string | null;
  description_es: string | null;
  country: string | null;
  ceo: string | null;
  employees: string | null;
  logo_url: string;
  dividend: AssetDividend | null;
}

export interface AssetResponse {
  data: Asset;
}

export interface Trade {
  symbol: string;
  direction: "BUY" | "SELL";
  amount: number;
  shares: number;
  status: string;
  order_type: string;
  limit_price?: number | null;
  stop_price?: number | null;
  time_in_force?: string | null;
  created_at: string;
  updated_at: string;
}

export interface TradeRequest {
  symbol: string;
  direction: "BUY" | "SELL";
  currency: "USD";
  order_type: "MARKET" | "LIMIT" | "STOP" | "STOP_LIMIT";
  amount?: number;
  shares?: number;
  limit_price?: number;
  stop_price?: number;
  time_in_force?: "DAY" | "GTC";
}

// ── Forecast API types ────────────────────────────────────────────────────────

export interface SpendingForecast {
  forecast: number[];
  lower: number[];
  upper: number[];
  forecast_dates: string[];
  horizon: number;
}

export interface StockForecast {
  symbol: string;
  historical_prices: number[];
  historical_dates: string[];
  forecast: number[];
  lower: number[];
  upper: number[];
  forecast_dates: string[];
  last_close: number;
  forecast_30d_change_pct: number;
}

export interface PortfolioForecastItem {
  current_price: number;
  forecast_price: number;
  change_pct: number;
  lower_pct: number;
  upper_pct: number;
}

export interface PortfolioForecast {
  forecasts: Record<string, PortfolioForecastItem>;
  horizon: number;
}

// ── Derived / UI types ────────────────────────────────────────────────────────

export interface PortfolioPosition {
  symbol: string;
  shares: number;
  currentPrice: number;
  currentValue: number;
  name?: string;
  logo_url?: string;
  sector?: string;
  avgCost?: number;   // Estimated from trade history
  pnl?: number;
  pnlPct?: number;
  forecastChange?: number;
}

export interface DailySpending {
  date: string;
  amount: number;
}

export type TransactionType =
  | "WITHDRAWAL_LOCAL"
  | "WITHDRAWAL_CRYPTO"
  | "DEPOSIT"
  | "DEPOSIT_CRYPTO"
  | "TRADE"
  | "CARD_PAYMENT"
  | "INTERNAL_TRANSFER"
  | string;

export type TransactionStatus = "COMPLETED" | "PENDING" | "FAILED" | string;
