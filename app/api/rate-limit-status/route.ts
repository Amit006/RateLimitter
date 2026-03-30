// app/api/rate-limit-status/route.ts
// Returns current middleware rate limit status for the caller

import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  // This route is rate-limited by middleware.ts
  // If you reach here, the request was allowed
  return NextResponse.json({
    message: "This endpoint is protected by the global rate limiter middleware.",
    yourIp:
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown",
    timestamp: Date.now(),
    rateLimitInfo: {
      limit: 20,
      window: "60 seconds",
      algorithm: "Sliding Window (in middleware.ts)",
    },
  });
}