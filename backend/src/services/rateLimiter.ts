export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  remaining: number;
}

export class SlidingWindowRateLimiter {
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly buckets = new Map<string, number[]>();

  constructor(maxRequests = 5, windowMs = 10_000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  public consume(key: string, now = Date.now()): RateLimitResult {
    const cutoff = now - this.windowMs;
    const existing = this.buckets.get(key) ?? [];
    const active = existing.filter((ts) => ts > cutoff);

    if (active.length >= this.maxRequests) {
      const oldestActive = active[0];
      const retryAfterMs = Math.max(1000, oldestActive + this.windowMs - now);
      this.buckets.set(key, active);
      return {
        allowed: false,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
        remaining: 0,
      };
    }

    active.push(now);
    this.buckets.set(key, active);
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remaining: this.maxRequests - active.length,
    };
  }

  public reset(): void {
    this.buckets.clear();
  }
}

export const chatRateLimiter = new SlidingWindowRateLimiter(5, 10_000);
