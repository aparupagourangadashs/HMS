import { formatDateTime } from "@/lib/dates";
import { toDecimalString } from "@/lib/money";
import type { Cell, ColumnKind, ReportResult } from "@/lib/reports";

const dateOnly = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" });

/** Plain-text cell value used by CSV export. Money is written as a decimal number. */
export function csvValue(value: Cell, kind: ColumnKind = "text"): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return kind === "date" ? dateOnly.format(value) : formatDateTime(value);
  if (kind === "money" && typeof value === "number") return toDecimalString(value);
  return String(value);
}

function escape(text: string): string {
  // Neutralise spreadsheet formulas in user-entered text (CSV injection).
  const safe = /^[=+\-@\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(result: ReportResult): string {
  const lines = [result.columns.map((c) => escape(c.label)).join(",")];
  for (const row of result.rows) {
    lines.push(result.columns.map((c) => escape(csvValue(row[c.key], c.kind))).join(","));
  }
  const totals = columnTotals(result);
  if (Object.keys(totals).length) {
    lines.push(result.columns.map((c, i) => (c.key in totals ? csvValue(totals[c.key], c.kind) : i === 0 ? "Total" : "")).join(","));
  }
  // BOM so Excel opens UTF-8 (₹, names) correctly.
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

export function columnTotals(result: ReportResult): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const c of result.columns) {
    if (c.total) totals[c.key] = result.rows.reduce((t, r) => t + (typeof r[c.key] === "number" ? (r[c.key] as number) : 0), 0);
  }
  return totals;
}
