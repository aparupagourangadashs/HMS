import Link from "next/link";
import type { ReactNode } from "react";
import { Inbox, Search, type LucideIcon } from "lucide-react";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-1 h-9 w-1 shrink-0 rounded-full bg-gradient-to-b from-accent to-[#6b5ba7]" aria-hidden />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {description && <p className="mt-1 max-w-3xl text-sm leading-6 text-muted">{description}</p>}
        </div>
      </div>
      {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({
  title,
  description,
  actions,
  children,
  className = "",
  flush = false,
}: {
  title?: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  flush?: boolean;
}) {
  return (
    <section className={`card min-w-0 ${className}`}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-t-xl border-b border-border bg-gradient-to-r from-[#f7faff] to-white px-5 py-4">
          <div className="min-w-0">
            {title && <h2 className="flex items-center gap-2 text-base font-semibold"><span className="size-1.5 rounded-full bg-accent" aria-hidden />{title}</h2>}
            {description && <p className="text-xs text-muted">{description}</p>}
          </div>
          {actions && <div className="no-print flex max-w-full flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div
        className={flush ? "relative overflow-x-auto focus-visible:outline-2 focus-visible:outline-accent print:overflow-visible" : "p-4 sm:p-5"}
        role={flush ? "region" : undefined}
        aria-label={flush ? `${title ?? "Card"} content, scroll horizontally if needed` : undefined}
        tabIndex={flush ? 0 : undefined}
      >
        {children}
      </div>
    </section>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center text-muted">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-[#edf3fa] text-brand">
        <Inbox className="size-7" aria-hidden />
      </span>
      <p className="font-medium text-foreground">{title}</p>
      {children && <div className="text-sm">{children}</div>}
    </div>
  );
}

/** GET search form; keeps other query parameters via hidden inputs. */
export function SearchForm({
  placeholder,
  defaultValue,
  keep = {},
  children,
}: {
  placeholder: string;
  defaultValue?: string;
  keep?: Record<string, string | undefined>;
  children?: ReactNode;
}) {
  return (
    <form className="no-print flex flex-wrap items-end gap-2" role="search">
      {Object.entries(keep).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      <div className="relative min-w-0 basis-full sm:min-w-72 sm:flex-1">
        <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted" aria-hidden />
        <input
          className="input pl-9"
          type="search"
          name="q"
          defaultValue={defaultValue}
          placeholder={placeholder}
          aria-label={placeholder}
        />
      </div>
      {children}
      <button className="btn btn-primary" type="submit">
        Search
      </button>
    </form>
  );
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "success" | "warning" | "danger"; children: ReactNode }) {
  const tones = {
    neutral: "bg-surface-muted text-muted border border-border",
    success: "bg-emerald-50 text-emerald-800",
    warning: "bg-warning-soft text-warning",
    danger: "bg-danger-soft text-danger",
  };
  return <span className={`badge ${tones[tone]}`}>{children}</span>;
}

export function Stat({ label, value, hint, href, icon: Icon }: { label: string; value: ReactNode; hint?: string; href?: string; icon?: LucideIcon }) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</p>
        {Icon && <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#edf3fa] text-brand"><Icon className="size-4" aria-hidden /></span>}
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground tabular-nums">{value}</p>
      {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}
    </>
  );
  return href ? (
    <Link href={href} className="card block p-5 transition-colors hover:border-accent/50">
      {body}
    </Link>
  ) : (
    <div className="card p-5">{body}</div>
  );
}

/** Two-column read-only details list for receipts and summaries. */
export function Details({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm min-[400px]:grid-cols-2 lg:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs text-muted">{label}</dt>
          <dd className="font-medium">{value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warning" | "danger"; children: ReactNode }) {
  const tones = {
    info: "border-blue-200 bg-blue-50 text-blue-900",
    warning: "border-warning/30 bg-warning-soft text-warning",
    danger: "border-danger/30 bg-danger-soft text-danger",
  };
  return <div className={`rounded-md border px-4 py-3 text-sm ${tones[tone]}`}>{children}</div>;
}
