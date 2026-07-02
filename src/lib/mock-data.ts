// Realistic demo data for the Wallbit dashboard demo mode.
// All figures are fictional — used only when wb_demo=true cookie is set.

import type { Transaction, Asset } from "./types";

// ── Helpers ───────────────────────────────────────────────────────────────────

function tx(
  id: string,
  date: string,
  type: string,
  sourceCurrency: string | null,
  destCurrency: string | null,
  sourceAmount: number,
  destAmount: number,
  comment: string | null = null,
  externalAddress: string | null = null
): Transaction {
  return {
    uuid: `demo-${id}`,
    type,
    status: "COMPLETED",
    created_at: `${date}T12:00:00Z`,
    source_currency: sourceCurrency ? { code: sourceCurrency, alias: sourceCurrency } : null,
    dest_currency: destCurrency ? { code: destCurrency, alias: destCurrency } : null,
    source_amount: sourceAmount,
    dest_amount: destAmount,
    comment,
    external_address: externalAddress,
  };
}

// ── Stock positions (/balance/stocks) ─────────────────────────────────────────

export const MOCK_STOCKS = {
  data: [
    { symbol: "AAPL",  shares: 15.5  },
    { symbol: "MSFT",  shares: 8.2   },
    { symbol: "NVDA",  shares: 4.5   },
    { symbol: "GOOGL", shares: 3.1   },
    { symbol: "AMZN",  shares: 5.75  },
    { symbol: "TSLA",  shares: 12.0  },
    { symbol: "META",  shares: 7.8   },
    { symbol: "AMD",   shares: 20.0  },
    { symbol: "NFLX",  shares: 2.3   },
    { symbol: "PYPL",  shares: 18.5  },
    { symbol: "COIN",  shares: 9.25  },
    { symbol: "SPOT",  shares: 6.5   },
    { symbol: "USD",   shares: 3250.75 },
  ],
};

// ── Checking balance (/balance/checking) ──────────────────────────────────────

export const MOCK_CHECKING = {
  data: [
    { currency: "USD", amount: 2340.00 },
    { currency: "ARS", amount: 284750.00 },
  ],
};

// ── Asset catalogue (/assets/{symbol}) ───────────────────────────────────────

