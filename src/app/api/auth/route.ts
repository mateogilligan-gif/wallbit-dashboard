import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

const WALLBIT_BASE = "https://api.wallbit.io/api/public/v1";

export async function POST(req: NextRequest) {
  const { apiKey } = await req.json();

  if (!apiKey || typeof apiKey !== "string" || apiKey.trim().length < 10) {
    return NextResponse.json({ error: "Invalid API key format" }, { status: 400 });
  }

  // Validate the key — try stocks first, fall back to checking
  let validationOk = false;
  let errorMessage = "Invalid API key";

  for (const endpoint of ["/balance/stocks", "/balance/checking"]) {
    const res = await fetch(`${WALLBIT_BASE}${endpoint}`, {
      headers: { "X-API-Key": apiKey.trim() },
    });
    const body = await res.json().catch(() => ({}));
    console.log(`[auth] ${endpoint} → ${res.status}`, JSON.stringify(body));
    if (res.ok) {
      validationOk = true;
      break;
    }
    errorMessage = body.message ?? errorMessage;
    // 401 = bad key, no point trying more endpoints
    if (res.status === 401) break;
  }

  if (!validationOk) {
    return NextResponse.json({ error: errorMessage }, { status: 401 });
  }

  // Store in httpOnly cookie (never exposed to JavaScript)
  const cookieStore = await cookies();
  cookieStore.set("wb_api_key", apiKey.trim(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });

  return NextResponse.json({ ok: true });
}
