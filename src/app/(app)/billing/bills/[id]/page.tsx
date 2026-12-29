import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { can } from "@/lib/permissions";
import { formatDateTime } from "@/lib/dates";
import { formatMoney, toPaise } from "@/lib/money";
import { PAYMENT_MODE_LABELS } from "@/lib/labels";
import { ageGender } from "@/lib/patients";
import { amountInWords } from "@/lib/words";
import { Card, Details, Notice } from "@/components/ui";
import { ActionForm, Field, FlashToast, SubmitButton } from "@/components/form";
import { PrintDoc, TotalsTable } from "@/components/print";
import { returnOpBill } from "../../actions";

export const metadata: Metadata = { title: "OP bill" };

export default async function OpBillPage({ params, searchParams }: PageProps<"/billing/bills/[id]">) {
  const user = await requirePage("opBilling");
  const { id } = await params;
  const { saved } = await searchParams;
  const billId = Number(id);
  if (!Number.isInteger(billId)) notFound();
  const bill = await prisma.opBill.findUnique({
    where: { id: billId },
    include: {
      patient: true,
      opVisit: { include: { doctor: true } },
      items: { include: { department: true }, orderBy: { id: "asc" } },
      createdBy: { select: { name: true } },
    },
  });
  if (!bill) notFound();
  const net = toPaise(bill.net);
  const returned = bill.status === "RETURNED";

  return (
    <div className="space-y-6">
      <PrintDoc title={returned ? "OP bill — returned" : "OP bill"} number={bill.billNo} backHref="/billing/bills" backLabel="All OP bills">
        <FlashToast message={saved ? `Bill ${bill.billNo} saved.` : undefined} />
        {returned && (
          <div className="mb-4">
            <Notice tone="danger">
              Returned on {formatDateTime(bill.returnedAt)}. Reason: {bill.returnReason}
            </Notice>
          </div>
        )}
        <Details
          items={[
            ["Patient", bill.patient.name],
            ["UHID", bill.patient.uhid],
            ["Age / gender", ageGender(bill.patient.age, bill.patient.gender)],
            ["Mobile", bill.patient.mobile],
            ["OP no.", bill.opVisit?.opNo ?? "—"],
            ["Doctor", bill.opVisit?.doctor.name ?? "—"],
            ["Bill date", formatDateTime(bill.paidAt)],
            ["Payment mode", PAYMENT_MODE_LABELS[bill.mode]],
          ]}
        />
        <div className="mt-8 overflow-x-auto print:overflow-visible">
        <table className="table min-w-[560px] print:min-w-0">
          <thead>
            <tr>
              <th>#</th>
              <th>Department</th>
              <th>Test</th>
              <th className="text-right">Amount</th>
              <th className="text-right">Discount</th>
              <th className="text-right">Net</th>
            </tr>
          </thead>
          <tbody>
            {bill.items.map((item, index) => (
              <tr key={item.id}>
                <td>{index + 1}</td>
                <td>{item.department.name}</td>
                <td>{item.testName}</td>
                <td className="text-right tabular-nums">{formatMoney(toPaise(item.amount))}</td>
                <td className="text-right tabular-nums">{formatMoney(toPaise(item.discount))}</td>
                <td className="text-right tabular-nums">{formatMoney(toPaise(item.net))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        <TotalsTable
          rows={[
            ["Gross", formatMoney(toPaise(bill.gross))],
            ["Discount", `−${formatMoney(toPaise(bill.discount))}`],
            ["Net paid", formatMoney(net), true],
          ]}
        />
        <p className="mt-4 text-sm">{amountInWords(net)}</p>
        <p className="mt-2 text-xs text-muted">Billed by {bill.createdBy.name}</p>
      </PrintDoc>

      {!returned && can(user.role, "opBillReturn") && (
        <div className="no-print mx-auto max-w-4xl">
          <Card title="Return this bill" description="Use when tests are cancelled and the full amount is refunded. This can't be undone.">
            <ActionForm action={returnOpBill} className="flex flex-wrap items-end gap-3">
              <input type="hidden" name="id" value={bill.id} />
              <div className="min-w-0 basis-full sm:flex-1">
                <Field name="reason" label="Reason for return" required />
              </div>
              <SubmitButton variant="danger" confirm={`Return bill ${bill.billNo} and refund ${formatMoney(net)}?`}>
                Return bill
              </SubmitButton>
            </ActionForm>
          </Card>
        </div>
      )}
    </div>
  );
}
