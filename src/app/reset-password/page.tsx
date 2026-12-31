import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/AuthCard";
import { ResetPasswordForm } from "./ResetPasswordForm";
import { prisma } from "@/lib/prisma";
import { hashPasswordResetToken } from "@/lib/passwordReset";

export const metadata: Metadata = { title: "Reset password", referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  const record = token && token.length <= 128
    ? await prisma.passwordResetToken.findUnique({
        where: { tokenHash: hashPasswordResetToken(token) },
        select: { expiresAt: true, usedAt: true, user: { select: { active: true } } },
      })
    : null;
  const valid = Boolean(record && record.expiresAt > new Date() && !record.usedAt && record.user.active);

  return (
    <AuthCard
      title={valid ? "Choose a new password" : "Reset link unavailable"}
      description={
        valid
          ? "Choose a new password for your staff account. This link can only be used once."
          : "This link is invalid, expired, or already used. Request a new link to continue."
      }
    >
      {valid ? (
        <ResetPasswordForm token={token} />
      ) : (
        <p className="mt-5 text-center text-sm">
          <Link href="/forgot-password" className="font-medium text-accent-strong hover:underline">
            Request another reset link
          </Link>
        </p>
      )}
    </AuthCard>
  );
}
