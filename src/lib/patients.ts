import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

/** Matches a patient by UHID, mobile number or name. */
export function patientSearchWhere(query: string): Prisma.PatientWhereInput {
  const q = query.trim();
  return {
    OR: [{ uhid: { startsWith: q.toUpperCase() } }, { mobile: { contains: q } }, { name: { contains: q } }],
  };
}

export async function searchPatients(query: string, take = 15) {
  if (query.trim().length < 2) return [];
  return prisma.patient.findMany({
    where: patientSearchWhere(query),
    orderBy: { createdAt: "desc" },
    take,
    include: {
      admissions: { where: { status: "ADMITTED" }, select: { ipNo: true } },
      opVisits: { orderBy: { visitAt: "desc" }, take: 1, select: { visitAt: true, opNo: true } },
    },
  });
}

export function ageGender(age: number, gender: string): string {
  return `${age} y / ${gender.charAt(0)}${gender.slice(1).toLowerCase()}`;
}

export async function doctorOptions() {
  const doctors = await prisma.doctor.findMany({
    where: { active: true, department: { active: true } },
    orderBy: [{ department: { name: "asc" } }, { name: "asc" }],
    include: { department: true },
  });
  return doctors.map((d) => ({ value: d.id, label: `${d.name} — ${d.department.name}` }));
}
