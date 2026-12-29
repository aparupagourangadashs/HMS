import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { formatDate, formatDateTime, toDateTimeInput } from "@/lib/dates";
import { formatMoney, toPaise } from "@/lib/money";
import { OP_BILL_STATUS_LABELS, PAYMENT_MODE_LABELS, options } from "@/lib/labels";
import { ageGender } from "@/lib/patients";
import { Badge, Card, Details, PageHeader } from "@/components/ui";
import { ActionForm, Field, SelectField, SubmitButton } from "@/components/form";
import { createOpBill } from "../../actions";
import { BillLines } from "../BillLines";

export const metadata: Metadata = { title: "New department bill" };

export default async function NewDepartmentBillPage({ params, searchParams }: PageProps<"/billing/department/[patientId]">) {
  await requirePage("opBilling");
  const { patientId } = await params;
  const { visit } = await searchParams;
  const id = Number(patientId);
  if (!Number.isInteger(id)) notFound();
  const [patient, tests] = await Promise.all([
    prisma.patient.findUnique({
      where: { id },
      include: {
        opVisits: { orderBy: { visitAt: "desc" }, take: 10, include: { doctor: true } },
        opBills: { orderBy: { paidAt: "desc" }, take: 5 },
      },
    }),
    prisma.test.findMany({
      where: { active: true, department: { active: true } },
      include: { department: true },
      orderBy: [{ department: { name: "asc" } }, { name: "asc" }],
    }),
  ]);
  if (!patient) notFound();
  const testOptions = tests.map((t) => ({
    id: t.id,
    name: t.name,
    departmentId: t.departmentId,
    department: t.department.name,
    amount: toPaise(t.amount),
  }));
  const visitOptions = patient.opVisits.map((v) => ({
    value: v.id,
    label: `${v.opNo} · ${formatDate(v.visitAt)} · ${v.doctor.name}`,
  }));

  return (
    <>
      <PageHeader
        title="New department bill"
        description={`${patient.name} · UHID ${patient.uhid}`}
        actions={
          <Link href="/billing/department" className="btn">
            Change patient
          </Link>
        }
      />
      <div className="space-y-6">
        <Card>
          <Details
            items={[
              ["Patient", patient.name],
              ["UHID", patient.uhid],
              ["Age / gender", ageGender(patient.age, patient.gender)],
              ["Mobile", patient.mobile],
            ]}
          />
        </Card>
        <ActionForm action={createOpBill} className="space-y-6">
          <input type="hidden" name="patientId" value={patient.id} />
          <Card title="Tests" flush>
            {testOptions.length === 0 ? (
              <p className="p-5 text-sm text-muted">
                No active tests. Add tests in <Link className="link" href="/masters/tests">Masters → Tests</Link>.
              </p>
            ) : (
              <BillLines tests={testOptions} />
            )}
          </Card>
          <Card title="Payment">
            <div className="grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <SelectField
                name="opVisitId"
                label="Against OP visit (optional)"
                options={visitOptions}
                defaultValue={typeof visit === "string" ? visit : ""}
                placeholder="Not linked"
              />
              <SelectField name="mode" label="Payment mode" options={options(PAYMENT_MODE_LABELS)} defaultValue="CASH" required />
              <Field name="paidAt" label="Bill date and time" type="datetime-local" defaultValue={toDateTimeInput(new Date())} required />
              <SubmitButton>Save and print bill</SubmitButton>
            </div>
          </Card>
        </ActionForm>
        {patient.opBills.length > 0 && (
          <Card title="Recent bills for this patient" flush>
            <table className="table">
              <tbody>
                {patient.opBills.map((b) => (
                  <tr key={b.id}>
                    <td className="font-mono text-xs">{b.billNo}</td>
                    <td className="text-xs">{formatDateTime(b.paidAt)}</td>
                    <td>
                      <Badge tone={b.status === "PAID" ? "success" : "danger"}>{OP_BILL_STATUS_LABELS[b.status]}</Badge>
                    </td>
                    <td className="text-right tabular-nums">{formatMoney(toPaise(b.net))}</td>
                    <td className="text-right">
                      <Link className="btn btn-sm" href={`/billing/bills/${b.id}`}>
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </div>
    </>
  );
}
