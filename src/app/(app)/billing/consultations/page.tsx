import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { dayRange, formatDateTime } from "@/lib/dates";
import { formatMoney, sumPaise, toPaise } from "@/lib/money";
import { ageGender, patientSearchWhere } from "@/lib/patients";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { DateRangeFilter } from "@/components/filters";

export const metadata: Metadata = { title: "Doctor consultation" };

export default async function ConsultationsPage({ searchParams }: PageProps<"/billing/consultations">) {
  await requirePage("opBilling");
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const range = dayRange(params.from as string | undefined, params.to as string | undefined);
  const visits = await prisma.opVisit.findMany({
    where: query
      ? { OR: [{ opNo: { startsWith: query.toUpperCase() } }, { patient: patientSearchWhere(query) }] }
      : { visitAt: { gte: range.gte, lt: range.lt } },
    orderBy: { visitAt: "desc" },
    take: 300,
    include: { patient: true, doctor: true, department: true, consultations: { select: { net: true } } },
  });

  return (
    <>
      <PageHeader
        title="Doctor consultation"
        description="Collect consultation fees against an OP visit. A search term ignores the date range."
        actions={
          <Link className="btn" href="/patients/outpatients">
            Register OP visit
          </Link>
        }
      />
      <Card
        title={`OP visits (${visits.length})`}
        actions={<DateRangeFilter from={range.from} to={range.to} query={query} queryPlaceholder="OP no., UHID, name or mobile" />}
        flush
      >
        {visits.length === 0 ? (
          <EmptyState title="No OP visits found" />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>OP no.</th>
                <th>Patient</th>
                <th>Doctor</th>
                <th>Visit</th>
                <th className="text-right">Collected</th>
                <th className="sr-only">Action</th>
              </tr>
            </thead>
            <tbody>
              {visits.map((v) => (
                <tr key={v.id}>
                  <td className="font-mono text-xs">{v.opNo}</td>
                  <td>
                    <p className="font-medium">{v.patient.name}</p>
                    <p className="text-xs text-muted">
                      {v.patient.uhid} · {ageGender(v.patient.age, v.patient.gender)}
                    </p>
                  </td>
                  <td>
                    {v.doctor.name}
                    <p className="text-xs text-muted">{v.department.name}</p>
                  </td>
                  <td className="text-xs">{formatDateTime(v.visitAt)}</td>
                  <td className="text-right tabular-nums">
                    {formatMoney(sumPaise(v.consultations.map((c) => toPaise(c.net))))}
                    <p className="text-xs text-muted">{v.consultations.length} receipt(s)</p>
                  </td>
                  <td className="text-right">
                    <Link className="btn btn-primary btn-sm" href={`/billing/consultations/${v.id}`}>
                      Collect fee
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
