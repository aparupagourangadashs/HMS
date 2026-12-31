import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { CampaignForm } from "./CampaignForm";

export const metadata: Metadata = { title: "Campaigns" };

export default async function CampaignsPage() {
  await requirePage("campaigns");
  const [patients, doctors] = await Promise.all([
    prisma.patient.findMany({ select: { id: true, name: true, uhid: true, mobile: true, email: true }, orderBy: { name: "asc" } }),
    prisma.doctor.findMany({ where: { active: true }, select: { id: true, name: true, mobile: true, email: true }, orderBy: { name: "asc" } }),
  ]);
  const contacts = [
    ...patients.map((p) => ({ key: `patient:${p.id}`, name: p.name, group: "Patient", detail: p.uhid, mobile: p.mobile, email: p.email })),
    ...doctors.map((d) => ({ key: `doctor:${d.id}`, name: d.name, group: "Doctor", detail: "", mobile: d.mobile, email: d.email })),
  ];
  return (
    <>
      <PageHeader title="Campaigns" description="Send a custom message by email or WhatsApp to doctors, patients or manually entered contacts." />
      <Card title="Compose campaign">
        <CampaignForm contacts={contacts} />
      </Card>
    </>
  );
}
