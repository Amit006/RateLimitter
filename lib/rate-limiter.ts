// lib/rate-limiter.ts
// ============================================================
// Rate Limiter - Core Library (In-Memory)
// Algorithms: Sliding Window, Fixed Window, Token Bucket, Tiered
// ============================================================

export interface RateLimitMeta {
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  meta: RateLimitMeta;
}

// ---- SLIDING WINDOW LOG ----

export class SlidingWindowRateLimiter {
  private maxRequests: number;
  private windowMs: number;
  private requests: Map<string, number[]> = new Map();

  constructor(maxRequests: number, windowSeconds: number) {
    this.maxRequests = maxRequests;
    this.windowMs = windowSeconds * 1000;
  }

  isAllowed(clientId: string): RateLimitResult {
    const now = Date.now();
    const cutoff = now - this.windowMs;

    let timestamps = (this.requests.get(clientId) || []).filter(
      (t) => t > cutoff
    );

    const remaining = Math.max(0, this.maxRequests - timestamps.length);
    const resetAt =
      timestamps.length > 0
        ? Math.min(...timestamps) + this.windowMs
        : now + this.windowMs;

    if (timestamps.length < this.maxRequests) {
      timestamps.push(now);
      this.requests.set(clientId, timestamps);
      return {
        allowed: true,
        meta: {
          limit: this.maxRequests,
          remaining: remaining - 1,
          resetAt,
          retryAfterMs: 0,
        },
      };
    }

    const oldest = Math.min(...timestamps);
    const retryAfterMs = Math.max(0, oldest + this.windowMs - now);
    this.requests.set(clientId, timestamps);

    return {
      allowed: false,
      meta: { limit: this.maxRequests, remaining: 0, resetAt, retryAfterMs },
    };
  }

  reset(clientId: string) {
    this.requests.delete(clientId);
  }

  resetAll() {
    this.requests.clear();
  }
}

// ---- FIXED WINDOW ----

export class FixedWindowRateLimiter {
  private maxRequests: number;
  private windowMs: number;
  private windows: Map<string, { count: number; windowStart: number }> =
    new Map();

  constructor(maxRequests: number, windowSeconds: number) {
    this.maxRequests = maxRequests;
    this.windowMs = windowSeconds * 1000;
  }

  isAllowed(clientId: string): RateLimitResult {
    const now = Date.now();
    const currentWindow = Math.floor(now / this.windowMs) * this.windowMs;

    let data = this.windows.get(clientId);
    if (!data || data.windowStart !== currentWindow) {
      data = { count: 0, windowStart: currentWindow };
    }

    const remaining = Math.max(0, this.maxRequests - data.count);
    const resetAt = currentWindow + this.windowMs;

    if (data.count < this.maxRequests) {
      data.count++;
      this.windows.set(clientId, data);
      return {
        allowed: true,
        meta: {
          limit: this.maxRequests,
          remaining: remaining - 1,
          resetAt,
          retryAfterMs: 0,
        },
      };
    }

    this.windows.set(clientId, data);
    return {
      allowed: false,
      meta: {
        limit: this.maxRequests,
        remaining: 0,
        resetAt,
        retryAfterMs: resetAt - now,
      },
    };
  }

  resetAll() {
    this.windows.clear();
  }
}

// ---- TOKEN BUCKET ----

interface Bucket {
  tokens: number;
  lastRefill: number;
}

export class TokenBucketRateLimiter {
  private maxTokens: number;
  private refillRate: number;
  private buckets: Map<string, Bucket> = new Map();

  constructor(maxTokens: number, refillRate: number) {
    this.maxTokens = maxTokens;
    this.refillRate = refillRate;
  }

