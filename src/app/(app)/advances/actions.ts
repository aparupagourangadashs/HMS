"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { Form, runAction, UserError, type ActionState } from "@/lib/actions";
import { audit, nextNumber } from "@/lib/records";
import { toDecimalString } from "@/lib/money";
import { PAYMENT_MODE_LABELS } from "@/lib/labels";
import type { PaymentMode } from "@/generated/prisma/enums";

const MODES = Object.keys(PAYMENT_MODE_LABELS) as PaymentMode[];

export async function receiveAdvance(_s: ActionState, data: FormData): Promise<ActionState> {
  return runAction("advances", async (user) => {
    const form = new Form(data);
    const admissionId = form.int("admissionId", "Admission");
    const amount = form.amount("amount", "Amount", { positive: true });
    const mode = form.choice("mode", "Payment mode", MODES);
    const paidAt = form.dateTime("paidAt", "Payment date and time");
    const remarks = form.optional("remarks", "Remarks", 255);
    form.check();

    const advance = await prisma.$transaction(async (tx) => {
      const admission = await tx.ipAdmission.findUnique({ where: { id: admissionId } });
      if (!admission) throw new UserError("Admission not found.");
      if (admission.status !== "ADMITTED") throw new UserError("This patient has been discharged. Advances can't be added.");
      if (paidAt < admission.admittedAt) {
        throw new UserError("Check the highlighted fields.", { paidAt: "Payment can't be before the admission time." });
      }
      const receiptNo = await nextNumber(tx, "ADVANCE", paidAt);
      const created = await tx.advance.create({
        data: { receiptNo, admissionId, amount: toDecimalString(amount), mode, paidAt, remarks, createdById: user.id },
      });
      await audit(tx, user.id, "CREATE", "Advance", created.id, { receiptNo, admissionId, amount: toDecimalString(amount) });
      return created;
    });
    revalidatePath("/advances");
    redirect(`/advances/receipts/${advance.id}?saved=1`);
  });
}
