// lib/limiter-store.ts
// Singleton store — survives across API requests in dev & prod

import {
  SlidingWindowRateLimiter,
  FixedWindowRateLimiter,
  TokenBucketRateLimiter,
  TieredRateLimiter,
  type AlgorithmType,
  type UserTier,
} from "./rate-limiter";

type AnyLimiter =
  | SlidingWindowRateLimiter
  | FixedWindowRateLimiter
  | TokenBucketRateLimiter
  | TieredRateLimiter;

// Demo-specific limiters (separate from middleware, configurable from UI)
const globalForDemo = globalThis as unknown as {
  __demoLimiters?: Map<string, AnyLimiter>;
};

export function getDemoLimiter(
  algorithm: AlgorithmType,
  maxRequests: number,
  windowSeconds: number,
  refillRate: number = 2
): AnyLimiter {
  if (!globalForDemo.__demoLimiters) {
    globalForDemo.__demoLimiters = new Map();
  }

  const key =
    algorithm === "tiered"
      ? "tiered-singleton"
      : `${algorithm}-${maxRequests}-${windowSeconds}-${refillRate}`;

  let limiter = globalForDemo.__demoLimiters.get(key);

  if (!limiter) {
    switch (algorithm) {
      case "sliding-window":
        limiter = new SlidingWindowRateLimiter(maxRequests, windowSeconds);
        break;
      case "fixed-window":
        limiter = new FixedWindowRateLimiter(maxRequests, windowSeconds);
        break;
      case "token-bucket":
        limiter = new TokenBucketRateLimiter(maxRequests, refillRate);
        break;
      case "tiered":
        limiter = new TieredRateLimiter();
        break;
    }
    globalForDemo.__demoLimiters.set(key, limiter);
  }

  return limiter;
}

export function resetDemoLimiters() {
  if (globalForDemo.__demoLimiters) {
    globalForDemo.__demoLimiters.forEach((l) => l.resetAll());
    globalForDemo.__demoLimiters.clear();
  }
}