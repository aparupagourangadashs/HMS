import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { dayRange, formatDateTime } from "@/lib/dates";
import { formatMoney, sumPaise, toPaise } from "@/lib/money";
import { OP_BILL_STATUS_LABELS, PAYMENT_MODE_LABELS } from "@/lib/labels";
import { patientSearchWhere } from "@/lib/patients";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { DateRangeFilter } from "@/components/filters";

export const metadata: Metadata = { title: "Find OP bills" };

export default async function OpBillsPage({ searchParams }: PageProps<"/billing/bills">) {
  await requirePage("opBilling");
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const range = dayRange(params.from as string | undefined, params.to as string | undefined);
  const bills = await prisma.opBill.findMany({
    where: query
      ? { OR: [{ billNo: { startsWith: query.toUpperCase() } }, { patient: patientSearchWhere(query) }] }
      : { paidAt: { gte: range.gte, lt: range.lt } },
    orderBy: { paidAt: "desc" },
    take: 500,
    include: { patient: true, _count: { select: { items: true } } },
  });
  const paidTotal = sumPaise(bills.filter((b) => b.status === "PAID").map((b) => toPaise(b.net)));

  return (
    <>
      <PageHeader
        title="Find OP bills"
        description="Search department bills to view, reprint or return them. A search term ignores the date range."
        actions={
          <Link className="btn btn-primary" href="/billing/department">
            New department bill
          </Link>
        }
      />
      <Card
        title={`${bills.length} bill(s) · ${formatMoney(paidTotal)} collected`}
        actions={<DateRangeFilter from={range.from} to={range.to} query={query} queryPlaceholder="Bill no., UHID, name or mobile" />}
        flush
      >
        {bills.length === 0 ? (
          <EmptyState title="No bills found" />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Bill no.</th>
                <th>Patient</th>
                <th>Date</th>
                <th>Tests</th>
                <th>Mode</th>
                <th>Status</th>
                <th className="text-right">Gross</th>
                <th className="text-right">Discount</th>
                <th className="text-right">Net</th>
                <th className="sr-only">Action</th>
              </tr>
            </thead>
            <tbody>
              {bills.map((b) => (
                <tr key={b.id}>
                  <td className="font-mono text-xs">{b.billNo}</td>
                  <td>
                    <p className="font-medium">{b.patient.name}</p>
                    <p className="text-xs text-muted">{b.patient.uhid}</p>
                  </td>
                  <td className="text-xs">{formatDateTime(b.paidAt)}</td>
                  <td>{b._count.items}</td>
                  <td>{PAYMENT_MODE_LABELS[b.mode]}</td>
                  <td>
                    <Badge tone={b.status === "PAID" ? "success" : "danger"}>{OP_BILL_STATUS_LABELS[b.status]}</Badge>
                  </td>
                  <td className="text-right tabular-nums">{formatMoney(toPaise(b.gross))}</td>
                  <td className="text-right tabular-nums">{formatMoney(toPaise(b.discount))}</td>
                  <td className="text-right font-medium tabular-nums">{formatMoney(toPaise(b.net))}</td>
                  <td className="text-right">
                    <Link className="btn btn-sm" href={`/billing/bills/${b.id}`}>
                      View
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
