import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { Card, EmptyState, PageHeader, SearchForm } from "@/components/ui";
import { ActionForm, Field } from "@/components/form";
import { saveDrug } from "../actions";
import { FormActions, MasterGrid, RowActions, StatusBadge } from "../shared";

export const metadata: Metadata = { title: "Drugs" };

export default async function DrugsPage({ searchParams }: PageProps<"/masters/drugs">) {
  await requirePage("masters");
  const { edit, q } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const drugs = await prisma.drug.findMany({
    where: query ? { name: { contains: query } } : undefined,
    orderBy: [{ active: "desc" }, { name: "asc" }],
    take: 500,
  });
  const editing = edit ? await prisma.drug.findUnique({ where: { id: Number(edit) } }) : null;

  return (
    <>
      <PageHeader title="Drugs" description="Drug catalogue with default route, dosage and instructions." />
      <MasterGrid
        form={
          <Card title={editing ? "Edit drug" : "Add drug"}>
            <ActionForm key={editing?.id ?? "new"} action={saveDrug} className="space-y-4" resetOnSuccess={!editing}>
              {editing && <input type="hidden" name="id" value={editing.id} />}
              <Field name="name" label="Drug name" defaultValue={editing?.name} />
              <div className="grid grid-cols-2 gap-3">
                <Field name="route" label="Route" defaultValue={editing?.route ?? ""} hint="e.g. Oral" />
                <Field name="dosage" label="Dosage" defaultValue={editing?.dosage ?? ""} hint="e.g. 500 mg" />
                <Field name="frequency" label="Frequency" defaultValue={editing?.frequency ?? ""} hint="e.g. 1-0-1" />
                <Field name="duration" label="Duration" defaultValue={editing?.duration ?? ""} hint="e.g. 5 days" />
              </div>
              <Field name="instruction" label="Instruction" defaultValue={editing?.instruction ?? ""} hint="e.g. After food" />
              <FormActions editing={!!editing} cancelHref="/masters/drugs" label="Add drug" />
            </ActionForm>
          </Card>
        }
        list={
          <Card title={`Drugs (${drugs.length})`} actions={<SearchForm placeholder="Drug name" defaultValue={query} />} flush>
            {drugs.length === 0 ? (
              <EmptyState title={query ? "No drugs match your search" : "No drugs yet"} />
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Drug</th>
                    <th>Route</th>
                    <th>Dosage</th>
                    <th>Frequency</th>
                    <th>Duration</th>
                    <th>Instruction</th>
                    <th>Status</th>
                    <th className="sr-only">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {drugs.map((d) => (
                    <tr key={d.id}>
                      <td className="font-medium">{d.name}</td>
                      <td>{d.route ?? "—"}</td>
                      <td>{d.dosage ?? "—"}</td>
                      <td>{d.frequency ?? "—"}</td>
                      <td>{d.duration ?? "—"}</td>
                      <td>{d.instruction ?? "—"}</td>
                      <td>
                        <StatusBadge active={d.active} />
                      </td>
                      <td>
                        <RowActions entity="drug" id={d.id} active={d.active} editHref={`?edit=${d.id}`} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        }
      />
    </>
  );
}
