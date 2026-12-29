import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { dayRange, formatDateTime } from "@/lib/dates";
import { formatMoney, sumPaise, toPaise } from "@/lib/money";
import { patientSearchWhere } from "@/lib/patients";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { DateRangeFilter } from "@/components/filters";

export const metadata: Metadata = { title: "Final bills" };

export default async function FinalBillsPage({ searchParams }: PageProps<"/discharge/bills">) {
  await requirePage("discharge");
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const range = dayRange(params.from as string | undefined, params.to as string | undefined);
  const bills = await prisma.finalBill.findMany({
    where: query
      ? {
          OR: [
            { billNo: { startsWith: query.toUpperCase() } },
            { admission: { ipNo: { startsWith: query.toUpperCase() } } },
            { admission: { patient: patientSearchWhere(query) } },
          ],
        }
      : { dischargeAt: { gte: range.gte, lt: range.lt } },
    orderBy: { dischargeAt: "desc" },
    take: 500,
    include: { admission: { include: { patient: true } } },
  });
  const sum = (pick: (b: (typeof bills)[number]) => { toString(): string }) => formatMoney(sumPaise(bills.map((b) => toPaise(pick(b)))));

  return (
    <>
      <PageHeader title="Final bills" description="Discharge bills by discharge date. A search term ignores the date range." />
      <Card
        title={`${bills.length} bill(s)`}
        actions={<DateRangeFilter from={range.from} to={range.to} query={query} queryPlaceholder="Bill no., IP no., UHID, name or mobile" />}
        flush
      >
        {bills.length === 0 ? (
          <EmptyState title="No final bills found" />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Bill no.</th>
                <th>IP no.</th>
                <th>Patient</th>
                <th>Discharged</th>
                <th className="text-right">Total</th>
                <th className="text-right">Discount</th>
                <th className="text-right">Advance</th>
                <th className="text-right">Payable</th>
                <th className="text-right">Refund</th>
                <th className="sr-only">Action</th>
              </tr>
            </thead>
            <tbody>
              {bills.map((b) => (
                <tr key={b.id}>
                  <td className="font-mono text-xs">{b.billNo}</td>
                  <td className="font-mono text-xs">{b.admission.ipNo}</td>
                  <td>
                    <p className="font-medium">{b.admission.patient.name}</p>
                    <p className="text-xs text-muted">{b.admission.patient.uhid}</p>
                  </td>
                  <td className="text-xs">{formatDateTime(b.dischargeAt)}</td>
                  <td className="text-right tabular-nums">{formatMoney(toPaise(b.gross))}</td>
                  <td className="text-right tabular-nums">{formatMoney(toPaise(b.discount))}</td>
                  <td className="text-right tabular-nums">{formatMoney(toPaise(b.advance))}</td>
                  <td className="text-right font-medium tabular-nums">{formatMoney(toPaise(b.payable))}</td>
                  <td className="text-right tabular-nums">{formatMoney(toPaise(b.refund))}</td>
                  <td className="text-right">
                    <Link className="btn btn-sm" href={`/discharge/bills/${b.id}`}>
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <td colSpan={4}>Totals</td>
                <td className="text-right tabular-nums">{sum((b) => b.gross)}</td>
                <td className="text-right tabular-nums">{sum((b) => b.discount)}</td>
                <td className="text-right tabular-nums">{sum((b) => b.advance)}</td>
                <td className="text-right tabular-nums">{sum((b) => b.payable)}</td>
                <td className="text-right tabular-nums">{sum((b) => b.refund)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        )}
      </Card>
    </>
  );
}
