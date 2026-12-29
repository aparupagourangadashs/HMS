import type { Metadata } from "next";
import Link from "next/link";
import { requirePage } from "@/lib/session";
import { searchPatients, ageGender } from "@/lib/patients";
import { formatDate } from "@/lib/dates";
import { Badge, Card, EmptyState, PageHeader, SearchForm } from "@/components/ui";

export const metadata: Metadata = { title: "Department bill" };

export default async function DepartmentBillSearchPage({ searchParams }: PageProps<"/billing/department">) {
  await requirePage("opBilling");
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const patients = await searchPatients(query, 30);

  return (
    <>
      <PageHeader
        title="Department bill"
        description="Bill laboratory, radiology and other department tests for a registered patient. Find the patient first."
      />
      <Card title="Find patient" actions={<SearchForm placeholder="UHID, mobile or name (min. 2 characters)" defaultValue={query} />} flush>
        {query.length < 2 ? (
          <EmptyState title="Search for a patient to start a bill">
            New patients must be registered in <Link className="link" href="/patients/outpatients">Outpatient registration</Link> first.
          </EmptyState>
        ) : patients.length === 0 ? (
          <EmptyState title="No patient found" />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>UHID</th>
                <th>Patient</th>
                <th>Mobile</th>
                <th>Last OP visit</th>
                <th className="sr-only">Action</th>
              </tr>
            </thead>
            <tbody>
              {patients.map((p) => (
                <tr key={p.id}>
                  <td className="font-mono text-xs">{p.uhid}</td>
                  <td>
                    <p className="font-medium">{p.name}</p>
                    <p className="text-xs text-muted">{ageGender(p.age, p.gender)}</p>
                  </td>
                  <td>{p.mobile}</td>
                  <td className="text-xs">
                    {p.opVisits[0] ? `${p.opVisits[0].opNo} · ${formatDate(p.opVisits[0].visitAt)}` : "—"}
                    {p.admissions[0] && (
                      <span className="ml-2">
                        <Badge tone="warning">Admitted</Badge>
                      </span>
                    )}
                  </td>
                  <td className="text-right">
                    <Link className="btn btn-primary btn-sm" href={`/billing/department/${p.id}`}>
                      New bill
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
