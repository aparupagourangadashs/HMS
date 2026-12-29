import "dotenv/config";
import { billableDays, computeFinalBill } from "../src/lib/billing";
import { toDecimalString } from "../src/lib/money";
import { prisma } from "../src/lib/prisma";
import { audit } from "../src/lib/records";

async function main() {
  if (process.env.CONFIRM_DEMO_DATA !== "1") {
    throw new Error("Set CONFIRM_DEMO_DATA=1 to add fictional records to the current DATABASE_URL. Demo amounts affect reports and bed availability.");
  }

  const admin = await prisma.user.findUnique({ where: { username: "admin" }, select: { id: true, active: true } });
  if (!admin?.active) throw new Error("An active admin account is required.");

  const existing = await Promise.all([
    prisma.patient.findFirst({ where: { uhid: { startsWith: "DEMO-" } }, select: { id: true } }),
    prisma.department.findFirst({ where: { name: { startsWith: "DEMO -" } }, select: { id: true } }),
    prisma.roomType.findFirst({ where: { name: { startsWith: "DEMO -" } }, select: { id: true } }),
    prisma.room.findFirst({ where: { number: { startsWith: "DEMO-" } }, select: { id: true } }),
    prisma.drug.findFirst({ where: { name: { startsWith: "DEMO -" } }, select: { id: true } }),
  ]);
  if (existing.some(Boolean)) throw new Error("Demo namespace already exists; no records were added.");

  const now = new Date();
  const before = (minutes: number) => new Date(now.getTime() - minutes * 60_000);
  const currentVisitAt = before(90);
  const currentAdmissionAt = before(60);
  const currentAdvanceAt = before(30);
  const pastVisitAt = before(2 * 24 * 60 + 60);
  const pastAdmissionAt = before(2 * 24 * 60 + 30);
  const dischargeAt = before(30);
  const paidAt = before(15);

  await prisma.$transaction(async (tx) => {
    const department = await tx.department.create({ data: { name: "DEMO - Department" } });
    const doctor = await tx.doctor.create({
      data: { name: "DEMO - Doctor", departmentId: department.id, specialization: "Fictional example" },
    });
    const test = await tx.test.create({
      data: { name: "DEMO - Example Test", departmentId: department.id, amount: "500.00" },
    });
    await tx.drug.create({ data: { name: "DEMO - Drug reference", instruction: "Fictional example; not a prescription" } });
    const type = await tx.roomType.create({ data: { name: "DEMO - Room Type" } });
    const category = await tx.roomCategory.create({ data: { roomTypeId: type.id, name: "DEMO - Ward" } });
    const occupiedRoom = await tx.room.create({
      data: { categoryId: category.id, number: "DEMO-BED-01", dailyCharge: "1200.00" },
    });
    const releasedRoom = await tx.room.create({
      data: { categoryId: category.id, number: "DEMO-BED-02", dailyCharge: "1200.00" },
    });
    const currentPatient = await tx.patient.create({
      data: {
        uhid: "DEMO-UH-01", name: "DEMO - Current Patient", age: 30, gender: "FEMALE",
        mobile: "9000000001", address: "Fictional demonstration record",
      },
    });
    const pastPatient = await tx.patient.create({
      data: {
        uhid: "DEMO-UH-02", name: "DEMO - Discharged Patient", age: 40, gender: "MALE",
        mobile: "9000000002", address: "Fictional demonstration record",
      },
    });
    const currentVisit = await tx.opVisit.create({
      data: {
        opNo: "DEMO-OP-01", patientId: currentPatient.id, doctorId: doctor.id,
        departmentId: department.id, visitAt: currentVisitAt, createdById: admin.id,
      },
    });
    const pastVisit = await tx.opVisit.create({
      data: {
        opNo: "DEMO-OP-02", patientId: pastPatient.id, doctorId: doctor.id,
        departmentId: department.id, visitAt: pastVisitAt, createdById: admin.id,
      },
    });
    await tx.consultation.create({
      data: {
        receiptNo: "DEMO-CR-01", opVisitId: currentVisit.id, doctorId: doctor.id,
        head: "DEMO - Consultation", amount: "600.00", discount: "100.00", net: "500.00",
        mode: "CASH", paidAt: currentVisitAt, createdById: admin.id,
      },
    });
    await tx.opBill.create({
      data: {
        billNo: "DEMO-OB-01", patientId: currentPatient.id, opVisitId: currentVisit.id,
        mode: "UPI", paidAt: currentVisitAt, gross: "500.00", discount: "50.00", net: "450.00",
        createdById: admin.id,
        items: { create: [{ testId: test.id, departmentId: department.id, testName: test.name, amount: "500.00", discount: "50.00", net: "450.00" }] },
      },
    });
    const returnedBill = await tx.opBill.create({
      data: {
        billNo: "DEMO-OB-02", patientId: pastPatient.id, opVisitId: pastVisit.id,
        mode: "CASH", paidAt: pastVisitAt, gross: "500.00", discount: "0.00", net: "500.00",
        status: "RETURNED", returnedAt: dischargeAt, returnReason: "DEMO - Example return", createdById: admin.id,
        items: { create: [{ testId: test.id, departmentId: department.id, testName: test.name, amount: "500.00", discount: "0.00", net: "500.00" }] },
      },
    });
    const currentAdmission = await tx.ipAdmission.create({
      data: {
        ipNo: "DEMO-IP-01", patientId: currentPatient.id, doctorId: doctor.id,
        departmentId: department.id, roomId: occupiedRoom.id, patientType: "OPD_ADMISSION",
        referredBy: "DEMO - Self", admittedAt: currentAdmissionAt, createdById: admin.id,
      },
    });
    await tx.room.update({ where: { id: occupiedRoom.id }, data: { occupiedByAdmissionId: currentAdmission.id } });
    const pastAdmission = await tx.ipAdmission.create({
      data: {
        ipNo: "DEMO-IP-02", patientId: pastPatient.id, doctorId: doctor.id,
        departmentId: department.id, roomId: releasedRoom.id, patientType: "EMERGENCY",
        referredBy: "DEMO - Self", admittedAt: pastAdmissionAt, dischargedAt: dischargeAt,
        status: "DISCHARGED", createdById: admin.id,
      },
    });
    await tx.advance.createMany({
      data: [
        { receiptNo: "DEMO-AR-01", admissionId: currentAdmission.id, amount: "1000.00", mode: "CASH", paidAt: currentAdvanceAt, remarks: "DEMO - Fictional payment", createdById: admin.id },
        { receiptNo: "DEMO-AR-02", admissionId: pastAdmission.id, amount: "1000.00", mode: "CASH", paidAt: pastAdmissionAt, remarks: "DEMO - Fictional payment", createdById: admin.id },
      ],
    });
    const days = billableDays(pastAdmissionAt, dischargeAt);
    const charges = { BED: days * 120000, NURSING: 40000, LAB: 50000 };
    const doctorFee = 70000;
    const totals = computeFinalBill({ charges: Object.values(charges), doctorCharges: [doctorFee], discount: 20000, advance: 100000 });
    await tx.finalBill.create({
      data: {
        billNo: "DEMO-FB-01", admissionId: pastAdmission.id, dischargeAt, daysStay: days,
        chargesTotal: toDecimalString(totals.chargesTotal), doctorTotal: toDecimalString(totals.doctorTotal),
        gross: toDecimalString(totals.gross), discount: toDecimalString(totals.discount),
        advance: toDecimalString(totals.advance), payable: toDecimalString(totals.payable),
        refund: toDecimalString(totals.refund), mode: "CASH", paidAt, createdById: admin.id,
        charges: { create: Object.entries(charges).map(([head, amount]) => ({ head, amount: toDecimalString(amount) })) },
        doctorCharges: { create: [{ doctorId: doctor.id, amount: toDecimalString(doctorFee) }] },
      },
    });
    await audit(tx, admin.id, "DEMO_DATA_CREATE", "DemoDataset", null, { description: "Fictional demonstration records" });
    await audit(tx, admin.id, "DEMO_BILL_RETURN", "OpBill", returnedBill.id, { reason: "Fictional demonstration" });
  }, { timeout: 60_000 });

  console.log("Created fictional DEMO records: 2 patients and visits, 2 admissions, 2 advances, 2 OP bills, a consultation and a final bill.");
  console.log("DEMO amounts appear in reports and one DEMO bed is occupied. No existing records were changed.");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
