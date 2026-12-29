import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { formatDateTime, toDateTimeInput } from "@/lib/dates";
import { sumPaise, toPaise } from "@/lib/money";
import { doctorOptions } from "@/lib/patients";
import { Notice, PageHeader } from "@/components/ui";
import { DischargeForm } from "../../../DischargeForm";
import { updateFinalBill } from "../../../actions";

export const metadata: Metadata = { title: "Correct final bill" };

export default async function EditFinalBillPage({ params }: PageProps<"/discharge/bills/[id]/edit">) {
  await requirePage("finalBillModify");
  const { id } = await params;
  const billId = Number(id);
  if (!Number.isInteger(billId)) notFound();
  const [bill, activeDoctors] = await Promise.all([
    prisma.finalBill.findUnique({
      where: { id: billId },
      include: {
        charges: true,
        doctorCharges: { include: { doctor: true } },
        admission: { include: { patient: true, room: true, advances: { select: { amount: true } } } },
      },
    }),
    doctorOptions(),
  ]);
  if (!bill) notFound();
  // Keep doctors already on the bill selectable even if they were deactivated since.
  const doctors = [...activeDoctors];
  for (const d of bill.doctorCharges) {
    if (!doctors.some((o) => o.value === d.doctorId)) doctors.push({ value: d.doctorId, label: `${d.doctor.name} (inactive)` });
  }

  return (
    <>
      <PageHeader
        title={`Correct final bill ${bill.billNo}`}
        description={`${bill.admission.patient.name} · IP ${bill.admission.ipNo} · admitted ${formatDateTime(bill.admission.admittedAt)}`}
        actions={
          <Link className="btn" href={`/discharge/bills/${bill.id}`}>
            Cancel
          </Link>
        }
      />
      <div className="mb-6">
        <Notice tone="warning">
          Changes are recorded in the audit log with your name and reason. Totals and the advance adjustment are recalculated.
        </Notice>
      </div>
      <DischargeForm
        action={updateFinalBill}
        hidden={{ billId: bill.id }}
        admittedAt={bill.admission.admittedAt.toISOString()}
        roomRate={toPaise(bill.admission.room.dailyCharge)}
        advance={sumPaise(bill.admission.advances.map((a) => toPaise(a.amount)))}
        doctors={doctors}
        initial={{
          dischargeAt: toDateTimeInput(bill.dischargeAt),
          paidAt: toDateTimeInput(bill.paidAt),
          mode: bill.mode,
          discount: bill.discount.toFixed(2),
          charges: Object.fromEntries(bill.charges.map((c) => [c.head, c.amount.toFixed(2)])),
          doctors: bill.doctorCharges.map((d) => ({ doctorId: String(d.doctorId), amount: d.amount.toFixed(2) })),
        }}
        autoBed={false}
        submitLabel="Save corrected bill"
        confirm="Save these corrections to the final bill?"
        withReason
      />
    </>
  );
}