const ASSETS: Record<string, Asset> = {
  AAPL: {
    symbol: "AAPL", name: "Apple Inc.", price: 192.35,
    asset_type: "Equity", exchange: "NASDAQ", sector: "Technology",
    market_cap_m: "2940000", country: "US", ceo: "Tim Cook", employees: "161000",
    logo_url: "https://logo.clearbit.com/apple.com",
    description: "Apple Inc. designs, manufactures, and markets smartphones, personal computers, tablets, wearables, and accessories.",
    description_es: "Apple Inc. diseña, fabrica y comercializa smartphones, computadoras personales, tabletas, accesorios y wearables.",
    dividend: { amount: 0.24, yield: 0.5, ex_date: "2026-05-09", payment_date: "2026-05-15" },
  },
  MSFT: {
    symbol: "MSFT", name: "Microsoft Corporation", price: 420.80,
    asset_type: "Equity", exchange: "NASDAQ", sector: "Technology",
    market_cap_m: "3120000", country: "US", ceo: "Satya Nadella", employees: "221000",
    logo_url: "https://logo.clearbit.com/microsoft.com",
    description: "Microsoft Corporation develops, licenses, and supports software, services, devices, and solutions worldwide.",
    description_es: "Microsoft Corporation desarrolla, licencia y soporta software, servicios, dispositivos y soluciones a nivel mundial.",
    dividend: { amount: 0.75, yield: 0.71, ex_date: "2026-05-15", payment_date: "2026-06-12" },
  },
  NVDA: {
    symbol: "NVDA", name: "NVIDIA Corporation", price: 892.50,
    asset_type: "Equity", exchange: "NASDAQ", sector: "Technology",
    market_cap_m: "2200000", country: "US", ceo: "Jensen Huang", employees: "29600",
    logo_url: "https://logo.clearbit.com/nvidia.com",
    description: "NVIDIA Corporation operates as a computing infrastructure company, serving AI, gaming, and professional visualization markets.",
    description_es: "NVIDIA Corporation opera como empresa de infraestructura de computación, atendiendo mercados de IA, gaming y visualización profesional.",
    dividend: { amount: 0.04, yield: 0.02, ex_date: "2026-06-04", payment_date: "2026-06-27" },
  },
  GOOGL: {
    symbol: "GOOGL", name: "Alphabet Inc.", price: 178.40,
    asset_type: "Equity", exchange: "NASDAQ", sector: "Technology",
    market_cap_m: "2210000", country: "US", ceo: "Sundar Pichai", employees: "182000",
    logo_url: "https://logo.clearbit.com/abc.xyz",
    description: "Alphabet Inc. provides online advertising services, cloud computing, search, maps, and hardware products.",
    description_es: "Alphabet Inc. ofrece servicios de publicidad en línea, computación en la nube, búsqueda, mapas y productos de hardware.",
    dividend: { amount: 0.20, yield: 0.11, ex_date: "2026-06-10", payment_date: "2026-06-17" },
  },
  AMZN: {
    symbol: "AMZN", name: "Amazon.com Inc.", price: 196.20,
    asset_type: "Equity", exchange: "NASDAQ", sector: "Consumer Cyclical",
    market_cap_m: "2050000", country: "US", ceo: "Andy Jassy", employees: "1525000",
    logo_url: "https://logo.clearbit.com/amazon.com",
    description: "Amazon.com Inc. engages in the retail sale of consumer products, advertising, and subscriptions through online and physical stores.",
    description_es: "Amazon.com Inc. vende productos de consumo, publicidad y suscripciones a través de tiendas físicas y en línea.",
    dividend: null,
  },
  TSLA: {
    symbol: "TSLA", name: "Tesla Inc.", price: 252.30,
    asset_type: "Equity", exchange: "NASDAQ", sector: "Consumer Cyclical",
    market_cap_m: "804000", country: "US", ceo: "Elon Musk", employees: "127855",
    logo_url: "https://logo.clearbit.com/tesla.com",
    description: "Tesla Inc. designs, develops, manufactures, leases, and sells electric vehicles, energy generation and storage systems.",
    description_es: "Tesla Inc. diseña, desarrolla, fabrica, arrienda y vende vehículos eléctricos y sistemas de generación y almacenamiento de energía.",
    dividend: null,
  },
  META: {
    symbol: "META", name: "Meta Platforms Inc.", price: 528.40,
    asset_type: "Equity", exchange: "NASDAQ", sector: "Technology",
    market_cap_m: "1350000", country: "US", ceo: "Mark Zuckerberg", employees: "67317",
    logo_url: "https://logo.clearbit.com/meta.com",
    description: "Meta Platforms Inc. develops products that enable people to connect and share through mobile devices, PCs, and other surfaces.",
    description_es: "Meta Platforms Inc. desarrolla productos que permiten a las personas conectarse a través de dispositivos móviles, PCs y otras plataformas.",
    dividend: null,
  },
  AMD: {
    symbol: "AMD", name: "Advanced Micro Devices Inc.", price: 182.30,
    asset_type: "Equity", exchange: "NASDAQ", sector: "Technology",
    market_cap_m: "295000", country: "US", ceo: "Lisa Su", employees: "26000",
    logo_url: "https://logo.clearbit.com/amd.com",
    description: "AMD designs and sells microprocessors, graphics processors, chipsets, and other semiconductor products.",
    description_es: "AMD diseña y vende microprocesadores, tarjetas gráficas, chipsets y otros productos semiconductores.",
    dividend: null,
  },
  NFLX: {
    symbol: "NFLX", name: "Netflix Inc.", price: 685.70,
    asset_type: "Equity", exchange: "NASDAQ", sector: "Communication Services",
    market_cap_m: "295000", country: "US", ceo: "Greg Peters", employees: "13000",
    logo_url: "https://logo.clearbit.com/netflix.com",
    description: "Netflix Inc. provides entertainment services including streaming series, films, and games.",
    description_es: "Netflix Inc. ofrece servicios de entretenimiento incluyendo series, películas y juegos en streaming.",
    dividend: null,
  },
  PYPL: {
    symbol: "PYPL", name: "PayPal Holdings Inc.", price: 68.20,
    asset_type: "Equity", exchange: "NASDAQ", sector: "Financial Services",
    market_cap_m: "73000", country: "US", ceo: "Alex Chriss", employees: "21000",
    logo_url: "https://logo.clearbit.com/paypal.com",
    description: "PayPal Holdings Inc. operates a technology platform that enables digital payments on behalf of merchants and consumers.",
    description_es: "PayPal Holdings Inc. opera una plataforma tecnológica que facilita pagos digitales para comerciantes y consumidores.",
    dividend: null,
  },
  COIN: {
    symbol: "COIN", name: "Coinbase Global Inc.", price: 248.90,
    asset_type: "Equity", exchange: "NASDAQ", sector: "Financial Services",
    market_cap_m: "60000", country: "US", ceo: "Brian Armstrong", employees: "3388",
    logo_url: "https://logo.clearbit.com/coinbase.com",
    description: "Coinbase Global Inc. provides financial infrastructure and technology for the cryptoeconomy.",
    description_es: "Coinbase Global Inc. ofrece infraestructura financiera y tecnología para la criptoeconomía.",
    dividend: null,
  },
  SPOT: {
    symbol: "SPOT", name: "Spotify Technology S.A.", price: 362.40,
    asset_type: "Equity", exchange: "NYSE", sector: "Communication Services",
    market_cap_m: "70000", country: "SE", ceo: "Daniel Ek", employees: "9800",
    logo_url: "https://logo.clearbit.com/spotify.com",
    description: "Spotify Technology S.A. provides audio streaming services, offering music, podcasts, and audiobooks.",
    description_es: "Spotify Technology S.A. ofrece servicios de streaming de audio, incluyendo música, podcasts y audiolibros.",
    dividend: null,
  },
  SPY: {
    symbol: "SPY", name: "SPDR S&P 500 ETF Trust", price: 541.20,
    asset_type: "ETF", exchange: "NYSE", sector: "Financial Services",
    market_cap_m: "520000", country: "US", ceo: null, employees: null,
    logo_url: "https://logo.clearbit.com/ssga.com",
    description: "The SPDR S&P 500 ETF Trust tracks the S&P 500 index.",
    description_es: "El SPDR S&P 500 ETF sigue al índice S&P 500.",
    dividend: { amount: 1.82, yield: 1.34, ex_date: "2026-06-20", payment_date: "2026-07-31" },
  },
};

