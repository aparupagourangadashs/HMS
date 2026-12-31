import type { Metadata } from "next";
import { AuthCard } from "@/components/AuthCard";
import { ForgotPasswordForm } from "./ForgotPasswordForm";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Forgot your password?"
      description="Enter your staff username. If the account is active and has a registered email address, we’ll send a secure reset link."
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
