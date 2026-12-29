import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";
import { nextNumber } from "../src/lib/records";
import { toDecimalString } from "../src/lib/money";
import { billableDays, computeFinalBill } from "../src/lib/billing";
import type { Gender, PaymentMode } from "../src/generated/prisma/enums";

/**
 * Seeds an administrator and synthetic master data. Set SEED_DEMO=1 to also add demo
 * patients and transactions (all names are fictional) so the dashboard and reports have data.
 * Never run SEED_DEMO against a production database.
 */

const DEPARTMENTS: Record<string, { doctors: [string, string][]; tests: [string, number, string?, string?][] }> = {
  "General Medicine": { doctors: [["Dr. Asha Verma", "Internal medicine"], ["Dr. Rohan Mehta", "Diabetology"]], tests: [] },
  Pathology: {
    doctors: [["Dr. Kavya Rao", "Clinical pathology"]],
    tests: [
      ["Complete blood count", 350],
      ["Blood sugar (fasting)", 120, "mg/dL", "70–100"],
      ["Lipid profile", 650],
      ["Liver function test", 700],
      ["Kidney function test", 650],
      ["Urine routine", 150],
      ["Thyroid profile", 550],
    ],
  },
  Radiology: {
    doctors: [["Dr. Nikhil Joshi", "Radiology"]],
    tests: [
      ["X-ray chest PA", 400],
      ["Ultrasound abdomen", 1200],
      ["CT head plain", 2800],
    ],
  },
  Cardiology: { doctors: [["Dr. Meera Iyer", "Interventional cardiology"]], tests: [["ECG", 250], ["2D echo", 1800]] },
  Orthopaedics: { doctors: [["Dr. Sameer Kulkarni", "Joint replacement"]], tests: [] },
  "Obstetrics & Gynaecology": { doctors: [["Dr. Priya Nair", "High-risk pregnancy"]], tests: [] },
};

const ROOMS: { type: string; category: string; prefix: string; count: number; rate: number }[] = [
  { type: "General Ward", category: "Male", prefix: "GM", count: 6, rate: 800 },
  { type: "General Ward", category: "Female", prefix: "GF", count: 6, rate: 800 },
  { type: "Private Room", category: "Standard", prefix: "PS", count: 4, rate: 2500 },
  { type: "Private Room", category: "Deluxe", prefix: "PD", count: 2, rate: 4000 },
  { type: "Critical Care", category: "ICU", prefix: "ICU", count: 4, rate: 6000 },
];

const DRUGS: [string, string, string, string, string][] = [
  ["Paracetamol 500 mg", "Oral", "1 tablet", "Three times a day", "3 days"],
  ["Amoxicillin 500 mg", "Oral", "1 capsule", "Three times a day", "5 days"],
  ["Pantoprazole 40 mg", "Oral", "1 tablet", "Once daily before breakfast", "7 days"],
  ["Ondansetron 4 mg", "IV", "4 mg", "As needed", "1 day"],
  ["Normal saline 0.9%", "IV", "500 mL", "Twice daily", "2 days"],
  ["Cetirizine 10 mg", "Oral", "1 tablet", "Once at night", "5 days"],
];

async function seedAdmin() {
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password || password.length < 10) {
    throw new Error("Set SEED_ADMIN_PASSWORD (at least 10 characters) to create the administrator account.");
  }
  const existing = await prisma.user.findUnique({ where: { username: "admin" } });
  if (existing) {
    console.log("Admin user already exists; password unchanged.");
    return existing;
  }
  const admin = await prisma.user.create({
    data: { name: "Administrator", username: "admin", role: "ADMIN", passwordHash: await bcrypt.hash(password, 12) },
  });
  console.log("Created admin user 'admin'.");
  return admin;
}

async function seedMasters() {
  for (const [name, def] of Object.entries(DEPARTMENTS)) {
    const dept = await prisma.department.upsert({ where: { name }, update: {}, create: { name } });
    for (const [doctor, specialization] of def.doctors) {
      const found = await prisma.doctor.findFirst({ where: { name: doctor } });
      if (!found) await prisma.doctor.create({ data: { name: doctor, specialization, departmentId: dept.id } });
    }
    for (const [test, amount, unit, normalValue] of def.tests) {
      await prisma.test.upsert({
        where: { departmentId_name: { departmentId: dept.id, name: test } },
        update: {},
        create: { departmentId: dept.id, name: test, amount: toDecimalString(amount * 100), unit, normalValue },
      });
    }
  }
  for (const r of ROOMS) {
    const type = await prisma.roomType.upsert({ where: { name: r.type }, update: {}, create: { name: r.type } });
    const category = await prisma.roomCategory.upsert({
      where: { roomTypeId_name: { roomTypeId: type.id, name: r.category } },
      update: {},
      create: { roomTypeId: type.id, name: r.category },
    });
    for (let i = 1; i <= r.count; i++) {
      const number = `${r.prefix}-${String(i).padStart(2, "0")}`;
      await prisma.room.upsert({
        where: { number },
        update: {},
        create: { number, categoryId: category.id, dailyCharge: toDecimalString(r.rate * 100) },
      });
    }
  }
  for (const [name, route, dosage, frequency, duration] of DRUGS) {
    await prisma.drug.upsert({ where: { name }, update: {}, create: { name, route, dosage, frequency, duration } });
  }
  console.log("Master data ready.");
}

const FIRST = ["Aarav", "Diya", "Kabir", "Ananya", "Vihaan", "Ishita", "Reyansh", "Saanvi", "Arjun", "Myra", "Advait", "Kiara", "Dev", "Tara"];
const LAST = ["Sample", "Demo", "Testwala", "Example"];
const MODES: PaymentMode[] = ["CASH", "UPI", "CARD"];

