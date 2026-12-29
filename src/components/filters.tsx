import type { ReactNode } from "react";

/** GET filter with an inclusive from/to date range and an optional search box. */
export function DateRangeFilter({
  from,
  to,
  query,
  queryPlaceholder,
  children,
}: {
  from: string;
  to: string;
  query?: string;
  queryPlaceholder?: string;
  children?: ReactNode;
}) {
  return (
    <form className="no-print flex flex-wrap items-end gap-2">
      <label className="text-xs text-muted">
        From
        <input type="date" name="from" defaultValue={from} className="input mt-1 w-40" />
      </label>
      <label className="text-xs text-muted">
        To
        <input type="date" name="to" defaultValue={to} className="input mt-1 w-40" />
      </label>
      {children}
      {queryPlaceholder && (
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder={queryPlaceholder}
          aria-label={queryPlaceholder}
          className="input w-64"
        />
      )}
      <button className="btn btn-primary" type="submit">
        Apply
      </button>
    </form>
  );
}