export function getMockAsset(symbol: string): Asset | null {
  return ASSETS[symbol.toUpperCase()] ?? null;
}

// ── Transactions (50 total, last 6 months) ────────────────────────────────────

export const MOCK_TRANSACTIONS: Transaction[] = [
  // ── January 2026 ──────────────────────────────────────────────────────────

  // Deposit
  tx("dep-01", "2026-01-02", "DEPOSIT", null, "USD", 0, 5000.00, "Transferencia bancaria enero"),

  // BUY NVDA 2 shares @ $750
  tx("buy-01", "2026-01-05", "TRADE", "USD", "NVDA", 1500.00, 2.0, "Compra NVDA"),

  // BUY AAPL 5 shares @ $165
  tx("buy-02", "2026-01-12", "TRADE", "USD", "AAPL", 825.00, 5.0, "Compra AAPL"),

  // Expenses
  tx("exp-01", "2026-01-08", "CARD_PAYMENT", "USD", null, 8.50, 0, "Starbucks Coffee", "Starbucks"),
  tx("exp-02", "2026-01-15", "CARD_PAYMENT", "USD", null, 35.20, 0, "Uber Eats", "Uber Eats"),
  tx("exp-03", "2026-01-22", "CARD_PAYMENT", "USD", null, 15.99, 0, "Netflix", "Netflix"),

  // BUY MSFT 3 shares @ $380
  tx("buy-03", "2026-01-20", "TRADE", "USD", "MSFT", 1140.00, 3.0, "Compra MSFT"),

  // ── February 2026 ─────────────────────────────────────────────────────────

  // BUY TSLA 6 shares @ $210
  tx("buy-04", "2026-02-03", "TRADE", "USD", "TSLA", 1260.00, 6.0, "Compra TSLA"),

  // SELL AAPL 2 shares @ $170
  tx("sell-01", "2026-02-10", "TRADE", "AAPL", "USD", 2.0, 340.00, "Venta AAPL"),

  // BUY META 4 shares @ $490
  tx("buy-05", "2026-02-14", "TRADE", "USD", "META", 1960.00, 4.0, "Compra META"),

  // Expenses
  tx("exp-04", "2026-02-01", "CARD_PAYMENT", "USD", null, 127.40, 0, "Amazon.com", "Amazon"),
  tx("exp-05", "2026-02-12", "CARD_PAYMENT", "USD", null, 22.50, 0, "Uber", "Uber"),
  tx("exp-06", "2026-02-20", "CARD_PAYMENT", "USD", null, 89.00, 0, "Restaurant La Paloma", "La Paloma"),

  // BUY AMD 10 shares @ $165
  tx("buy-06", "2026-02-22", "TRADE", "USD", "AMD", 1650.00, 10.0, "Compra AMD"),

  // Deposit
  tx("dep-02", "2026-02-28", "DEPOSIT", null, "USD", 0, 3000.00, "Transferencia bancaria febrero"),

  // ── March 2026 ────────────────────────────────────────────────────────────

  // BUY AMZN 3 shares @ $180
  tx("buy-07", "2026-03-01", "TRADE", "USD", "AMZN", 540.00, 3.0, "Compra AMZN"),

  // Expenses
  tx("exp-07", "2026-03-05", "CARD_PAYMENT", "USD", null, 9.99, 0, "Spotify", "Spotify"),
  tx("exp-08", "2026-03-14", "CARD_PAYMENT", "USD", null, 18.30, 0, "McDonald's", "McDonalds"),

  // BUY COIN 5 shares @ $220
  tx("buy-08", "2026-03-10", "TRADE", "USD", "COIN", 1100.00, 5.0, "Compra COIN"),

  // Withdrawal
  tx("wdr-01", "2026-03-15", "WITHDRAWAL_LOCAL", "USD", null, 1500.00, 0, "Retiro bancario"),

  // BUY GOOGL 2 shares @ $160
  tx("buy-09", "2026-03-18", "TRADE", "USD", "GOOGL", 320.00, 2.0, "Compra GOOGL"),

  // Expense
  tx("exp-09", "2026-03-22", "CARD_PAYMENT", "USD", null, 65.00, 0, "Shell Combustible", "Shell"),

  // BUY SPOT 3 shares @ $330
  tx("buy-10", "2026-03-25", "TRADE", "USD", "SPOT", 990.00, 3.0, "Compra SPOT"),

  // SELL GOOGL 1 share @ $168
  tx("sell-02", "2026-03-28", "TRADE", "GOOGL", "USD", 1.0, 168.00, "Venta parcial GOOGL"),

  // ── April 2026 ────────────────────────────────────────────────────────────

  // Deposit
  tx("dep-03", "2026-04-01", "DEPOSIT", null, "USD", 0, 4500.00, "Transferencia bancaria abril"),

  // BUY NVDA 1.5 shares @ $800
  tx("buy-11", "2026-04-02", "TRADE", "USD", "NVDA", 1200.00, 1.5, "Compra NVDA"),

  // SELL TSLA 2 shares @ $215
  tx("sell-03", "2026-04-08", "TRADE", "TSLA", "USD", 2.0, 430.00, "Venta parcial TSLA"),

  // Expense
  tx("exp-10", "2026-04-10", "CARD_PAYMENT", "USD", null, 42.80, 0, "Farmacia del Centro", "Farmacia"),

  // BUY AAPL 5 shares @ $175
  tx("buy-12", "2026-04-15", "TRADE", "USD", "AAPL", 875.00, 5.0, "Compra AAPL"),

  // Expense
  tx("exp-11", "2026-04-18", "CARD_PAYMENT", "USD", null, 185.60, 0, "Zara Online", "Zara"),

  // BUY PYPL 15 shares @ $60
  tx("buy-13", "2026-04-22", "TRADE", "USD", "PYPL", 900.00, 15.0, "Compra PYPL"),

  // Expense
  tx("exp-12", "2026-04-25", "CARD_PAYMENT", "USD", null, 28.75, 0, "Rappi", "Rappi"),

  // ── May 2026 ──────────────────────────────────────────────────────────────

  // BUY TSLA 4 shares @ $230
  tx("buy-14", "2026-05-05", "TRADE", "USD", "TSLA", 920.00, 4.0, "Compra TSLA"),

  // Expense
  tx("exp-13", "2026-05-08", "CARD_PAYMENT", "USD", null, 13.99, 0, "Disney+", "Disney+"),

  // BUY NFLX 1.5 shares @ $650
  tx("buy-15", "2026-05-12", "TRADE", "USD", "NFLX", 975.00, 1.5, "Compra NFLX"),

  // Expense
  tx("exp-14", "2026-05-16", "CARD_PAYMENT", "USD", null, 112.00, 0, "Sushi Kyoto", "Sushi Kyoto"),

  // BUY AMD 8 shares @ $170
  tx("buy-16", "2026-05-20", "TRADE", "USD", "AMD", 1360.00, 8.0, "Compra AMD"),

  // Withdrawal
  tx("wdr-02", "2026-05-22", "WITHDRAWAL_LOCAL", "USD", null, 800.00, 0, "Retiro bancario"),

  // Expense
  tx("exp-15", "2026-05-25", "CARD_PAYMENT", "USD", null, 55.00, 0, "Gym Membership", "Smart Fit"),

  // SELL PYPL 6.5 shares @ $63
  tx("sell-04", "2026-05-28", "TRADE", "PYPL", "USD", 6.5, 409.50, "Venta parcial PYPL"),

  // Deposit
  tx("dep-04", "2026-05-30", "DEPOSIT", null, "USD", 0, 2000.00, "Transferencia bancaria mayo"),

  // ── June 2026 ─────────────────────────────────────────────────────────────

  // BUY MSFT 2 shares @ $400
  tx("buy-17", "2026-06-01", "TRADE", "USD", "MSFT", 800.00, 2.0, "Compra MSFT"),

  // Expense
  tx("exp-16", "2026-06-03", "CARD_PAYMENT", "USD", null, 75.50, 0, "YPF Nafta", "YPF"),

  // BUY AAPL 5.5 shares @ $185
  tx("buy-18", "2026-06-10", "TRADE", "USD", "AAPL", 1017.50, 5.5, "Compra AAPL"),

  // Expense
  tx("exp-17", "2026-06-12", "CARD_PAYMENT", "USD", null, 41.20, 0, "Uber Eats", "Uber Eats"),

  // BUY COIN 4 shares @ $235
  tx("buy-19", "2026-06-18", "TRADE", "USD", "COIN", 940.00, 4.0, "Compra COIN"),

  // SELL META 0.2 shares @ $528.40
  tx("sell-05", "2026-06-20", "TRADE", "META", "USD", 0.2, 105.68, "Venta parcial META"),

  // Expense
  tx("exp-18", "2026-06-22", "CARD_PAYMENT", "USD", null, 22.00, 0, "Cinema Hoyts", "Hoyts"),

  // BUY SPOT 2.5 shares @ $345
  tx("buy-20", "2026-06-25", "TRADE", "USD", "SPOT", 862.50, 2.5, "Compra SPOT"),

  // Deposit
  tx("dep-05", "2026-06-28", "DEPOSIT", null, "USD", 0, 3500.00, "Transferencia bancaria junio"),

  // ── Additional transactions (Jan–Jun 2026) ───────────────────────────────────

  tx("exp-19", "2026-01-28", "CARD_PAYMENT", "USD", null, 64.30, 0, "Farmacity", "Farmacity"),
  tx("exp-20", "2026-02-05", "CARD_PAYMENT", "USD", null, 19.90, 0, "Uber Eats", "Uber Eats"),
  tx("buy-21", "2026-02-18", "TRADE", "USD", "NFLX", 1300.00, 2.0, "Compra NFLX"),
  tx("exp-21", "2026-03-02", "CARD_PAYMENT", "USD", null, 48.10, 0, "Carrefour Express", "Carrefour"),
  tx("exp-22", "2026-03-19", "CARD_PAYMENT", "USD", null, 12.00, 0, "Spotify", "Spotify"),
  tx("buy-22", "2026-04-05", "TRADE", "USD", "MSFT", 1600.00, 4.0, "Compra MSFT"),
  tx("exp-23", "2026-04-28", "CARD_PAYMENT", "USD", null, 210.00, 0, "Aerolineas Argentinas", "Aerolineas"),
  tx("exp-24", "2026-05-03", "CARD_PAYMENT", "USD", null, 33.40, 0, "Starbucks Coffee", "Starbucks"),
  tx("sell-06", "2026-06-08", "TRADE", "AMD", "USD", 3.0, 546.90, "Venta parcial AMD"),
  tx("exp-25", "2026-06-30", "CARD_PAYMENT", "USD", null, 27.60, 0, "Netflix", "Netflix"),

  // ── July 2026 (current month) ────────────────────────────────────────────────
  tx("exp-26", "2026-07-01", "CARD_PAYMENT", "USD", null, 6.50, 0, "Starbucks Coffee", "Starbucks"),
];

