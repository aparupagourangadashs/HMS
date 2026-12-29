import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { formatDateTime } from "@/lib/dates";
import { formatMoney, toPaise } from "@/lib/money";
import { PAYMENT_MODE_LABELS } from "@/lib/labels";
import { ageGender } from "@/lib/patients";
import { amountInWords } from "@/lib/words";
import { Details } from "@/components/ui";
import { FlashToast } from "@/components/form";
import { PrintDoc, TotalsTable } from "@/components/print";

export const metadata: Metadata = { title: "Consultation receipt" };

export default async function ConsultationReceiptPage({ params, searchParams }: PageProps<"/billing/consultations/receipts/[id]">) {
  await requirePage("opBilling");
  const { id } = await params;
  const { saved } = await searchParams;
  const receiptId = Number(id);
  if (!Number.isInteger(receiptId)) notFound();
  const receipt = await prisma.consultation.findUnique({
    where: { id: receiptId },
    include: { doctor: { include: { department: true } }, opVisit: { include: { patient: true } }, createdBy: { select: { name: true } } },
  });
  if (!receipt) notFound();
  const { patient } = receipt.opVisit;
  const net = toPaise(receipt.net);

  return (
    <PrintDoc title="Consultation receipt" number={receipt.receiptNo} backHref={`/billing/consultations/${receipt.opVisitId}`} backLabel="Back to visit">
      <FlashToast message={saved ? `Receipt ${receipt.receiptNo} saved.` : undefined} />
      <Details
        items={[
          ["Patient", patient.name],
          ["UHID", patient.uhid],
          ["OP no.", receipt.opVisit.opNo],
          ["Age / gender", ageGender(patient.age, patient.gender)],
          ["Doctor", receipt.doctor.name],
          ["Department", receipt.doctor.department.name],
          ["Paid on", formatDateTime(receipt.paidAt)],
          ["Payment mode", PAYMENT_MODE_LABELS[receipt.mode]],
        ]}
      />
      <table className="table mt-8">
        <thead>
          <tr>
            <th>Particulars</th>
            <th className="text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>{receipt.head}</td>
            <td className="text-right tabular-nums">{formatMoney(toPaise(receipt.amount))}</td>
          </tr>
        </tbody>
      </table>
      <TotalsTable
        rows={[
          ["Amount", formatMoney(toPaise(receipt.amount))],
          ["Discount", `−${formatMoney(toPaise(receipt.discount))}`],
          ["Net paid", formatMoney(net), true],
        ]}
      />
      <p className="mt-4 text-sm">{amountInWords(net)}</p>
      <p className="mt-2 text-xs text-muted">Received by {receipt.createdBy.name}</p>
    </PrintDoc>
  );
}
