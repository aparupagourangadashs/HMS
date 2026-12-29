"use client";

import { useRouter } from "next/navigation";
import { ActionForm, Field, SubmitButton } from "@/components/form";
import { changePassword } from "@/app/auth-actions";

export function PasswordForm() {
  const router = useRouter();
  return (
    <ActionForm
      action={changePassword}
      className="max-w-md space-y-4"
      resetOnSuccess
      onSuccess={() => router.push("/login?expired=1")}
    >
      <Field name="current" label="Current password" type="password" autoComplete="current-password" />
      <Field
        name="password"
        label="New password"
        type="password"
        autoComplete="new-password"
        hint="At least 10 characters."
      />
      <Field name="confirm" label="Confirm new password" type="password" autoComplete="new-password" />
      <SubmitButton>Change password</SubmitButton>
    </ActionForm>
  );
}
