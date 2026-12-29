import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { formatDateTime } from "@/lib/dates";
import { formatMoney, toPaise } from "@/lib/money";
import { ageGender, patientSearchWhere } from "@/lib/patients";
import { Card, EmptyState, PageHeader, SearchForm } from "@/components/ui";

export const metadata: Metadata = { title: "Receive IP advance" };

export default async function AdvancesPage({ searchParams }: PageProps<"/advances">) {
  await requirePage("advances");
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const admissions = await prisma.ipAdmission.findMany({
    where: {
      status: "ADMITTED",
      ...(query ? { OR: [{ ipNo: { startsWith: query.toUpperCase() } }, { patient: patientSearchWhere(query) }] } : {}),
    },
    orderBy: { admittedAt: "desc" },
    include: { patient: true, room: true, doctor: true },
  });
  const totals = await prisma.advance.groupBy({
    by: ["admissionId"],
    where: { admissionId: { in: admissions.map((a) => a.id) } },
    _sum: { amount: true },
    _count: true,
  });
  const byAdmission = new Map(totals.map((t) => [t.admissionId, t]));

  return (
    <>
      <PageHeader
        title="Receive IP advance"
        description="Pick an admitted patient to record an advance payment. Advances are adjusted against the final bill at discharge."
        actions={
          <Link href="/advances/receipts" className="btn">
            View receipts
          </Link>
        }
      />
      <Card title={`Admitted patients (${admissions.length})`} actions={<SearchForm placeholder="IP no., UHID, name or mobile" defaultValue={query} />} flush>
        {admissions.length === 0 ? (
          <EmptyState title={query ? "No admitted patient matches" : "No patients are admitted"}>
            Admit patients from <Link className="link" href="/patients/inpatients">Inpatient admission</Link>.
          </EmptyState>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>IP no.</th>
                <th>Patient</th>
                <th>Doctor</th>
                <th>Bed</th>
                <th>Admitted</th>
                <th className="text-right">Advance received</th>
                <th className="sr-only">Action</th>
              </tr>
            </thead>
            <tbody>
              {admissions.map((a) => {
                const t = byAdmission.get(a.id);
                return (
                  <tr key={a.id}>
                    <td className="font-mono text-xs">{a.ipNo}</td>
                    <td>
                      <p className="font-medium">{a.patient.name}</p>
                      <p className="text-xs text-muted">
                        {a.patient.uhid} · {ageGender(a.patient.age, a.patient.gender)} · {a.patient.mobile}
                      </p>
                    </td>
                    <td>{a.doctor.name}</td>
                    <td>{a.room.number}</td>
                    <td className="text-xs">{formatDateTime(a.admittedAt)}</td>
                    <td className="text-right tabular-nums">
                      {formatMoney(t?._sum.amount ? toPaise(t._sum.amount) : 0)}
                      <p className="text-xs text-muted">{t?._count ?? 0} receipt(s)</p>
                    </td>
                    <td className="text-right">
                      <Link className="btn btn-primary btn-sm" href={`/advances/new/${a.id}`}>
                        Receive advance
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}
