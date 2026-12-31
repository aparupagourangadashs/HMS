"use server";

import { revalidatePath } from "next/cache";
import { prisma, type Tx } from "@/lib/prisma";
import { Form, ok, runAction, UserError, type ActionState } from "@/lib/actions";
import { audit, nextNumber } from "@/lib/records";
import { GENDER_LABELS, PATIENT_TYPE_LABELS, RELATION_LABELS } from "@/lib/labels";
import type { CurrentUser } from "@/lib/session";
import type { Gender, PatientType, Relation } from "@/generated/prisma/enums";

const GENDERS = Object.keys(GENDER_LABELS) as Gender[];
const RELATIONS = Object.keys(RELATION_LABELS) as Relation[];
const PATIENT_TYPES = Object.keys(PATIENT_TYPE_LABELS) as PatientType[];

type PatientInput = {
  patientId: number | null;
  name: string;
  age: number;
  gender: Gender;
  mobile: string;
  email: string | null;
  address: string | null;
  guardianRelation: Relation | null;
  guardianName: string | null;
  forceNew: boolean;
};

function readPatient(form: Form, withGuardian: boolean): PatientInput {
  const patientId = form.optionalInt("patientId");
  const email = form.optional("email", "Email address", 254)?.toLowerCase() ?? null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) form.errors.email = "Enter a valid email address.";
  return {
    patientId,
    name: patientId ? "" : form.text("name", "Patient name", { required: true }),
    age: form.int("age", "Age", { min: 0, max: 120 }),
    gender: patientId ? ("MALE" as Gender) : form.choice("gender", "Gender", GENDERS),
    mobile: form.mobile("mobile"),
    email,
    address: form.optional("address", "Address", 255),
    guardianRelation: withGuardian ? form.optionalChoice("guardianRelation", RELATIONS) : null,
    guardianName: withGuardian ? form.optional("guardianName", "Guardian name") : null,
    forceNew: form.bool("forceNew"),
  };
}

/** Reuses an existing patient (updating contact details) or creates one with a new UHID. */
async function resolvePatient(tx: Tx, input: PatientInput, user: CurrentUser) {
  if (input.patientId) {
    const existing = await tx.patient.findUnique({ where: { id: input.patientId } });
    if (!existing) throw new UserError("The selected patient no longer exists.");
    const changes = {
      age: input.age,
      mobile: input.mobile,
      email: input.email,
      address: input.address ?? existing.address,
      guardianRelation: input.guardianRelation ?? existing.guardianRelation,
      guardianName: input.guardianName ?? existing.guardianName,
    };
    const patient = await tx.patient.update({ where: { id: existing.id }, data: changes });
    return patient;
  }

  if (!input.forceNew) {
    const duplicate = await tx.patient.findFirst({ where: { mobile: input.mobile, name: input.name } });
    if (duplicate) {
      throw new UserError(
        `${duplicate.name} is already registered with this mobile number (UHID ${duplicate.uhid}). Search and select the existing patient, or tick "Register as a new patient".`,
      );
    }
  }
  const uhid = await nextNumber(tx, "UHID");
  const patient = await tx.patient.create({
    data: {
      uhid,
      name: input.name,
      age: input.age,
      gender: input.gender,
      mobile: input.mobile,
      email: input.email,
      address: input.address,
      guardianRelation: input.guardianRelation,
      guardianName: input.guardianName,
    },
  });
  await audit(tx, user.id, "CREATE", "Patient", patient.id, { uhid });
  return patient;
}

async function activeDoctor(tx: Tx, doctorId: number) {
  const doctor = await tx.doctor.findUnique({ where: { id: doctorId }, include: { department: true } });
  if (!doctor?.active || !doctor.department.active) throw new UserError("Select an active doctor.");
  return doctor;
}

