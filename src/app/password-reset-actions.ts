"use server";

import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { Form, ok, type ActionState } from "@/lib/actions";
import { audit } from "@/lib/records";
import {
  createPasswordResetToken,
  hashPasswordResetToken,
  PASSWORD_RESET_MAX_REQUESTS,
  PASSWORD_RESET_TTL_MS,
  PASSWORD_RESET_WINDOW_MS,
} from "@/lib/passwordReset";
import { createPasswordResetMailer } from "@/lib/email";

const REQUEST_MESSAGE = "If an active account with a registered email exists, a reset link will be sent shortly.";

function failed(message: string, errors?: Record<string, string>): ActionState {
  return { ok: false, message, errors, at: Date.now() };
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === "P2002";
}

async function storeResetToken(userId: number, tokenHash: string, now: Date): Promise<boolean> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await prisma.$transaction(async (tx) => {
        const current = await tx.passwordResetToken.findUnique({ where: { userId } });
        const expiresAt = new Date(now.getTime() + PASSWORD_RESET_TTL_MS);

        if (!current) {
          await tx.passwordResetToken.create({
            data: {
              userId,
              tokenHash,
              expiresAt,
              requestWindowStartedAt: now,
              requestCount: 1,
            },
          });
          return true;
        }

        const windowExpired = now.getTime() - current.requestWindowStartedAt.getTime() >= PASSWORD_RESET_WINDOW_MS;
        if (!windowExpired && current.requestCount >= PASSWORD_RESET_MAX_REQUESTS) return false;

        const updated = await tx.passwordResetToken.updateMany({
          where: {
            userId,
            tokenHash: current.tokenHash,
            requestWindowStartedAt: current.requestWindowStartedAt,
            ...(!windowExpired ? { requestCount: { lt: PASSWORD_RESET_MAX_REQUESTS } } : {}),
          },
          data: {
            tokenHash,
            expiresAt,
            usedAt: null,
            requestWindowStartedAt: windowExpired ? now : current.requestWindowStartedAt,
            requestCount: windowExpired ? 1 : { increment: 1 },
          },
        });
        return updated.count === 1;
      });
    } catch (error) {
      if (attempt === 0 && isUniqueViolation(error)) continue;
      throw error;
    }
  }
  return false;
}

export async function requestPasswordReset(_state: ActionState, data: FormData): Promise<ActionState> {
  const form = new Form(data);
  const username = form.text("username", "Username", { required: true, max: 60 }).toLowerCase();
  if (Object.keys(form.errors).length) return failed("Check the highlighted fields.", form.errors);

  let mailer: ReturnType<typeof createPasswordResetMailer>;
  try {
    mailer = createPasswordResetMailer();
  } catch (error) {
    console.error("Password reset email is not configured", error);
    return failed("Password reset is not available right now. Contact your administrator.");
  }

  try {
    const account = await prisma.user.findUnique({
      where: { username },
      select: { id: true, email: true, active: true },
    });
    if (!account?.active || !account.email) return ok(REQUEST_MESSAGE);

    const now = new Date();
    const token = createPasswordResetToken();
    const tokenHash = hashPasswordResetToken(token);
    if (!(await storeResetToken(account.id, tokenHash, now))) return ok(REQUEST_MESSAGE);

    const resetUrl = new URL("/reset-password", mailer.appUrl);
    resetUrl.searchParams.set("token", token);
    try {
      await mailer.send(account.email, resetUrl);
    } catch (error) {
      console.error("Password reset email delivery failed", error);
      await prisma.passwordResetToken.updateMany({
        where: { userId: account.id, tokenHash },
        data: { usedAt: new Date() },
      });
      return failed("The reset email could not be sent. Please contact your administrator.");
    }
    return ok(REQUEST_MESSAGE);
  } catch (error) {
    console.error("Password reset request failed", error);
    return failed("Could not process the password reset request. Please try again later.");
  }
}

export async function resetPassword(_state: ActionState, data: FormData): Promise<ActionState> {
  const token = String(data.get("token") ?? "").trim();
  const password = String(data.get("password") ?? "");
  const confirm = String(data.get("confirm") ?? "");
  const errors: Record<string, string> = {};
  if (!token || token.length > 128) errors.password = "This reset link is invalid. Request a new one.";
  if (password.length < 10) errors.password = "Use at least 10 characters.";
  if (Buffer.byteLength(password, "utf8") > 72) errors.password = "Use a password of 72 UTF-8 bytes or fewer.";
  if (password !== confirm) errors.confirm = "Passwords don't match.";
  if (Object.keys(errors).length) return failed("Check the highlighted fields.", errors);

  try {
    const tokenHash = hashPasswordResetToken(token);
    const now = new Date();
    const candidate = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { expiresAt: true, usedAt: true, user: { select: { active: true } } },
    });
    if (!candidate || candidate.usedAt || candidate.expiresAt <= now || !candidate.user.active) {
      return failed("This reset link is invalid, expired, or already used. Request a new link.");
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const updated = await prisma.$transaction(async (tx) => {
      const reset = await tx.passwordResetToken.findUnique({
        where: { tokenHash },
        select: { userId: true, expiresAt: true, usedAt: true, user: { select: { active: true } } },
      });
      if (!reset || reset.usedAt || reset.expiresAt <= now || !reset.user.active) return false;

      const consumed = await tx.passwordResetToken.updateMany({
        where: { tokenHash, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (consumed.count !== 1) return false;

      const changed = await tx.user.updateMany({
        where: { id: reset.userId, active: true },
        data: { passwordHash, sessionVersion: { increment: 1 } },
      });
      if (changed.count !== 1) throw new Error("The account became inactive during password reset.");

      await audit(tx, reset.userId, "RESET_PASSWORD", "User", reset.userId);
      return true;
    });

    if (!updated) return failed("This reset link is invalid, expired, or already used. Request a new link.");
    return ok("Password reset. Sign in with your new password.");
  } catch (error) {
    console.error("Password reset failed", error);
    return failed("Could not reset the password. Please request a new link or contact your administrator.");
  }
}
