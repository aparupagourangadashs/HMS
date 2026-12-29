import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { formatDateTime } from "@/lib/dates";
import { billableDays } from "@/lib/billing";
import { formatMoney, toPaise } from "@/lib/money";
import { ageGender, patientSearchWhere } from "@/lib/patients";
import { Card, EmptyState, PageHeader, SearchForm } from "@/components/ui";

export const metadata: Metadata = { title: "Prepare final bill" };

export default async function DischargeListPage({ searchParams }: PageProps<"/discharge">) {
  await requirePage("discharge");
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const admissions = await prisma.ipAdmission.findMany({
    where: {
      status: "ADMITTED",
      ...(query ? { OR: [{ ipNo: { startsWith: query.toUpperCase() } }, { patient: patientSearchWhere(query) }] } : {}),
    },
    orderBy: { admittedAt: "asc" },
    include: { patient: true, doctor: true, room: true, advances: { select: { amount: true } } },
  });
  const now = new Date();

  return (
    <>
      <PageHeader
        title="Prepare final bill"
        description="Settle an inpatient's charges at discharge. Finalizing releases the bed and adjusts all advances."
        actions={
          <Link className="btn" href="/discharge/bills">
            Final bills
          </Link>
        }
      />
      <Card title={`Admitted patients (${admissions.length})`} actions={<SearchForm placeholder="IP no., UHID, name or mobile" defaultValue={query} />} flush>
        {admissions.length === 0 ? (
          <EmptyState title={query ? "No admitted patient matches" : "No patients are admitted"} />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>IP no.</th>
                <th>Patient</th>
                <th>Doctor</th>
                <th>Bed</th>
                <th>Admitted</th>
                <th className="text-right">Days</th>
                <th className="text-right">Advance</th>
                <th className="sr-only">Action</th>
              </tr>
            </thead>
            <tbody>
              {admissions.map((a) => (
                <tr key={a.id}>
                  <td className="font-mono text-xs">{a.ipNo}</td>
                  <td>
                    <p className="font-medium">{a.patient.name}</p>
                    <p className="text-xs text-muted">
                      {a.patient.uhid} · {ageGender(a.patient.age, a.patient.gender)}
                    </p>
                  </td>
                  <td>{a.doctor.name}</td>
                  <td>{a.room.number}</td>
                  <td className="text-xs">{formatDateTime(a.admittedAt)}</td>
                  <td className="text-right">{billableDays(a.admittedAt, now)}</td>
                  <td className="text-right tabular-nums">{formatMoney(a.advances.reduce((t, x) => t + toPaise(x.amount), 0))}</td>
                  <td className="text-right">
                    <Link className="btn btn-primary btn-sm" href={`/discharge/${a.id}`}>
                      Prepare bill
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}
