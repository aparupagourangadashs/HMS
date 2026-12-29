/**
 * Date helpers. The server is expected to run in the hospital's time zone (set TZ, e.g.
 * TZ=Asia/Kolkata); date-only filters are interpreted as local calendar days.
 */

const pad = (n: number) => String(n).padStart(2, "0");

export function toDateInput(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function toDateTimeInput(date: Date): string {
  return `${toDateInput(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Parses YYYY-MM-DD as local midnight. Returns null when invalid. */
export function parseDateInput(value: string | undefined | null): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.getMonth() === m - 1 ? date : null;
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Inclusive from/to calendar days → half-open [gte, lt) range. Defaults to today. */
export function dayRange(from?: string | null, to?: string | null): { gte: Date; lt: Date; from: string; to: string } {
  const today = startOfDay(new Date());
  const start = parseDateInput(from) ?? today;
  let end = parseDateInput(to) ?? start;
  if (end < start) end = start;
  return { gte: start, lt: addDays(end, 1), from: toDateInput(start), to: toDateInput(end) };
}

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDate(date: Date | null | undefined): string {
  return date ? dateFmt.format(date) : "—";
}

export function formatDateTime(date: Date | null | undefined): string {
  return date ? dateTimeFmt.format(date) : "—";
}