// ── Paginate transactions ─────────────────────────────────────────────────────

export function filterAndPaginateTransactions(params: URLSearchParams): {
  data: { data: Transaction[]; pages: number; current_page: number; count: number };
} {
  const fromDate = params.get("from_date");
  const toDate = params.get("to_date");
  const status = params.get("status");
  const page = parseInt(params.get("page") ?? "1", 10);
  const limit = parseInt(params.get("limit") ?? "50", 10);

  let filtered = [...MOCK_TRANSACTIONS];

  if (status && status !== "ALL") {
    // All mock transactions are COMPLETED; filter only if status is specifically something else
    if (status === "COMPLETED") filtered = filtered; // all pass
    else filtered = [];
  }

  if (fromDate) {
    filtered = filtered.filter((tx) => tx.created_at.slice(0, 10) >= fromDate);
  }
  if (toDate) {
    filtered = filtered.filter((tx) => tx.created_at.slice(0, 10) <= toDate);
  }

  // Sort newest first
  filtered.sort((a, b) => b.created_at.localeCompare(a.created_at));

  const total = filtered.length;
  const pages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;
  const pageData = filtered.slice(start, start + limit);

  return {
    data: {
      data: pageData,
      pages,
      current_page: page,
      count: total,
    },
  };
}

// ── Mock price history (for /api/history in demo mode) ───────────────────────

