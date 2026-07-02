import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getMockHistory } from "@/lib/mock-data";

// Fetches daily price history from Yahoo Finance
// Usage: GET /api/history?symbol=AAPL&range=1y
export async function GET(req: NextRequest) {
  const cookieStore = await cookies();
  const isDemo = cookieStore.get("wb_demo")?.value === "true";

  const { searchParams } = new URL(req.url);
  const symbol = searchParams.get("symbol");
  const range = searchParams.get("range") ?? "1y";

  if (!symbol) {
    return NextResponse.json({ error: "symbol required" }, { status: 400 });
  }

  if (isDemo) {
    const data = getMockHistory(symbol, range);
    return NextResponse.json({ symbol, data });
  }

  if (!cookieStore.get("wb_api_key")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=1d&includePrePost=false`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0",
        Accept: "application/json",
      },
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      return NextResponse.json({ error: `Yahoo Finance error: ${res.status}` }, { status: 502 });
    }

    const json = await res.json();
    const result = json?.chart?.result?.[0];
    if (!result) {
      return NextResponse.json({ error: "No data returned" }, { status: 404 });
    }

    const timestamps: number[] = result.timestamp ?? [];
    const closes: number[] = result.indicators?.quote?.[0]?.close ?? [];

    const data = timestamps
      .map((ts, i) => ({
        date: new Date(ts * 1000).toISOString().slice(0, 10),
        price: closes[i] ?? null,
      }))
      .filter((d) => d.price !== null && !isNaN(d.price as number));

    return NextResponse.json({ symbol, data });
  } catch (err) {
    console.error("[history]", err);
    return NextResponse.json({ error: "Failed to fetch history" }, { status: 500 });
  }
}
