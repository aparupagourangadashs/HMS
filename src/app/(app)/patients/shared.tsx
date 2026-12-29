import Link from "next/link";
import { UserCheck, X } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { searchPatients, ageGender } from "@/lib/patients";
import { formatDate } from "@/lib/dates";
import { guardianLabel } from "@/lib/labels";
import { Badge, SearchForm } from "@/components/ui";

export async function loadSelectedPatient(id: string | string[] | undefined) {
  const patientId = Number(typeof id === "string" ? id : NaN);
  if (!Number.isInteger(patientId)) return null;
  return prisma.patient.findUnique({ where: { id: patientId } });
}

export type SelectedPatient = NonNullable<Awaited<ReturnType<typeof loadSelectedPatient>>>;

/** Lets staff find a returning patient so the same UHID is reused instead of a duplicate record. */
export async function ReturningPatientPicker({
  basePath,
  query,
  selected,
}: {
  basePath: string;
  query: string;
  selected: SelectedPatient | null;
}) {
  if (selected) {
    return (
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-accent/40 bg-accent-soft px-4 py-3 text-sm">
        <div className="flex gap-3">
          <UserCheck className="mt-0.5 size-5 text-accent-strong" aria-hidden />
          <div>
            <p className="font-semibold">
              {selected.name} <span className="font-normal text-muted">· UHID {selected.uhid}</span>
            </p>
            <p className="text-muted">
              {ageGender(selected.age, selected.gender)} · {selected.mobile}
              {guardianLabel(selected) ? ` · ${guardianLabel(selected)}` : ""}
            </p>
          </div>
        </div>
        <Link href={basePath} className="btn btn-sm" scroll={false}>
          <X className="size-4" aria-hidden />
          New patient instead
        </Link>
      </div>
    );
  }

  const results = await searchPatients(query);
  return (
    <div className="space-y-2">
      <SearchForm placeholder="Returning patient? Search UHID, mobile or name" defaultValue={query} />
      {query.length >= 2 && (
        <div className="max-h-64 overflow-auto rounded-md border border-border">
          {results.length === 0 ? (
            <p className="px-3 py-2 text-sm text-muted">No existing patient found. Fill in the form to register a new one.</p>
          ) : (
            <table className="table">
              <tbody>
                {results.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <p className="font-medium">{p.name}</p>
                      <p className="text-xs text-muted">
                        {p.uhid} · {ageGender(p.age, p.gender)} · {p.mobile}
                      </p>
                    </td>
                    <td className="text-xs text-muted">
                      {p.admissions[0] ? (
                        <Badge tone="warning">Admitted {p.admissions[0].ipNo}</Badge>
                      ) : p.opVisits[0] ? (
                        `Last visit ${formatDate(p.opVisits[0].visitAt)}`
                      ) : null}
                    </td>
                    <td className="text-right">
                      <Link href={`${basePath}?patient=${p.id}`} className="btn btn-sm" scroll={false}>
                        Select
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
