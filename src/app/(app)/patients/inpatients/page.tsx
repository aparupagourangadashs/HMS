import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { can } from "@/lib/permissions";
import { formatDateTime, toDateTimeInput } from "@/lib/dates";
import { billableDays } from "@/lib/billing";
import { formatMoney, toPaise } from "@/lib/money";
import { GENDER_LABELS, PATIENT_TYPE_LABELS, RELATION_LABELS, guardianLabel, options } from "@/lib/labels";
import { ageGender, doctorOptions, patientSearchWhere } from "@/lib/patients";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { ActionForm, Field, RowAction, SelectField, SubmitButton } from "@/components/form";
import { admitInpatient, cancelAdmission } from "../actions";
import { ReturningPatientPicker, loadSelectedPatient } from "../shared";
import { RoomPicker } from "./RoomPicker";

export const metadata: Metadata = { title: "Inpatient admission" };

export default async function InpatientsPage({ searchParams }: PageProps<"/patients/inpatients">) {
  const user = await requirePage("patients");
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const listQuery = typeof params.find === "string" ? params.find.trim() : "";
  const [selected, doctors, freeRooms, admitted] = await Promise.all([
    loadSelectedPatient(params.patient),
    doctorOptions(),
    prisma.room.findMany({
      where: { active: true, occupiedByAdmissionId: null, category: { active: true, roomType: { active: true } } },
      include: { category: { include: { roomType: true } } },
      orderBy: { number: "asc" },
    }),
    prisma.ipAdmission.findMany({
      where: { status: "ADMITTED", ...(listQuery ? { OR: [{ ipNo: { startsWith: listQuery.toUpperCase() } }, { patient: patientSearchWhere(listQuery) }] } : {}) },
      orderBy: { admittedAt: "desc" },
      include: { patient: true, doctor: true, room: true, _count: { select: { advances: true } } },
    }),
  ]);
  const rooms = freeRooms.map((r) => ({
    id: r.id,
    number: r.number,
    type: r.category.roomType.name,
    category: r.category.name,
    charge: r.dailyCharge.toFixed(2),
  }));
  const canCancel = can(user.role, "admissionCancel");
  const canAdvance = can(user.role, "advances");
  const now = new Date();

  return (
    <>
      <PageHeader title="Inpatient admission" description="Admit a patient to a free bed. The bed is locked to this admission until discharge." />
      <div className="grid items-start gap-6 xl:grid-cols-[520px_minmax(0,1fr)]">
        <Card title="Admit patient">
          <div className="mb-4">
            <ReturningPatientPicker basePath="/patients/inpatients" query={query} selected={selected} />
          </div>
          <ActionForm key={selected?.id ?? "new"} action={admitInpatient} className="space-y-4" resetOnSuccess={!selected}>
            {selected && <input type="hidden" name="patientId" value={selected.id} />}
            {!selected && <Field name="name" label="Patient name" required autoComplete="off" />}
            <div className="grid gap-3 min-[400px]:grid-cols-2 sm:grid-cols-3">
              <Field name="age" label="Age (years)" type="number" min={0} max={120} defaultValue={selected?.age} required />
              {!selected && <SelectField name="gender" label="Gender" options={options(GENDER_LABELS)} required />}
              <Field name="mobile" label="Mobile" inputMode="numeric" maxLength={10} defaultValue={selected?.mobile} required />
            </div>
            <Field name="email" label="Email (optional)" type="email" maxLength={254} defaultValue={selected?.email ?? ""} />
            <div className="grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)]">
              <SelectField
                name="guardianRelation"
                label="Relation"
                options={options(RELATION_LABELS)}
                defaultValue={selected?.guardianRelation ?? ""}
                placeholder="None"
              />
              <Field name="guardianName" label="Guardian / attendant name" defaultValue={selected?.guardianName ?? ""} />
            </div>
            <Field name="address" label="Address (optional)" defaultValue={selected?.address ?? ""} />
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField name="doctorId" label="Admitting doctor" options={doctors} required />
              <Field name="referredBy" label="Referred by" defaultValue="SELF" />
            </div>
            <RoomPicker rooms={rooms} />
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField name="patientType" label="Patient type" options={options(PATIENT_TYPE_LABELS)} required />
              <Field name="admittedAt" label="Admission date and time" type="datetime-local" defaultValue={toDateTimeInput(now)} required />
            </div>
            {!selected && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="forceNew" className="size-4" />
                Register as a new patient even if the name and mobile match an existing record
              </label>
            )}
            <SubmitButton>Admit patient</SubmitButton>
          </ActionForm>
        </Card>

        <Card
          title={`Currently admitted (${admitted.length})`}
          actions={
            <form className="flex gap-2">
              <input type="search" name="find" defaultValue={listQuery} className="input w-48 max-w-full sm:w-64" placeholder="IP no., UHID, name or mobile" aria-label="Search admitted patients" />
              <button className="btn" type="submit">
                Search
              </button>
            </form>
          }
          flush
        >
          {admitted.length === 0 ? (
            <EmptyState title={listQuery ? "No admitted patient matches" : "No patients are admitted"} />
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>IP no.</th>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Bed</th>
                  <th>Admitted</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {admitted.map((a) => (
                  <tr key={a.id}>
                    <td className="font-mono text-xs">{a.ipNo}</td>
                    <td>
                      <p className="font-medium">{a.patient.name}</p>
                      <p className="text-xs text-muted">
                        {a.patient.uhid} · {ageGender(a.patient.age, a.patient.gender)} · {a.patient.mobile}
                      </p>
                      {a.patient.guardianName && (
                        <p className="text-xs text-muted">{guardianLabel(a.patient)}</p>
                      )}
                    </td>
                    <td>
                      {a.doctor.name}
                      <p className="text-xs text-muted">Ref: {a.referredBy}</p>
                    </td>
                    <td>
                      {a.room.number}
                      <p className="text-xs text-muted">{formatMoney(toPaise(a.room.dailyCharge))}/day</p>
                    </td>
                    <td className="text-xs">
                      {formatDateTime(a.admittedAt)}
                      <p className="mt-1">
                        <Badge>{billableDays(a.admittedAt, now)} day(s)</Badge> <Badge tone="neutral">{PATIENT_TYPE_LABELS[a.patientType]}</Badge>
                      </p>
                    </td>
                    <td>
                      <div className="flex justify-end gap-2">
                        {canAdvance && (
                          <Link className="btn btn-sm" href={`/advances/new/${a.id}`}>
                            Advance
                          </Link>
                        )}
                        {canCancel && a._count.advances === 0 && (
                          <RowAction
                            action={cancelAdmission}
                            fields={{ id: a.id }}
                            label="Remove"
                            variant="danger"
                            confirm={`Remove admission ${a.ipNo}? Use this only for an admission entered by mistake. The bed will be released.`}
                          />
                        )}
                      </div>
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