async function seedDemo(adminId: number) {
  if ((await prisma.patient.count()) > 0) {
    console.log("Patients already exist; skipping demo data.");
    return;
  }
  const doctors = await prisma.doctor.findMany();
  const tests = await prisma.test.findMany();
  const now = new Date();
  const at = (daysAgo: number, hour: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    d.setHours(hour, 15, 0, 0);
    return d;
  };

  for (let i = 0; i < FIRST.length; i++) {
    const doctor = doctors[i % doctors.length];
    const visitAt = at(i % 10, 9 + (i % 8));
    const mode = MODES[i % 3];
    await prisma.$transaction(async (tx) => {
      const patient = await tx.patient.create({
        data: {
          uhid: await nextNumber(tx, "UHID", visitAt),
          name: `${FIRST[i]} ${LAST[i % LAST.length]}`,
          age: 18 + ((i * 7) % 60),
          gender: (i % 2 ? "FEMALE" : "MALE") as Gender,
          mobile: `90000000${String(i).padStart(2, "0")}`,
          address: "Demo address, not a real person",
        },
      });
      const visit = await tx.opVisit.create({
        data: { opNo: await nextNumber(tx, "OP", visitAt), patientId: patient.id, doctorId: doctor.id, departmentId: doctor.departmentId, visitAt, createdById: adminId },
      });
      await tx.consultation.create({
        data: {
          receiptNo: await nextNumber(tx, "CONSULTATION", visitAt),
          opVisitId: visit.id,
          doctorId: doctor.id,
          head: "Consultation",
          amount: "500.00",
          discount: i % 4 === 0 ? "100.00" : "0.00",
          net: i % 4 === 0 ? "400.00" : "500.00",
          mode,
          paidAt: visitAt,
          createdById: adminId,
        },
      });
      if (tests.length && i % 2 === 0) {
        const picked = [tests[i % tests.length], tests[(i + 3) % tests.length]].filter((t, k, a) => a.indexOf(t) === k);
        const gross = picked.reduce((t, x) => t + Number(x.amount) * 100, 0);
        await tx.opBill.create({
          data: {
            billNo: await nextNumber(tx, "OP_BILL", visitAt),
            patientId: patient.id,
            opVisitId: visit.id,
            mode,
            paidAt: visitAt,
            gross: toDecimalString(gross),
            discount: "0.00",
            net: toDecimalString(gross),
            createdById: adminId,
            items: {
              create: picked.map((t) => ({ testId: t.id, departmentId: t.departmentId, testName: t.name, amount: t.amount, discount: "0.00", net: t.amount })),
            },
          },
        });
      }

      // Admit every third patient; discharge the older admissions.
      if (i % 3 === 0) {
        const room = await tx.room.findFirstOrThrow({ where: { occupiedByAdmissionId: null, active: true }, orderBy: { id: "asc" } });
        const admittedAt = new Date(visitAt.getTime() + 2 * 3600_000);
        const admission = await tx.ipAdmission.create({
          data: {
            ipNo: await nextNumber(tx, "IP", admittedAt),
            patientId: patient.id,
            doctorId: doctor.id,
            departmentId: doctor.departmentId,
            roomId: room.id,
            patientType: i % 2 ? "EMERGENCY" : "OPD_ADMISSION",
            admittedAt,
            createdById: adminId,
          },
        });
        await tx.room.update({ where: { id: room.id }, data: { occupiedByAdmissionId: admission.id } });
        const advance = 500000;
        await tx.advance.create({
          data: { receiptNo: await nextNumber(tx, "ADVANCE", admittedAt), admissionId: admission.id, amount: toDecimalString(advance), mode, paidAt: admittedAt, createdById: adminId },
        });
        if (i % 10 >= 3) {
          const dischargeAt = at(Math.max((i % 10) - 3, 0), 11);
          const days = billableDays(admittedAt, dischargeAt);
          const charges = { BED: days * Number(room.dailyCharge) * 100, NURSING: days * 30000, LAB: 120000, MEDICINE: 245050 };
          const doctorFee = 150000;
          const totals = computeFinalBill({ charges: Object.values(charges), doctorCharges: [doctorFee], discount: 20000, advance });
          await tx.ipAdmission.update({ where: { id: admission.id }, data: { status: "DISCHARGED", dischargedAt: dischargeAt } });
          await tx.room.update({ where: { id: room.id }, data: { occupiedByAdmissionId: null } });
          await tx.finalBill.create({
            data: {
              billNo: await nextNumber(tx, "FINAL_BILL", dischargeAt),
              admissionId: admission.id,
              dischargeAt,
              daysStay: days,
              chargesTotal: toDecimalString(totals.chargesTotal),
              doctorTotal: toDecimalString(totals.doctorTotal),
              gross: toDecimalString(totals.gross),
              discount: toDecimalString(totals.discount),
              advance: toDecimalString(totals.advance),
              payable: toDecimalString(totals.payable),
              refund: toDecimalString(totals.refund),
              mode,
              paidAt: dischargeAt,
              createdById: adminId,
              charges: { create: Object.entries(charges).map(([head, amount]) => ({ head, amount: toDecimalString(amount) })) },
              doctorCharges: { create: [{ doctorId: doctor.id, amount: toDecimalString(doctorFee) }] },
            },
          });
        }
      }
    });
  }
  console.log(`Demo data added for ${FIRST.length} fictional patients.`);
}

async function main() {
  const admin = await seedAdmin();
  await seedMasters();
  if (process.env.SEED_DEMO === "1") await seedDemo(admin.id);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
