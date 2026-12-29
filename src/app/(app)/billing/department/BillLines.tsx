"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useFieldError } from "@/components/form";
import { formatMoney, parseAmount } from "@/lib/money";

export type TestOption = { id: number; name: string; departmentId: number; department: string; amount: number };

type Line = { key: number; departmentId: string; testId: string; discount: string };

let nextKey = 1;
const blank = (): Line => ({ key: nextKey++, departmentId: "", testId: "", discount: "0" });

/** Multi-line test picker. Amounts shown here are for preview; the server re-prices from the master. */
export function BillLines({ tests }: { tests: TestOption[] }) {
  const [lines, setLines] = useState<Line[]>(() => [blank()]);
  const error = useFieldError("items");
  const departments = [...new Map(tests.map((t) => [t.departmentId, t.department])).entries()];
  const byId = new Map(tests.map((t) => [t.id, t]));

  const update = (key: number, patch: Partial<Line>) =>
    setLines((all) => all.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const priced = lines.map((l) => {
    const amount = byId.get(Number(l.testId))?.amount ?? 0;
    const discount = parseAmount(l.discount) ?? 0;
    return { ...l, amount, discount, invalid: parseAmount(l.discount) === null || discount > amount };
  });
  const gross = priced.reduce((t, l) => t + l.amount, 0);
  const discount = priced.reduce((t, l) => t + Math.min(l.discount, l.amount), 0);
  const chosen = new Set(lines.map((l) => l.testId).filter(Boolean));

  return (
    <div>
      <input
        type="hidden"
        name="items"
        value={JSON.stringify(lines.filter((l) => l.testId).map((l) => ({ testId: Number(l.testId), discount: l.discount })))}
      />
      <table className="table min-w-[760px]">
        <thead>
          <tr>
            <th className="w-10">#</th>
            <th className="w-56">Department</th>
            <th>Test</th>
            <th className="w-32 text-right">Amount</th>
            <th className="w-32">Discount (₹)</th>
            <th className="w-32 text-right">Net</th>
            <th className="w-12 sr-only">Remove</th>
          </tr>
        </thead>
        <tbody>
          {priced.map((l, index) => (
            <tr key={l.key}>
              <td className="text-muted">{index + 1}</td>
              <td>
                <select
                  className="input"
                  aria-label={`Line ${index + 1} department`}
                  value={l.departmentId}
                  onChange={(e) => update(l.key, { departmentId: e.target.value, testId: "" })}
                >
                  <option value="">Select…</option>
                  {departments.map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </td>
              <td>
                <select
                  className="input"
                  aria-label={`Line ${index + 1} test`}
                  value={l.testId}
                  disabled={!l.departmentId}
                  onChange={(e) => update(l.key, { testId: e.target.value })}
                >
                  <option value="">Select…</option>
                  {tests
                    .filter((t) => String(t.departmentId) === l.departmentId)
                    .map((t) => (
                      <option key={t.id} value={t.id} disabled={chosen.has(String(t.id)) && String(t.id) !== l.testId}>
                        {t.name}
                      </option>
                    ))}
                </select>
              </td>
              <td className="text-right tabular-nums">{formatMoney(l.amount)}</td>
              <td>
                <input
                  className="input"
                  inputMode="decimal"
                  aria-label={`Line ${index + 1} discount`}
                  aria-invalid={l.invalid || undefined}
                  value={l.discount}
                  onChange={(e) => update(l.key, { discount: e.target.value })}
                />
              </td>
              <td className="text-right tabular-nums">{formatMoney(Math.max(l.amount - l.discount, 0))}</td>
              <td>
                <button
                  type="button"
                  className="btn btn-sm"
                  aria-label={`Remove line ${index + 1}`}
                  disabled={lines.length === 1}
                  onClick={() => setLines((all) => all.filter((x) => x.key !== l.key))}
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3}>
              <button type="button" className="btn btn-sm" onClick={() => setLines((all) => [...all, blank()])}>
                <Plus className="size-4" aria-hidden />
                Add test
              </button>
            </td>
            <td className="text-right font-medium tabular-nums">{formatMoney(gross)}</td>
            <td className="tabular-nums">−{formatMoney(discount)}</td>
            <td className="text-right text-base font-semibold tabular-nums">{formatMoney(gross - discount)}</td>
            <td />
          </tr>
        </tfoot>
      </table>
      {error && <p className="mt-2 text-xs text-danger">{error}</p>}
    </div>
  );
}
