"use client";

import Link from "next/link";
import { ActionForm, Field, SubmitButton } from "@/components/form";
import { requestPasswordReset } from "@/app/password-reset-actions";

export function ForgotPasswordForm() {
  return (
    <ActionForm action={requestPasswordReset} className="mt-5 space-y-4">
      <Field name="username" label="Staff username" autoComplete="username" required />
      <SubmitButton className="w-full">Send reset link</SubmitButton>
      <p className="text-center text-sm">
        <Link href="/login" className="font-medium text-accent-strong hover:underline">
          Back to sign in
        </Link>
      </p>
    </ActionForm>
  );
}
