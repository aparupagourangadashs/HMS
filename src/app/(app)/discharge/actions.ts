"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma, type Tx } from "@/lib/prisma";
import { Form, runAction, UserError, type ActionState } from "@/lib/actions";
import { audit, nextNumber } from "@/lib/records";
import { parseAmount, sumPaise, toDecimalString, toPaise, type Paise } from "@/lib/money";
import { CHARGE_HEADS, billableDays, computeFinalBill } from "@/lib/billing";
import { PAYMENT_MODE_LABELS } from "@/lib/labels";
import type { PaymentMode } from "@/generated/prisma/enums";

const MODES = Object.keys(PAYMENT_MODE_LABELS) as PaymentMode[];

function readBill(data: FormData) {
  const form = new Form(data);
  const dischargeAt = form.dateTime("dischargeAt", "Discharge date and time");
  const paidAt = form.dateTime("paidAt", "Payment date and time");
  const mode = form.choice("mode", "Payment mode", MODES);
  const discount = form.amount("discount", "Discount");
  const charges = CHARGE_HEADS.map((h) => ({ head: h.key, amount: form.amount(`charge_${h.key}`, h.label) }));

  let doctors: { doctorId: number; amount: Paise }[] = [];
  try {
    const raw: unknown = JSON.parse(String(data.get("doctors") ?? "[]"));
    if (Array.isArray(raw)) {
      doctors = raw.flatMap((row: { doctorId?: unknown; amount?: unknown }) => {
        const doctorId = Number(row?.doctorId);
        const amount = parseAmount(String(row?.amount ?? "").trim() || "0");
        if (!Number.isInteger(doctorId) || doctorId <= 0) return [];
        if (amount === null) {
          form.errors.doctors = "Enter valid doctor fee amounts.";
          return [];
        }
        return [{ doctorId, amount }];
      });
    }
  } catch {
    form.errors.doctors = "Doctor fees could not be read. Reload the page and try again.";
  }
  if (doctors.length > 20) form.errors.doctors = "At most 20 doctor fee rows are allowed.";
  return { form, dischargeAt, paidAt, mode, discount, charges, doctors };
}

type BillInput = ReturnType<typeof readBill>;

async function totalsFor(tx: Tx, admissionId: number, admittedAt: Date, input: BillInput) {
  if (input.dischargeAt < admittedAt) {
    throw new UserError("Check the highlighted fields.", { dischargeAt: "Discharge can't be before the admission time." });
  }
  const doctorIds = [...new Set(input.doctors.map((d) => d.doctorId))];
  const found = await tx.doctor.count({ where: { id: { in: doctorIds } } });
  if (found !== doctorIds.length) throw new UserError("One of the selected doctors no longer exists.");
  const advances = await tx.advance.aggregate({ where: { admissionId }, _sum: { amount: true } });
  const advance = advances._sum.amount ? toPaise(advances._sum.amount) : 0;
  const chargesTotal = sumPaise(input.charges.map((c) => c.amount));
  if (input.discount > chargesTotal + sumPaise(input.doctors.map((d) => d.amount))) {
    throw new UserError("Check the highlighted fields.", { discount: "Discount can't be more than the bill total." });
  }
  const totals = computeFinalBill({
    charges: input.charges.map((c) => c.amount),
    doctorCharges: input.doctors.map((d) => d.amount),
    discount: input.discount,
    advance,
  });
  if (totals.gross === 0) throw new UserError("Enter at least one charge before finalizing the bill.");
  return { totals, daysStay: billableDays(admittedAt, input.dischargeAt) };
}

function billData(input: BillInput, totals: ReturnType<typeof computeFinalBill>, daysStay: number) {
  return {
    dischargeAt: input.dischargeAt,
    daysStay,
    chargesTotal: toDecimalString(totals.chargesTotal),
    doctorTotal: toDecimalString(totals.doctorTotal),
    gross: toDecimalString(totals.gross),
    discount: toDecimalString(totals.discount),
    advance: toDecimalString(totals.advance),
    payable: toDecimalString(totals.payable),
    refund: toDecimalString(totals.refund),
    mode: input.mode,
    paidAt: input.paidAt,
  };
}

