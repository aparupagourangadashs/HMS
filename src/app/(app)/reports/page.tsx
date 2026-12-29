import type { Metadata } from "next";
import Link from "next/link";
import { FileBarChart } from "lucide-react";
import { requirePage } from "@/lib/session";
import { REPORTS } from "@/lib/reports";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage() {
  await requirePage("reports");
  return (
    <>
      <PageHeader title="Reports" description="Pick a report, set the filters, then print or export to CSV." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {REPORTS.map((r) => (
          <Link key={r.slug} href={`/reports/${r.slug}`} className="card flex gap-3 p-5 transition-colors hover:border-accent">
            <FileBarChart className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
            <div>
              <p className="font-semibold">{r.title}</p>
              <p className="mt-1 text-sm text-muted">{r.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
