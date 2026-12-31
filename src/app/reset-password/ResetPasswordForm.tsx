"use client";

import { useRouter } from "next/navigation";
import { ActionForm, Field, SubmitButton } from "@/components/form";
import { resetPassword } from "@/app/password-reset-actions";

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  return (
    <ActionForm
      action={resetPassword}
      className="mt-5 space-y-4"
      resetOnSuccess
      onSuccess={() => router.push("/login?reset=1")}
    >
      <input type="hidden" name="token" value={token} />
      <Field
        name="password"
        label="New password"
        type="password"
        autoComplete="new-password"
        required
        minLength={10}
        maxLength={72}
        hint="Use at least 10 characters."
      />
      <Field
        name="confirm"
        label="Confirm new password"
        type="password"
        autoComplete="new-password"
        required
        minLength={10}
        maxLength={72}
      />
      <SubmitButton className="w-full">Reset password</SubmitButton>
    </ActionForm>
  );
}
