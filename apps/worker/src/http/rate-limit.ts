import type { Env } from '../env';

/** Seconds a limited client should wait; the limiter window is 60 s. */
export const RETRY_AFTER_SECONDS = 60;

export type RateLimitDecision =
  { readonly allowed: true } | { readonly allowed: false; readonly retryAfterSeconds: number };

/**
 * Two Cloudflare rate limiters: one per client IP (fair use) and one shared by everybody
 * (protects the LLM quota and budget). Both are configured in wrangler.jsonc. Limits are
 * counted per Cloudflare location, which is enough to stop abuse of a demo.
 */
export async function checkRateLimit(request: Request, env: Env): Promise<RateLimitDecision> {
  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  const checks: [RateLimit | undefined, string][] = [
    [env.RATE_LIMITER_IP, `ip:${ip}`],
    [env.RATE_LIMITER_GLOBAL, 'global'],
  ];
  for (const [limiter, key] of checks) {
    if (limiter !== undefined) {
      const { success } = await limiter.limit({ key });
      if (!success) {
        return { allowed: false, retryAfterSeconds: RETRY_AFTER_SECONDS };
      }
    }
  }
  return { allowed: true };
}
