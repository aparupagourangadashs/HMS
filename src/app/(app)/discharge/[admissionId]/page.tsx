import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { formatDateTime, toDateTimeInput } from "@/lib/dates";
import { sumPaise, toPaise } from "@/lib/money";
import { PATIENT_TYPE_LABELS, guardianLabel } from "@/lib/labels";
import { ageGender, doctorOptions } from "@/lib/patients";
import { Card, Details, PageHeader } from "@/components/ui";
import { DischargeForm } from "../DischargeForm";
import { finalizeDischarge } from "../actions";

export const metadata: Metadata = { title: "Final bill" };

export default async function DischargeBillPage({ params }: PageProps<"/discharge/[admissionId]">) {
  await requirePage("discharge");
  const { admissionId } = await params;
  const id = Number(admissionId);
  if (!Number.isInteger(id)) notFound();
  const [admission, doctors] = await Promise.all([
    prisma.ipAdmission.findUnique({
      where: { id },
      include: { patient: true, doctor: true, room: { include: { category: { include: { roomType: true } } } }, advances: true, finalBill: true },
    }),
    doctorOptions(),
  ]);
  if (!admission) notFound();
  if (admission.finalBill) redirect(`/discharge/bills/${admission.finalBill.id}`);
  const now = toDateTimeInput(new Date());
  const advance = sumPaise(admission.advances.map((a) => toPaise(a.amount)));
  const { patient } = admission;

  return (
    <>
      <PageHeader
        title={`Final bill · ${patient.name}`}
        description={`IP ${admission.ipNo} · UHID ${patient.uhid}`}
        actions={
          <Link className="btn" href="/discharge">
            Back to admitted patients
          </Link>
        }
      />
      <div className="space-y-6">
        <Card>
          <Details
            items={[
              ["Patient", `${patient.name} (${ageGender(patient.age, patient.gender)})`],
              ["Guardian", guardianLabel(patient) ?? "—"],
              ["Mobile", patient.mobile],
              ["Patient type", PATIENT_TYPE_LABELS[admission.patientType]],
              ["Admitting doctor", admission.doctor.name],
              ["Bed", `${admission.room.number} · ${admission.room.category.roomType.name} / ${admission.room.category.name}`],
              ["Admitted", formatDateTime(admission.admittedAt)],
              ["Advances", `${admission.advances.length} receipt(s)`],
            ]}
          />
        </Card>
        <DischargeForm
          action={finalizeDischarge}
          hidden={{ admissionId: admission.id }}
          admittedAt={admission.admittedAt.toISOString()}
          roomRate={toPaise(admission.room.dailyCharge)}
          advance={advance}
          doctors={doctors}
          initial={{
            dischargeAt: now,
            paidAt: now,
            mode: "CASH",
            discount: "0",
            charges: {},
            doctors: [{ doctorId: String(admission.doctorId), amount: "" }],
          }}
          autoBed
          submitLabel="Finalize bill and discharge"
          confirm="Finalize this bill and discharge the patient? The bed will be released."
        />
      </div>
    </>
  );
}
