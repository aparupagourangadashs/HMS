import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui";
import { requirePage } from "@/lib/session";
import { PasswordForm } from "./PasswordForm";

export const metadata: Metadata = { title: "Change password" };

export default async function PasswordPage() {
  await requirePage();
  return (
    <>
      <PageHeader
        title="Change password"
        description="Changing your password signs you out on every device."
      />
      <Card>
        <PasswordForm />
      </Card>
    </>
  );
}
