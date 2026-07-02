/**
 * Wallbit API proxy — reads the API key from an httpOnly cookie and
 * forwards all requests to api.wallbit.io/api/public/v1
 *
 * In demo mode (wb_demo=true cookie), returns mock data instead of proxying.
 */

import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  MOCK_STOCKS,
  MOCK_CHECKING,
  getMockAsset,
  filterAndPaginateTransactions,
} from "@/lib/mock-data";

const WALLBIT_BASE = "https://api.wallbit.io/api/public/v1";

function demoHandler(
  req: NextRequest,
  path: string[]
): NextResponse | null {
  const joined = path.join("/");

  // /balance/stocks
  if (joined === "balance/stocks") {
    return NextResponse.json(MOCK_STOCKS);
  }

  // /balance/checking
  if (joined === "balance/checking") {
    return NextResponse.json(MOCK_CHECKING);
  }

  // /transactions
  if (joined === "transactions") {
    return NextResponse.json(
      filterAndPaginateTransactions(req.nextUrl.searchParams)
    );
  }

  // /assets/{symbol}
  if (path[0] === "assets" && path.length === 2) {
    const symbol = path[1].toUpperCase();
    const asset = getMockAsset(symbol);
    if (asset) return NextResponse.json({ data: asset });
    return NextResponse.json({ error: "Symbol not found" }, { status: 404 });
  }

  // Unhandled demo path — return empty success
  return NextResponse.json({ data: [] });
}

async function handler(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const cookieStore = await cookies();
  const isDemo = cookieStore.get("wb_demo")?.value === "true";
  const { path } = await params;

  if (isDemo) {
    return demoHandler(req, path) ?? NextResponse.json({ data: [] });
  }

  const apiKey = cookieStore.get("wb_api_key")?.value;
  if (!apiKey) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const wallbitPath = "/" + path.join("/");
  const targetUrl = new URL(WALLBIT_BASE + wallbitPath);

  req.nextUrl.searchParams.forEach((value, key) => {
    targetUrl.searchParams.set(key, value);
  });

  const isBodyMethod = ["POST", "PUT", "PATCH"].includes(req.method);

  const upstream = await fetch(targetUrl.toString(), {
    method: req.method,
    headers: {
      "X-API-Key": apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: isBodyMethod ? await req.text() : undefined,
  });

  const data = await upstream.json().catch(() => ({}));
  return NextResponse.json(data, { status: upstream.status });
}

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
