import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { normalizeRateLimits, RATE_LIMIT_DEFAULTS, type RateLimits } from "@zerosweep/security-sdk";

/**
 * Live rate-limit configuration (Admin > Platform Ops).
 *
 * The DB row (PlatformControl.rateLimits) is the source of truth; this
 * in-process cache is what the middleware reads per request, refreshed
 * on boot and on every operator change, so a change applies without a
 * restart. The Free Scan engine is a separate process in the same
 * container, so the current values are also written to a small JSON
 * file it re-reads per scan (FREESCAN_RATE_LIMIT_FILE overrides the
 * path; local dev without the file simply keeps the engine default).
 */
let current: RateLimits = { ...RATE_LIMIT_DEFAULTS };

export function getRateLimits(): RateLimits {
  return current;
}

export function rateLimitFilePath(): string {
  return process.env.FREESCAN_RATE_LIMIT_FILE || join(tmpdir(), "zerosweep-rate-limits.json");
}

/** Update the cache and mirror to the shared file. File errors are
 *  swallowed: the API limiters still apply, and the engine falls back
 *  to its safe default rather than failing scans. */
export function applyRateLimits(input: unknown): RateLimits {
  current = normalizeRateLimits(input);
  try {
    writeFileSync(rateLimitFilePath(), JSON.stringify(current), { mode: 0o600 });
  } catch {
    /* best effort — see above */
  }
  return current;
}

export function resetRateLimitsForTests(): void {
  current = { ...RATE_LIMIT_DEFAULTS };
}
