import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { formatDateTime, toDateTimeInput } from "@/lib/dates";
import { formatMoney, toPaise } from "@/lib/money";
import { PAYMENT_MODE_LABELS, options } from "@/lib/labels";
import { ageGender, doctorOptions } from "@/lib/patients";
import { Card, Details, EmptyState, PageHeader } from "@/components/ui";
import { ActionForm, Field, SelectField, SubmitButton } from "@/components/form";
import { createConsultation } from "../../actions";

export const metadata: Metadata = { title: "Collect consultation fee" };

const HEADS = ["Consultation", "Follow-up consultation", "Emergency consultation", "Procedure fee", "Other"];

export default async function ConsultationFormPage({ params }: PageProps<"/billing/consultations/[visitId]">) {
  await requirePage("opBilling");
  const { visitId } = await params;
  const id = Number(visitId);
  if (!Number.isInteger(id)) notFound();
  const [visit, doctors] = await Promise.all([
    prisma.opVisit.findUnique({
      where: { id },
      include: { patient: true, doctor: true, department: true, consultations: { orderBy: { paidAt: "asc" }, include: { doctor: true } } },
    }),
    doctorOptions(),
  ]);
  if (!visit) notFound();

  return (
    <>
      <PageHeader
        title="Collect consultation fee"
        description={`OP ${visit.opNo} · ${visit.patient.name}`}
        actions={
          <Link href="/billing/consultations" className="btn">
            Back to OP visits
          </Link>
        }
      />
      <div className="space-y-6">
        <Card>
          <Details
            items={[
              ["Patient", visit.patient.name],
              ["UHID", visit.patient.uhid],
              ["Age / gender", ageGender(visit.patient.age, visit.patient.gender)],
              ["Mobile", visit.patient.mobile],
              ["OP no.", visit.opNo],
              ["Visit", formatDateTime(visit.visitAt)],
              ["Doctor", visit.doctor.name],
              ["Department", visit.department.name],
            ]}
          />
        </Card>
        <div className="grid items-start gap-6 lg:grid-cols-[420px_minmax(0,1fr)]">
          <Card title="New consultation receipt">
            <ActionForm action={createConsultation} className="space-y-4">
              <input type="hidden" name="opVisitId" value={visit.id} />
              <SelectField name="head" label="Consultation head" options={HEADS.map((h) => ({ value: h, label: h }))} defaultValue={HEADS[0]} required />
              <SelectField name="doctorId" label="Doctor" options={doctors} defaultValue={visit.doctorId} required />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field name="amount" label="Amount (₹)" inputMode="decimal" required />
                <Field name="discount" label="Discount (₹)" inputMode="decimal" defaultValue="0" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <SelectField name="mode" label="Payment mode" options={options(PAYMENT_MODE_LABELS)} defaultValue="CASH" required />
                <Field name="paidAt" label="Date and time" type="datetime-local" defaultValue={toDateTimeInput(new Date())} required />
              </div>
              <SubmitButton>Save and print receipt</SubmitButton>
            </ActionForm>
          </Card>
          <Card title={`Receipts for this visit (${visit.consultations.length})`} flush>
            {visit.consultations.length === 0 ? (
              <EmptyState title="No consultation fee collected yet" />
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Receipt no.</th>
                    <th>Head</th>
                    <th>Doctor</th>
                    <th>Paid on</th>
                    <th className="text-right">Net</th>
                    <th className="sr-only">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visit.consultations.map((c) => (
                    <tr key={c.id}>
                      <td className="font-mono text-xs">{c.receiptNo}</td>
                      <td>{c.head}</td>
                      <td>{c.doctor.name}</td>
                      <td className="text-xs">{formatDateTime(c.paidAt)}</td>
                      <td className="text-right tabular-nums">{formatMoney(toPaise(c.net))}</td>
                      <td className="text-right">
                        <Link className="btn btn-sm" href={`/billing/consultations/receipts/${c.id}`}>
                          Receipt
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
