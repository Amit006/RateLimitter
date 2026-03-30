// middleware.ts (place in project root, same level as app/)
// Next.js Edge Middleware — runs before every matched request

import { NextRequest, NextResponse } from "next/server";

// ⚠️ Edge Middleware can't import Node modules or use global singletons
// For a real app, use Redis here. For this demo, we use a simple Map.
// This Map resets on cold starts but works for demonstration.

const requestLog = new Map<string, number[]>();
const MAX_REQUESTS = 20;
const WINDOW_MS = 60_000; // 60 seconds

export function middleware(request: NextRequest) {
  // Only rate-limit API routes (skip demo page, static assets, etc.)
  if (!request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  // Skip the demo test endpoint (it has its own limiter)
  if (request.nextUrl.pathname.startsWith("/api/test-rate-limit")) {
    return NextResponse.next();
  }

  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";

  const now = Date.now();
  const cutoff = now - WINDOW_MS;

  let timestamps = (requestLog.get(clientIp) || []).filter((t) => t > cutoff);

  const headers = new Headers();
  headers.set("X-RateLimit-Limit", MAX_REQUESTS.toString());

  if (timestamps.length >= MAX_REQUESTS) {
    const oldest = Math.min(...timestamps);
    const retryAfter = Math.ceil((oldest + WINDOW_MS - now) / 1000);

    headers.set("X-RateLimit-Remaining", "0");
    headers.set("Retry-After", retryAfter.toString());
    headers.set("X-RateLimit-Reset", Math.ceil((oldest + WINDOW_MS) / 1000).toString());

    return NextResponse.json(
      {
        error: "Too Many Requests",
        message: `Rate limit exceeded. Retry in ${retryAfter}s.`,
        retryAfter,
      },
      { status: 429, headers }
    );
  }

  timestamps.push(now);
  requestLog.set(clientIp, timestamps);

  const remaining = MAX_REQUESTS - timestamps.length;
  headers.set("X-RateLimit-Remaining", remaining.toString());

  const response = NextResponse.next();
  response.headers.set("X-RateLimit-Limit", MAX_REQUESTS.toString());
  response.headers.set("X-RateLimit-Remaining", remaining.toString());
  return response;
}

export const config = {
  matcher: "/api/:path*",
};