import type {
  AdmissionStatus,
  Gender,
  OpBillStatus,
  PatientType,
  PaymentMode,
  Relation,
  Role,
} from "@/generated/prisma/enums";

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Administrator",
  ACCOUNTANT: "Accountant",
  RECEPTIONIST: "Receptionist",
  PATHOLOGY: "Pathology",
};

export const GENDER_LABELS: Record<Gender, string> = {
  MALE: "Male",
  FEMALE: "Female",
  TRANSGENDER: "Transgender",
};

export const PAYMENT_MODE_LABELS: Record<PaymentMode, string> = {
  CASH: "Cash",
  CARD: "Card",
  UPI: "UPI",
};

export const RELATION_LABELS: Record<Relation, string> = {
  FATHER_OF: "Father of",
  MOTHER_OF: "Mother of",
  SON_OF: "Son of",
  DAUGHTER_OF: "Daughter of",
  HUSBAND_OF: "Husband of",
  WIFE_OF: "Wife of",
  GUARDIAN_OF: "Guardian of",
};

/** "Son of Ravi", or just the name when no relation was recorded. */
export function guardianLabel(p: { guardianRelation: Relation | null; guardianName: string | null }): string | null {
  if (!p.guardianName) return null;
  return p.guardianRelation ? `${RELATION_LABELS[p.guardianRelation]} ${p.guardianName}` : p.guardianName;
}

export const PATIENT_TYPE_LABELS: Record<PatientType, string> = {
  EMERGENCY: "Emergency",
  OPD_ADMISSION: "Admitted from OPD",
  GOVT_SCHEME: "Government health scheme",
};

export const ADMISSION_STATUS_LABELS: Record<AdmissionStatus, string> = {
  ADMITTED: "Admitted",
  DISCHARGED: "Discharged",
};

export const OP_BILL_STATUS_LABELS: Record<OpBillStatus, string> = {
  PAID: "Paid",
  RETURNED: "Returned",
};

export function options<T extends string>(labels: Record<T, string>) {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));
}
