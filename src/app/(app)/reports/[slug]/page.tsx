import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { formatDate, formatDateTime } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { PAYMENT_MODE_LABELS } from "@/lib/labels";
import { findReport, parseFilters, type Cell, type Column } from "@/lib/reports";
import { columnTotals } from "@/lib/csv";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { PrintButton } from "@/components/form";
import { HospitalDocumentBrand } from "@/components/print";

export async function generateMetadata({ params }: PageProps<"/reports/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return { title: findReport(slug)?.title ?? "Report" };
}

function display(value: Cell, column: Column): string {
  if (value === null || value === undefined || value === "") return "—";
  if (value instanceof Date) return column.kind === "date" ? formatDate(value) : formatDateTime(value);
  if (column.kind === "money" && typeof value === "number") return formatMoney(value);
  return String(value);
}

const numeric = (c: Column) => c.kind === "money" || c.kind === "int";

export default async function ReportPage({ params, searchParams }: PageProps<"/reports/[slug]">) {
  await requirePage("reports");
  const { slug } = await params;
  const report = findReport(slug);
  if (!report) notFound();
  const raw = await searchParams;
  const filters = parseFilters(raw);
  const has = (k: (typeof report.filters)[number]) => report.filters.includes(k);

  const [result, doctors, departments, staff] = await Promise.all([
    report.run(filters),
    has("doctor") ? prisma.doctor.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }) : [],
    has("department") ? prisma.department.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }) : [],
    has("staff") ? prisma.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }) : [],
  ]);
  const totals = columnTotals(result);
  const query = new URLSearchParams(
    Object.entries({
      from: filters.from,
      to: filters.to,
      doctor: filters.doctorId?.toString(),
      department: filters.departmentId?.toString(),
      mode: filters.mode ?? undefined,
      staff: filters.staffId?.toString(),
      q: filters.q || undefined,
    }).filter((e): e is [string, string] => !!e[1]),
  );

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface p-4 print:rounded-none print:border-0 print:p-0">
        <HospitalDocumentBrand />
        <p className="text-sm text-muted">{filters.from} to {filters.to}</p>
      </div>
      <PageHeader
        title={report.title}
        description={report.description}
        actions={
          <>
            <Link className="btn" href="/reports">
              All reports
            </Link>
            <a className="btn" href={`/reports/${report.slug}/export?${query}`}>
              <Download className="size-4" aria-hidden />
              Export CSV
            </a>
            <PrintButton />
          </>
        }
      />
      <div className="space-y-4">
        <Card className="no-print">
          <form className="flex flex-wrap items-end gap-3">
            <label className="text-xs text-muted">
              {report.dateLabel ?? "From"}
              <input type="date" name="from" defaultValue={filters.from} className="input mt-1 w-40" />
            </label>
            <label className="text-xs text-muted">
              To
              <input type="date" name="to" defaultValue={filters.to} className="input mt-1 w-40" />
            </label>
            {has("doctor") && (
              <FilterSelect name="doctor" label="Doctor" value={filters.doctorId} options={doctors.map((d) => [d.id, d.name])} />
            )}
            {has("department") && (
              <FilterSelect name="department" label="Department" value={filters.departmentId} options={departments.map((d) => [d.id, d.name])} />
            )}
            {has("mode") && (
              <FilterSelect name="mode" label="Payment mode" value={filters.mode} options={Object.entries(PAYMENT_MODE_LABELS)} />
            )}
            {has("staff") && <FilterSelect name="staff" label="Staff" value={filters.staffId} options={staff.map((s) => [s.id, s.name])} />}
            {has("q") && (
              <label className="text-xs text-muted">
                Patient
                <input type="search" name="q" defaultValue={filters.q} placeholder="UHID, name or mobile" className="input mt-1 w-56" />
              </label>
            )}
            <button className="btn btn-primary" type="submit">
              Run report
            </button>
          </form>
        </Card>

        {result.truncated && <Notice tone="warning">Showing the first 5,000 records. Narrow the date range for complete results.</Notice>}

        {result.summary && (
          <div className="flex flex-wrap gap-3">
            {result.summary.map(([label, value]) => (
              <div key={label} className="card px-4 py-2 text-sm">
                <span className="text-muted">{label}: </span>
                <span className="font-semibold tabular-nums">{formatMoney(value)}</span>
              </div>
            ))}
          </div>
        )}

        <Card title={`${result.rows.length} row(s) · ${filters.from} to ${filters.to}`} flush>
          {result.rows.length === 0 ? (
            <EmptyState title="No records for these filters" />
          ) : (
            <div className="overflow-x-auto print:overflow-visible">
              <table className="table">
                <thead>
                  <tr>
                    {result.columns.map((c) => (
                      <th key={c.key} className={numeric(c) ? "text-right" : ""}>
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((row, i) => (
                    <tr key={i}>
                      {result.columns.map((c) => (
                        <td key={c.key} className={numeric(c) ? "text-right tabular-nums" : c.kind === "datetime" ? "text-xs whitespace-nowrap" : ""}>
                          {display(row[c.key], c)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                {Object.keys(totals).length > 0 && (
                  <tfoot>
                    <tr className="font-semibold">
                      {result.columns.map((c, i) => (
                        <td key={c.key} className={numeric(c) ? "text-right tabular-nums" : ""}>
                          {c.key in totals ? display(totals[c.key], c) : i === 0 ? "Total" : ""}
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

function FilterSelect({
  name,
  label,
  value,
  options,
}: {
  name: string;
  label: string;
  value: string | number | null;
  options: [string | number, string][];
}) {
  return (
    <label className="text-xs text-muted">
      {label}
      <select name={name} defaultValue={value ?? ""} className="input mt-1 w-48">
        <option value="">All</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}
