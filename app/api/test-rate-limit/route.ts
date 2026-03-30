// app/api/test-rate-limit/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getDemoLimiter, resetDemoLimiters } from "@/lib/limiter-store";
import { TieredRateLimiter, TIER_CONFIGS, type AlgorithmType, type UserTier } from "@/lib/rate-limiter";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      algorithm = "sliding-window" as AlgorithmType,
      maxRequests = 5,
      windowSeconds = 10,
      refillRate = 2,
      clientId = "demo-user",
      tier = "free" as UserTier,
      action = "request",
    } = body;

    if (action === "reset") {
      resetDemoLimiters();
      return NextResponse.json({ success: true, message: "All limiters reset" });
    }

    const limiter = getDemoLimiter(algorithm, maxRequests, windowSeconds, refillRate);

    let result;
    if (algorithm === "tiered" && limiter instanceof TieredRateLimiter) {
      result = limiter.isAllowed(clientId, tier);
      const tierConfig = TIER_CONFIGS[tier];
      return NextResponse.json({
        ...result,
        algorithm,
        clientId,
        tier,
        tierConfig,
        timestamp: Date.now(),
      });
    } else {
      result = (limiter as any).isAllowed(clientId);
    }

    return NextResponse.json({
      ...result,
      algorithm,
      clientId,
      timestamp: Date.now(),
      config: { maxRequests, windowSeconds, refillRate },
    });
  } catch (error) {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }
}