  isAllowed(clientId: string, tokensRequired: number = 1): RateLimitResult {
    const now = Date.now();
    let bucket = this.buckets.get(clientId);

    if (!bucket) {
      bucket = { tokens: this.maxTokens, lastRefill: now };
    }

    // Refill tokens based on elapsed time (floor = only whole tokens count)
    const elapsed = (now - bucket.lastRefill) / 1000;
    const newTokens = Math.floor(elapsed * this.refillRate);
    if (newTokens > 0) {
      bucket.tokens = Math.min(this.maxTokens, bucket.tokens + newTokens);
      bucket.lastRefill = now;
    }

    if (bucket.tokens >= tokensRequired) {
      // Allowed: consume token and advance the clock
      bucket.tokens -= tokensRequired;
      bucket.lastRefill = now;
      this.buckets.set(clientId, bucket);
      return {
        allowed: true,
        meta: {
          limit: this.maxTokens,
          remaining: Math.floor(bucket.tokens),
          resetAt:
            now +
            ((this.maxTokens - bucket.tokens) / this.refillRate) * 1000,
          retryAfterMs: 0,
        },
      };
    }

    // Rejected: advance clock (so we don't double-count elapsed time)
    // but calculate retry based on how many tokens we still need
    bucket.lastRefill = now;
    const tokensNeeded = tokensRequired - bucket.tokens;
    const retryAfterMs = (tokensNeeded / this.refillRate) * 1000;
    this.buckets.set(clientId, bucket);

    return {
      allowed: false,
      meta: {
        limit: this.maxTokens,
        remaining: Math.floor(bucket.tokens),
        resetAt: now + retryAfterMs,
        retryAfterMs,
      },
    };
  }

  resetAll() {
    this.buckets.clear();
  }
}

// ---- TIERED RATE LIMITER ----

export type UserTier = "free" | "pro" | "enterprise";

export interface TierConfig {
  maxRequests: number;
  windowSeconds: number;
  label: string;
}

export const TIER_CONFIGS: Record<UserTier, TierConfig> = {
  free:       { maxRequests: 5,    windowSeconds: 60, label: "Free" },
  pro:        { maxRequests: 30,   windowSeconds: 60, label: "Pro" },
  enterprise: { maxRequests: 100,  windowSeconds: 60, label: "Enterprise" },
};

export class TieredRateLimiter {
  private limiters: Map<UserTier, SlidingWindowRateLimiter> = new Map();
  private tierConfigs: Record<UserTier, TierConfig>;

  constructor(customConfigs?: Partial<Record<UserTier, TierConfig>>) {
    this.tierConfigs = { ...TIER_CONFIGS, ...customConfigs };

    for (const [tier, config] of Object.entries(this.tierConfigs)) {
      this.limiters.set(
        tier as UserTier,
        new SlidingWindowRateLimiter(config.maxRequests, config.windowSeconds)
      );
    }
  }

  isAllowed(clientId: string, tier: UserTier): RateLimitResult {
    const limiter = this.limiters.get(tier);
    if (!limiter) {
      throw new Error("Unknown tier: " + tier);
    }
    const result = limiter.isAllowed(clientId);
    return {
      ...result,
      meta: {
        ...result.meta,
        limit: this.tierConfigs[tier].maxRequests,
      },
    };
  }

  getTierConfig(tier: UserTier): TierConfig {
    return this.tierConfigs[tier];
  }

  resetAll() {
    this.limiters.forEach((l) => l.resetAll());
  }

  reset(clientId: string) {
    this.limiters.forEach((l) => l.reset(clientId));
  }
}

// ---- ALGORITHM REGISTRY ----

export type AlgorithmType = "sliding-window" | "fixed-window" | "token-bucket" | "tiered";

export function createLimiter(
  algorithm: AlgorithmType,
  config: { maxRequests: number; windowSeconds: number; refillRate?: number }
) {
  switch (algorithm) {
    case "sliding-window":
      return new SlidingWindowRateLimiter(config.maxRequests, config.windowSeconds);
    case "fixed-window":
      return new FixedWindowRateLimiter(config.maxRequests, config.windowSeconds);
    case "token-bucket":
      return new TokenBucketRateLimiter(config.maxRequests, config.refillRate ?? 2);
    case "tiered":
      return new TieredRateLimiter();
  }
}