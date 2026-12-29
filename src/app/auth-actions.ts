"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Form, ok, runAction, UserError, type ActionState } from "@/lib/actions";
import { audit } from "@/lib/records";
import { getCurrentUser } from "@/lib/session";

function safeNext(value: FormDataEntryValue | null): string {
  const next = String(value ?? "");
  return next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
}

export async function login(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await signIn("credentials", {
      username: formData.get("username"),
      password: formData.get("password"),
      redirectTo: safeNext(formData.get("next")),
    });
    return null;
  } catch (error) {
    if (error instanceof AuthError) {
      return {
        ok: false,
        message: "Incorrect username or password, or the account is locked. Try again in a few minutes.",
        at: Date.now(),
      };
    }
    throw error;
  }
}

export async function logout(): Promise<void> {
  const user = await getCurrentUser();
  if (user) {
    await prisma.auditLog.create({
      data: { userId: user.id, action: "SIGN_OUT", entity: "User", entityId: String(user.id) },
    });
  }
  await signOut({ redirectTo: "/login" });
}

export async function changePassword(_state: ActionState, formData: FormData): Promise<ActionState> {
  return runAction(null, async (user) => {
    const form = new Form(formData);
    const current = String(formData.get("current") ?? "");
    const next = String(formData.get("password") ?? "");
    const confirm = String(formData.get("confirm") ?? "");
    if (!current) form.errors.current = "Enter your current password.";
    if (next.length < 10) form.errors.password = "Use at least 10 characters.";
    if (next !== confirm) form.errors.confirm = "Passwords don't match.";
    form.check();

    const record = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!(await bcrypt.compare(current, record.passwordHash))) {
      throw new UserError("Check the highlighted fields.", { current: "Current password is incorrect." });
    }
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash: await bcrypt.hash(next, 12), sessionVersion: { increment: 1 } },
      });
      await audit(tx, user.id, "CHANGE_PASSWORD", "User", user.id);
    });
    return ok("Password changed. Sign in again with your new password.");
  });
}