function childRows(input: BillInput) {
  return {
    charges: input.charges.filter((c) => c.amount > 0).map((c) => ({ head: c.head, amount: toDecimalString(c.amount) })),
    doctors: input.doctors.filter((d) => d.amount > 0).map((d) => ({ doctorId: d.doctorId, amount: toDecimalString(d.amount) })),
  };
}

export async function finalizeDischarge(_s: ActionState, data: FormData): Promise<ActionState> {
  return runAction("discharge", async (user) => {
    const input = readBill(data);
    const admissionId = input.form.int("admissionId", "Admission");
    input.form.check();

    const bill = await prisma.$transaction(async (tx) => {
      const admission = await tx.ipAdmission.findUnique({ where: { id: admissionId } });
      if (!admission) throw new UserError("Admission not found.");
      // Conditional status change guards against two people discharging at once.
      const flipped = await tx.ipAdmission.updateMany({
        where: { id: admissionId, status: "ADMITTED" },
        data: { status: "DISCHARGED", dischargedAt: input.dischargeAt },
      });
      if (flipped.count !== 1) throw new UserError("This patient has already been discharged.");
      const { totals, daysStay } = await totalsFor(tx, admissionId, admission.admittedAt, input);
      const rows = childRows(input);
      const billNo = await nextNumber(tx, "FINAL_BILL", input.dischargeAt);
      const created = await tx.finalBill.create({
        data: {
          billNo,
          admissionId,
          ...billData(input, totals, daysStay),
          createdById: user.id,
          charges: { create: rows.charges },
          doctorCharges: { create: rows.doctors },
        },
      });
      await tx.room.updateMany({ where: { occupiedByAdmissionId: admissionId }, data: { occupiedByAdmissionId: null } });
      await audit(tx, user.id, "DISCHARGE", "FinalBill", created.id, {
        billNo,
        ipNo: admission.ipNo,
        gross: toDecimalString(totals.gross),
        payable: toDecimalString(totals.payable),
        refund: toDecimalString(totals.refund),
      });
      return created;
    });
    revalidatePath("/discharge");
    redirect(`/discharge/bills/${bill.id}?saved=1`);
  });
}

/** Admin correction of a finalized bill. Totals are recomputed and the change is audited. */
export async function updateFinalBill(_s: ActionState, data: FormData): Promise<ActionState> {
  return runAction("finalBillModify", async (user) => {
    const input = readBill(data);
    const billId = input.form.int("billId", "Bill");
    const reason = input.form.text("reason", "Reason for change", { required: true, max: 255 });
    input.form.check();

    await prisma.$transaction(async (tx) => {
      const existing = await tx.finalBill.findUnique({ where: { id: billId }, include: { admission: true } });
      if (!existing) throw new UserError("Bill not found.");
      const { totals, daysStay } = await totalsFor(tx, existing.admissionId, existing.admission.admittedAt, input);
      const rows = childRows(input);
      await tx.finalBillCharge.deleteMany({ where: { billId } });
      await tx.finalBillDoctor.deleteMany({ where: { billId } });
      await tx.finalBill.update({
        where: { id: billId },
        data: {
          ...billData(input, totals, daysStay),
          charges: { create: rows.charges },
          doctorCharges: { create: rows.doctors },
        },
      });
      await tx.ipAdmission.update({ where: { id: existing.admissionId }, data: { dischargedAt: input.dischargeAt } });
      await audit(tx, user.id, "MODIFY", "FinalBill", billId, {
        reason,
        before: { gross: existing.gross.toFixed(2), discount: existing.discount.toFixed(2), payable: existing.payable.toFixed(2), refund: existing.refund.toFixed(2) },
        after: { gross: toDecimalString(totals.gross), discount: toDecimalString(totals.discount), payable: toDecimalString(totals.payable), refund: toDecimalString(totals.refund) },
      });
    });
    revalidatePath(`/discharge/bills/${billId}`);
    redirect(`/discharge/bills/${billId}?updated=1`);
  });
}
