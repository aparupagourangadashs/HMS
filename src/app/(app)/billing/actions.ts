"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { Form, ok, runAction, UserError, type ActionState } from "@/lib/actions";
import { audit, nextNumber } from "@/lib/records";
import { parseAmount, sumPaise, toDecimalString, toPaise } from "@/lib/money";
import { lineNet } from "@/lib/billing";
import { PAYMENT_MODE_LABELS } from "@/lib/labels";
import type { PaymentMode } from "@/generated/prisma/enums";

const MODES = Object.keys(PAYMENT_MODE_LABELS) as PaymentMode[];

type LineInput = { testId: number; discount: string };

function parseLines(raw: FormDataEntryValue | null): LineInput[] {
  try {
    const value: unknown = JSON.parse(String(raw ?? "[]"));
    if (!Array.isArray(value)) return [];
    return value
      .filter((l): l is { testId: unknown; discount: unknown } => typeof l === "object" && l !== null)
      .map((l) => ({ testId: Number(l.testId), discount: String(l.discount ?? "0").trim() || "0" }))
      .filter((l) => Number.isInteger(l.testId) && l.testId > 0);
  } catch {
    return [];
  }
}

export async function createOpBill(_s: ActionState, data: FormData): Promise<ActionState> {
  return runAction("opBilling", async (user) => {
    const form = new Form(data);
    const patientId = form.int("patientId", "Patient");
    const opVisitId = form.optionalInt("opVisitId");
    const mode = form.choice("mode", "Payment mode", MODES);
    const paidAt = form.dateTime("paidAt", "Bill date and time");
    const lines = parseLines(data.get("items"));
    if (lines.length === 0) form.errors.items = "Add at least one test.";
    if (lines.length > 50) form.errors.items = "A bill can have at most 50 tests.";
    if (new Set(lines.map((l) => l.testId)).size !== lines.length) form.errors.items = "Each test can be added only once per bill.";
    form.check();

    const bill = await prisma.$transaction(async (tx) => {
      const patient = await tx.patient.findUnique({ where: { id: patientId } });
      if (!patient) throw new UserError("Patient not found.");
      if (opVisitId) {
        const visit = await tx.opVisit.findUnique({ where: { id: opVisitId } });
        if (!visit || visit.patientId !== patientId) throw new UserError("The selected OP visit doesn't belong to this patient.");
      }
      const tests = await tx.test.findMany({ where: { id: { in: lines.map((l) => l.testId) } } });
      const byId = new Map(tests.map((t) => [t.id, t]));
      // Prices always come from the test master, never from the browser.
      const items = lines.map((line, index) => {
        const test = byId.get(line.testId);
        if (!test?.active) throw new UserError(`Line ${index + 1}: the test is no longer available.`);
        const discount = parseAmount(line.discount);
        const amount = toPaise(test.amount);
        if (discount === null) throw new UserError(`Line ${index + 1}: enter a valid discount.`);
        if (discount > amount) throw new UserError(`Line ${index + 1}: discount can't be more than the test amount.`);
        return { test, amount, discount, net: lineNet(amount, discount) };
      });
      const gross = sumPaise(items.map((i) => i.amount));
      const discount = sumPaise(items.map((i) => i.discount));
      const billNo = await nextNumber(tx, "OP_BILL", paidAt);
      const created = await tx.opBill.create({
        data: {
          billNo,
          patientId,
          opVisitId,
          mode,
          paidAt,
          gross: toDecimalString(gross),
          discount: toDecimalString(discount),
          net: toDecimalString(gross - discount),
          createdById: user.id,
          items: {
            create: items.map((i) => ({
              testId: i.test.id,
              departmentId: i.test.departmentId,
              testName: i.test.name,
              amount: toDecimalString(i.amount),
              discount: toDecimalString(i.discount),
              net: toDecimalString(i.net),
            })),
          },
        },
      });
      await audit(tx, user.id, "CREATE", "OpBill", created.id, { billNo, net: toDecimalString(gross - discount) });
      return created;
    });
    revalidatePath("/billing/bills");
    redirect(`/billing/bills/${bill.id}?saved=1`);
  });
}

export async function returnOpBill(_s: ActionState, data: FormData): Promise<ActionState> {
  return runAction("opBillReturn", async (user) => {
    const form = new Form(data);
    const id = form.int("id", "Bill");
    const reason = form.text("reason", "Reason for return", { required: true, max: 255 });
    form.check();
    await prisma.$transaction(async (tx) => {
      // Conditional update so a bill can only be returned once.
      const updated = await tx.opBill.updateMany({
        where: { id, status: "PAID" },
        data: { status: "RETURNED", returnedAt: new Date(), returnReason: reason },
      });
      if (updated.count !== 1) throw new UserError("This bill was already returned or doesn't exist.");
      await audit(tx, user.id, "RETURN", "OpBill", id, { reason });
    });
    revalidatePath(`/billing/bills/${id}`);
    return ok("Bill marked as returned. Refund the patient the net amount.");
  });
}

export async function createConsultation(_s: ActionState, data: FormData): Promise<ActionState> {
  return runAction("opBilling", async (user) => {
    const form = new Form(data);
    const opVisitId = form.int("opVisitId", "OP visit");
    const doctorId = form.int("doctorId", "Doctor");
    const head = form.text("head", "Consultation head", { required: true, max: 80 });
    const amount = form.amount("amount", "Amount", { positive: true });
    const discount = form.amount("discount", "Discount");
    const mode = form.choice("mode", "Payment mode", MODES);
    const paidAt = form.dateTime("paidAt", "Payment date and time");
    if (discount > amount) form.errors.discount = "Discount can't be more than the amount.";
    form.check();

    const receipt = await prisma.$transaction(async (tx) => {
      const visit = await tx.opVisit.findUnique({ where: { id: opVisitId } });
      if (!visit) throw new UserError("OP visit not found.");
      const doctor = await tx.doctor.findUnique({ where: { id: doctorId } });
      if (!doctor?.active) throw new UserError("Select an active doctor.");
      const receiptNo = await nextNumber(tx, "CONSULTATION", paidAt);
      const created = await tx.consultation.create({
        data: {
          receiptNo,
          opVisitId,
          doctorId,
          head,
          amount: toDecimalString(amount),
          discount: toDecimalString(discount),
          net: toDecimalString(amount - discount),
          mode,
          paidAt,
          createdById: user.id,
        },
      });
      await audit(tx, user.id, "CREATE", "Consultation", created.id, { receiptNo });
      return created;
    });
    revalidatePath("/billing/consultations");
    redirect(`/billing/consultations/receipts/${receipt.id}?saved=1`);
  });
}
