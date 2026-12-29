import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { formatDateTime, toDateTimeInput } from "@/lib/dates";
import { formatMoney, sumPaise, toPaise } from "@/lib/money";
import { PAYMENT_MODE_LABELS, PATIENT_TYPE_LABELS, options } from "@/lib/labels";
import { ageGender } from "@/lib/patients";
import { Card, Details, EmptyState, Notice, PageHeader } from "@/components/ui";
import { ActionForm, Field, SelectField, SubmitButton } from "@/components/form";
import { receiveAdvance } from "../../actions";

export const metadata: Metadata = { title: "Receive advance" };

export default async function NewAdvancePage({ params }: PageProps<"/advances/new/[admissionId]">) {
  await requirePage("advances");
  const { admissionId } = await params;
  const id = Number(admissionId);
  if (!Number.isInteger(id)) notFound();
  const admission = await prisma.ipAdmission.findUnique({
    where: { id },
    include: { patient: true, doctor: true, room: true, advances: { orderBy: { paidAt: "asc" } } },
  });
  if (!admission) notFound();
  const total = sumPaise(admission.advances.map((a) => toPaise(a.amount)));

  return (
    <>
      <PageHeader
        title={`Advance for ${admission.patient.name}`}
        description={`IP ${admission.ipNo} · UHID ${admission.patient.uhid}`}
        actions={
          <Link href="/advances" className="btn">
            Back to admitted patients
          </Link>
        }
      />
      <div className="space-y-6">
        <Card>
          <Details
            items={[
              ["Patient", `${admission.patient.name} (${ageGender(admission.patient.age, admission.patient.gender)})`],
              ["Mobile", admission.patient.mobile],
              ["Doctor", admission.doctor.name],
              ["Bed", admission.room.number],
              ["Admitted", formatDateTime(admission.admittedAt)],
              ["Patient type", PATIENT_TYPE_LABELS[admission.patientType]],
              ["Referred by", admission.referredBy],
              ["Advance received so far", formatMoney(total)],
            ]}
          />
        </Card>
        <div className="grid items-start gap-6 lg:grid-cols-[400px_minmax(0,1fr)]">
          <Card title="Record advance">
            {admission.status !== "ADMITTED" ? (
              <Notice tone="warning">This patient has been discharged, so no more advances can be recorded.</Notice>
            ) : (
              <ActionForm action={receiveAdvance} className="space-y-4">
                <input type="hidden" name="admissionId" value={admission.id} />
                <Field name="amount" label="Amount (₹)" inputMode="decimal" required autoFocus />
                <SelectField name="mode" label="Payment mode" options={options(PAYMENT_MODE_LABELS)} defaultValue="CASH" required />
                <Field name="paidAt" label="Payment date and time" type="datetime-local" defaultValue={toDateTimeInput(new Date())} required />
                <Field name="remarks" label="Remarks (optional)" />
                <SubmitButton>Save and print receipt</SubmitButton>
              </ActionForm>
            )}
          </Card>
          <Card title={`Previous advances (${admission.advances.length})`} flush>
            {admission.advances.length === 0 ? (
              <EmptyState title="No advances yet" />
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Receipt no.</th>
                    <th>Paid on</th>
                    <th>Mode</th>
                    <th className="text-right">Amount</th>
                    <th className="sr-only">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {admission.advances.map((a) => (
                    <tr key={a.id}>
                      <td className="font-mono text-xs">{a.receiptNo}</td>
                      <td className="text-xs">{formatDateTime(a.paidAt)}</td>
                      <td>{PAYMENT_MODE_LABELS[a.mode]}</td>
                      <td className="text-right tabular-nums">{formatMoney(toPaise(a.amount))}</td>
                      <td className="text-right">
                        <Link className="btn btn-sm" href={`/advances/receipts/${a.id}`}>
                          Slip
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