function generatePriceHistory(
  basePrice: number,
  rangeDays: number,
  volatility = 0.015
): { date: string; price: number }[] {
  const points: { date: string; price: number }[] = [];
  let price = basePrice * (1 - volatility * rangeDays * 0.3); // start lower
  const now = new Date("2026-07-01");

  for (let i = rangeDays; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    // Skip weekends
    if (d.getDay() === 0 || d.getDay() === 6) continue;
    const change = (Math.random() - 0.48) * volatility;
    price = Math.max(price * (1 + change), 1);
    points.push({
      date: d.toISOString().slice(0, 10),
      price: Math.round(price * 100) / 100,
    });
  }

  // Pin last point to current known price
  if (points.length > 0) points[points.length - 1].price = basePrice;
  return points;
}

const RANGE_DAYS: Record<string, number> = {
  "3mo": 90,
  "6mo": 180,
  "1y": 365,
  "2y": 730,
  "5y": 1825,
};

export function getMockHistory(symbol: string, range: string): { date: string; price: number }[] {
  const asset = getMockAsset(symbol);
  if (!asset) return [];
  const days = RANGE_DAYS[range] ?? 365;
  // Use a deterministic-ish seed based on symbol to get consistent shapes
  return generatePriceHistory(asset.price, days, 0.012 + symbol.length * 0.001);
}
