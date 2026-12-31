import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { can } from "@/lib/permissions";
import { dayRange, formatDateTime, toDateTimeInput } from "@/lib/dates";
import { GENDER_LABELS, options } from "@/lib/labels";
import { ageGender, doctorOptions } from "@/lib/patients";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { ActionForm, Field, SelectField, SubmitButton } from "@/components/form";
import { registerOutpatient } from "../actions";
import { ReturningPatientPicker, loadSelectedPatient } from "../shared";

export const metadata: Metadata = { title: "Outpatient registration" };

export default async function OutpatientsPage({ searchParams }: PageProps<"/patients/outpatients">) {
  const user = await requirePage("patients");
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const date = typeof params.date === "string" ? params.date : undefined;
  const range = dayRange(date, date);
  const [selected, doctors, visits] = await Promise.all([
    loadSelectedPatient(params.patient),
    doctorOptions(),
    prisma.opVisit.findMany({
      where: { visitAt: { gte: range.gte, lt: range.lt } },
      orderBy: { visitAt: "desc" },
      include: { patient: true, doctor: true, department: true, _count: { select: { consultations: true, opBills: true } } },
    }),
  ]);
  const canBill = can(user.role, "opBilling");

  return (
    <>
      <PageHeader
        title="Outpatient registration"
        description="Register a walk-in visit. Returning patients keep their UHID; each visit gets a new OP number."
      />
      <div className="grid items-start gap-6 xl:grid-cols-[440px_minmax(0,1fr)]">
        <Card title="New OP visit">
          <div className="mb-4">
            <ReturningPatientPicker basePath="/patients/outpatients" query={query} selected={selected} />
          </div>
          <ActionForm key={selected?.id ?? "new"} action={registerOutpatient} className="space-y-4" resetOnSuccess={!selected}>
            {selected && <input type="hidden" name="patientId" value={selected.id} />}
            {!selected && <Field name="name" label="Patient name" required autoComplete="off" />}
            <div className="grid gap-3 min-[400px]:grid-cols-2">
              <Field name="age" label="Age (years)" type="number" min={0} max={120} defaultValue={selected?.age} required />
              {!selected && <SelectField name="gender" label="Gender" options={options(GENDER_LABELS)} required />}
              <Field name="mobile" label="Mobile" inputMode="numeric" maxLength={10} defaultValue={selected?.mobile} required />
            </div>
            <Field name="email" label="Email (optional)" type="email" maxLength={254} defaultValue={selected?.email ?? ""} />
            <Field name="address" label="Address (optional)" defaultValue={selected?.address ?? ""} />
            <SelectField name="doctorId" label="Consulting doctor" options={doctors} required />
            <Field name="visitAt" label="Visit date and time" type="datetime-local" defaultValue={toDateTimeInput(new Date())} required />
            {!selected && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="forceNew" className="size-4" />
                Register as a new patient even if the name and mobile match an existing record
              </label>
            )}
            <SubmitButton>Register visit</SubmitButton>
          </ActionForm>
        </Card>

        <Card
          title={`OP visits on ${range.from} (${visits.length})`}
          actions={
            <form className="flex items-center gap-2">
              <input type="date" name="date" defaultValue={range.from} className="input w-40" aria-label="Visit date" />
              <button className="btn" type="submit">
                Show
              </button>
            </form>
          }
          flush
        >
          {visits.length === 0 ? (
            <EmptyState title="No OP visits on this day" />
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>OP no.</th>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Time</th>
                  <th className="text-right">Billing</th>
                </tr>
              </thead>
              <tbody>
                {visits.map((v) => (
                  <tr key={v.id}>
                    <td className="font-mono text-xs">{v.opNo}</td>
                    <td>
                      <p className="font-medium">{v.patient.name}</p>
                      <p className="text-xs text-muted">
                        {v.patient.uhid} · {ageGender(v.patient.age, v.patient.gender)} · {v.patient.mobile}
                      </p>
                    </td>
                    <td>
                      {v.doctor.name}
                      <p className="text-xs text-muted">{v.department.name}</p>
                    </td>
                    <td className="text-xs">{formatDateTime(v.visitAt)}</td>
                    <td className="text-right">
                      {canBill && (
                        <div className="flex justify-end gap-2">
                          <Link className="btn btn-sm" href={`/billing/consultations/${v.id}`}>
                            Consultation{v._count.consultations ? ` (${v._count.consultations})` : ""}
                          </Link>
                          <Link className="btn btn-sm" href={`/billing/department/${v.patientId}?visit=${v.id}`}>
                            Tests{v._count.opBills ? ` (${v._count.opBills})` : ""}
                          </Link>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </>
  );
}
