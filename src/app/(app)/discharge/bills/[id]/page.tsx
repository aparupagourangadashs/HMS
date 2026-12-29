import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { can } from "@/lib/permissions";
import { formatDateTime } from "@/lib/dates";
import { formatMoney, toPaise } from "@/lib/money";
import { CHARGE_HEADS } from "@/lib/billing";
import { PAYMENT_MODE_LABELS, PATIENT_TYPE_LABELS, guardianLabel } from "@/lib/labels";
import { ageGender } from "@/lib/patients";
import { amountInWords } from "@/lib/words";
import { Details } from "@/components/ui";
import { FlashToast } from "@/components/form";
import { PrintDoc, TotalsTable } from "@/components/print";

export const metadata: Metadata = { title: "Final bill" };

const HEAD_LABEL = new Map<string, string>(CHARGE_HEADS.map((h) => [h.key, h.label]));
const HEAD_ORDER = new Map<string, number>(CHARGE_HEADS.map((h, i) => [h.key, i]));

export default async function FinalBillPrintPage({ params, searchParams }: PageProps<"/discharge/bills/[id]">) {
  const user = await requirePage("discharge");
  const { id } = await params;
  const { saved, updated } = await searchParams;
  const billId = Number(id);
  if (!Number.isInteger(billId)) notFound();
  const bill = await prisma.finalBill.findUnique({
    where: { id: billId },
    include: {
      admission: { include: { patient: true, doctor: true, room: { include: { category: { include: { roomType: true } } } }, advances: { orderBy: { paidAt: "asc" } } } },
      charges: true,
      doctorCharges: { include: { doctor: true } },
      createdBy: { select: { name: true } },
    },
  });
  if (!bill) notFound();
  const { admission } = bill;
  const { patient } = admission;
  const charges = [...bill.charges].sort((a, b) => (HEAD_ORDER.get(a.head) ?? 99) - (HEAD_ORDER.get(b.head) ?? 99));
  const payable = toPaise(bill.payable);
  const refund = toPaise(bill.refund);

  return (
    <PrintDoc
      title="Final bill"
      number={bill.billNo}
      backHref="/discharge/bills"
      backLabel="All final bills"
      toolbar={
        can(user.role, "finalBillModify") ? (
          <Link className="btn" href={`/discharge/bills/${bill.id}/edit`}>
            Correct bill
          </Link>
        ) : null
      }
    >
      <FlashToast message={saved ? `Final bill ${bill.billNo} saved. Patient discharged.` : updated ? "Bill updated." : undefined} />
      <Details
        items={[
          ["Patient", patient.name],
          ["UHID", patient.uhid],
          ["IP no.", admission.ipNo],
          ["Age / gender", ageGender(patient.age, patient.gender)],
          ["Guardian", guardianLabel(patient) ?? "—"],
          ["Mobile", patient.mobile],
          ["Doctor", admission.doctor.name],
          ["Referred by", admission.referredBy],
          ["Bed", `${admission.room.number} (${admission.room.category.roomType.name} / ${admission.room.category.name})`],
          ["Patient type", PATIENT_TYPE_LABELS[admission.patientType]],
          ["Admitted", formatDateTime(admission.admittedAt)],
          ["Discharged", formatDateTime(bill.dischargeAt)],
        ]}
      />
      <table className="table mt-8">
        <thead>
          <tr>
            <th>#</th>
            <th>Particulars</th>
            <th className="text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {charges.map((c, i) => (
            <tr key={c.id}>
              <td>{i + 1}</td>
              <td>
                {HEAD_LABEL.get(c.head) ?? c.head}
                {c.head === "BED" && <span className="text-muted"> ({bill.daysStay} day(s))</span>}
              </td>
              <td className="text-right tabular-nums">{formatMoney(toPaise(c.amount))}</td>
            </tr>
          ))}
          {bill.doctorCharges.map((d, i) => (
            <tr key={`d${d.id}`}>
              <td>{charges.length + i + 1}</td>
              <td>Doctor fee — {d.doctor.name}</td>
              <td className="text-right tabular-nums">{formatMoney(toPaise(d.amount))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <TotalsTable
        rows={[
          ["Gross total", formatMoney(toPaise(bill.gross))],
          ["Discount", `−${formatMoney(toPaise(bill.discount))}`],
          ["Advance adjusted", `−${formatMoney(toPaise(bill.advance))}`],
          refund > 0 ? ["Refund to patient", formatMoney(refund), true] : ["Amount payable", formatMoney(payable), true],
        ]}
      />
      <p className="mt-4 text-sm">
        {refund > 0 ? "Refund: " : "Payable: "}
        {amountInWords(refund > 0 ? refund : payable)}
      </p>
      {admission.advances.length > 0 && (
        <p className="mt-2 text-xs text-muted">
          Advances: {admission.advances.map((a) => `${a.receiptNo} (${formatMoney(toPaise(a.amount))})`).join(", ")}
        </p>
      )}
      <p className="mt-2 text-xs text-muted">
        Settled by {PAYMENT_MODE_LABELS[bill.mode]} on {formatDateTime(bill.paidAt)} · Prepared by {bill.createdBy.name}
      </p>
    </PrintDoc>
  );
}
