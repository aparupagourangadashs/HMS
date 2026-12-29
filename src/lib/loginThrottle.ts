const MAX_FAILURES = 5;
const LOCK_MS = 5 * 60 * 1000;

type Entry = { failures: number; lockedUntil: number };
const attempts = new Map<string, Entry>();

/** Per-process throttle. Use a shared store (e.g. the database) if running several instances. */
export function isLocked(username: string, now = Date.now()): boolean {
  const entry = attempts.get(username);
  return !!entry && entry.lockedUntil > now;
}

export function recordFailure(username: string, now = Date.now()): void {
  const entry = attempts.get(username) ?? { failures: 0, lockedUntil: 0 };
  entry.failures += 1;
  if (entry.failures >= MAX_FAILURES) {
    entry.lockedUntil = now + LOCK_MS;
    entry.failures = 0;
  }
  attempts.set(username, entry);
}

export function clearFailures(username: string): void {
  attempts.delete(username);
}
