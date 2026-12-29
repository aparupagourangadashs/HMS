import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { formatDateTime } from "@/lib/dates";
import { formatMoney, toPaise } from "@/lib/money";
import { PAYMENT_MODE_LABELS, guardianLabel } from "@/lib/labels";
import { ageGender } from "@/lib/patients";
import { amountInWords } from "@/lib/words";
import { Details } from "@/components/ui";
import { FlashToast } from "@/components/form";
import { PrintDoc } from "@/components/print";

export const metadata: Metadata = { title: "Advance slip" };

export default async function AdvanceSlipPage({ params, searchParams }: PageProps<"/advances/receipts/[id]">) {
  await requirePage("advances");
  const { id } = await params;
  const { saved } = await searchParams;
  const advanceId = Number(id);
  if (!Number.isInteger(advanceId)) notFound();
  const advance = await prisma.advance.findUnique({
    where: { id: advanceId },
    include: { admission: { include: { patient: true, doctor: true, room: true } }, createdBy: { select: { name: true } } },
  });
  if (!advance) notFound();
  const { admission } = advance;
  const amount = toPaise(advance.amount);

  return (
    <PrintDoc title="Advance receipt" number={advance.receiptNo} backHref={`/advances/new/${admission.id}`} backLabel="Back to patient">
      <FlashToast message={saved ? `Advance ${advance.receiptNo} saved.` : undefined} />
      <Details
        items={[
          ["Patient", admission.patient.name],
          ["UHID", admission.patient.uhid],
          ["IP no.", admission.ipNo],
          ["Age / gender", ageGender(admission.patient.age, admission.patient.gender)],
          ["Guardian", guardianLabel(admission.patient) ?? "—"],
          ["Doctor", admission.doctor.name],
          ["Bed", admission.room.number],
          ["Admitted", formatDateTime(admission.admittedAt)],
        ]}
      />
      <div className="mt-8 rounded-md border border-border p-5">
        <p className="text-sm">
          Received with thanks the sum of <strong>{formatMoney(amount)}</strong> ({amountInWords(amount)}) by{" "}
          <strong>{PAYMENT_MODE_LABELS[advance.mode]}</strong> on <strong>{formatDateTime(advance.paidAt)}</strong> as an advance
          towards inpatient charges.
        </p>
        {advance.remarks && <p className="mt-2 text-sm text-muted">Remarks: {advance.remarks}</p>}
      </div>
      <p className="mt-4 text-xs text-muted">Received by {advance.createdBy.name}</p>
    </PrintDoc>
  );
}