export async function registerOutpatient(_s: ActionState, data: FormData): Promise<ActionState> {
  return runAction("patients", async (user) => {
    const form = new Form(data);
    const input = readPatient(form, false);
    const doctorId = form.int("doctorId", "Doctor");
    const visitAt = form.dateTime("visitAt", "Visit date and time");
    form.check();

    const visit = await prisma.$transaction(async (tx) => {
      const doctor = await activeDoctor(tx, doctorId);
      const patient = await resolvePatient(tx, input, user);
      const opNo = await nextNumber(tx, "OP", visitAt);
      const created = await tx.opVisit.create({
        data: { opNo, patientId: patient.id, doctorId, departmentId: doctor.departmentId, visitAt, createdById: user.id },
      });
      await audit(tx, user.id, "CREATE", "OpVisit", created.id, { opNo, patientId: patient.id });
      return { opNo, uhid: patient.uhid };
    });
    revalidatePath("/patients/outpatients");
    return ok(`Registered OP ${visit.opNo} (UHID ${visit.uhid}).`);
  });
}

export async function admitInpatient(_s: ActionState, data: FormData): Promise<ActionState> {
  return runAction("patients", async (user) => {
    const form = new Form(data);
    const input = readPatient(form, true);
    const doctorId = form.int("doctorId", "Doctor");
    const roomId = form.int("roomId", "Room or bed");
    const patientType = form.choice("patientType", "Patient type", PATIENT_TYPES);
    const referredBy = form.text("referredBy", "Referred by", { max: 120 }) || "SELF";
    const admittedAt = form.dateTime("admittedAt", "Admission date and time");
    form.check();

    const admission = await prisma.$transaction(async (tx) => {
      const doctor = await activeDoctor(tx, doctorId);
      const patient = await resolvePatient(tx, input, user);
      const current = await tx.ipAdmission.findFirst({ where: { patientId: patient.id, status: "ADMITTED" } });
      if (current) throw new UserError(`This patient is already admitted (IP ${current.ipNo}).`);

      const ipNo = await nextNumber(tx, "IP", admittedAt);
      const created = await tx.ipAdmission.create({
        data: {
          ipNo,
          patientId: patient.id,
          doctorId,
          departmentId: doctor.departmentId,
          roomId,
          referredBy,
          patientType,
          admittedAt,
          createdById: user.id,
        },
      });
      // Conditional claim: fails if another request took the bed first.
      const claimed = await tx.room.updateMany({
        where: { id: roomId, active: true, occupiedByAdmissionId: null },
        data: { occupiedByAdmissionId: created.id },
      });
      if (claimed.count !== 1) throw new UserError("That bed was just taken or is unavailable. Pick another bed.");
      await audit(tx, user.id, "ADMIT", "IpAdmission", created.id, { ipNo, roomId, patientId: patient.id });
      return { ipNo, uhid: patient.uhid };
    });
    revalidatePath("/patients/inpatients");
    return ok(`Admitted IP ${admission.ipNo} (UHID ${admission.uhid}).`);
  });
}

/** Removes an admission entered in error. Only allowed before any advance or final bill. */
export async function cancelAdmission(_s: ActionState, data: FormData): Promise<ActionState> {
  return runAction("admissionCancel", async (user) => {
    const form = new Form(data);
    const id = form.int("id", "Admission");
    form.check();
    await prisma.$transaction(async (tx) => {
      const admission = await tx.ipAdmission.findUnique({
        where: { id },
        include: { _count: { select: { advances: true } }, finalBill: { select: { id: true } } },
      });
      if (!admission) throw new UserError("Admission not found.");
      if (admission._count.advances || admission.finalBill) {
        throw new UserError("This admission has payments recorded, so it can't be removed.");
      }
      await tx.room.updateMany({ where: { occupiedByAdmissionId: id }, data: { occupiedByAdmissionId: null } });
      await tx.ipAdmission.delete({ where: { id } });
      await audit(tx, user.id, "CANCEL_ADMISSION", "IpAdmission", id, { ipNo: admission.ipNo });
    });
    revalidatePath("/patients/inpatients");
    return ok("Admission removed and bed released.");
  });
}
