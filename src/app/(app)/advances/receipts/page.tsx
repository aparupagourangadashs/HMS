import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { dayRange, formatDateTime } from "@/lib/dates";
import { formatMoney, sumPaise, toPaise } from "@/lib/money";
import { PAYMENT_MODE_LABELS } from "@/lib/labels";
import { patientSearchWhere } from "@/lib/patients";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { DateRangeFilter } from "@/components/filters";

export const metadata: Metadata = { title: "Advance receipts" };

export default async function AdvanceReceiptsPage({ searchParams }: PageProps<"/advances/receipts">) {
  await requirePage("advances");
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const range = dayRange(params.from as string | undefined, params.to as string | undefined);
  const receipts = await prisma.advance.findMany({
    where: query
      ? {
          OR: [
            { receiptNo: { startsWith: query.toUpperCase() } },
            { admission: { ipNo: { startsWith: query.toUpperCase() } } },
            { admission: { patient: patientSearchWhere(query) } },
          ],
        }
      : { paidAt: { gte: range.gte, lt: range.lt } },
    orderBy: { paidAt: "desc" },
    take: 500,
    include: { admission: { include: { patient: true } }, createdBy: { select: { name: true } } },
  });
  const total = sumPaise(receipts.map((r) => toPaise(r.amount)));

  return (
    <>
      <PageHeader title="Advance receipts" description="Find and reprint IP advance slips. A search term ignores the date range." />
      <Card
        title={`${receipts.length} receipt(s) · ${formatMoney(total)}`}
        actions={<DateRangeFilter from={range.from} to={range.to} query={query} queryPlaceholder="Receipt, IP no., UHID, name or mobile" />}
        flush
      >
        {receipts.length === 0 ? (
          <EmptyState title="No receipts found" />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Receipt no.</th>
                <th>IP no.</th>
                <th>Patient</th>
                <th>Paid on</th>
                <th>Mode</th>
                <th>Received by</th>
                <th className="text-right">Amount</th>
                <th className="sr-only">Action</th>
              </tr>
            </thead>
            <tbody>
              {receipts.map((r) => (
                <tr key={r.id}>
                  <td className="font-mono text-xs">{r.receiptNo}</td>
                  <td className="font-mono text-xs">{r.admission.ipNo}</td>
                  <td>
                    <p className="font-medium">{r.admission.patient.name}</p>
                    <p className="text-xs text-muted">{r.admission.patient.uhid}</p>
                  </td>
                  <td className="text-xs">{formatDateTime(r.paidAt)}</td>
                  <td>{PAYMENT_MODE_LABELS[r.mode]}</td>
                  <td className="text-xs">{r.createdBy.name}</td>
                  <td className="text-right tabular-nums">{formatMoney(toPaise(r.amount))}</td>
                  <td className="text-right">
                    <Link className="btn btn-sm" href={`/advances/receipts/${r.id}`}>
                      View slip
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}
