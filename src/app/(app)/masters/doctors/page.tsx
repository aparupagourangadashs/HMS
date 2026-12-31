import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { Card, EmptyState, PageHeader, SearchForm } from "@/components/ui";
import { ActionForm, Field, SelectField } from "@/components/form";
import { saveDoctor } from "../actions";
import { FormActions, MasterGrid, RowActions, StatusBadge } from "../shared";

export const metadata: Metadata = { title: "Doctors" };

export default async function DoctorsPage({ searchParams }: PageProps<"/masters/doctors">) {
  await requirePage("masters");
  const { edit, q } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const [doctors, departments] = await Promise.all([
    prisma.doctor.findMany({
      where: query
        ? { OR: [{ name: { contains: query } }, { specialization: { contains: query } }, { department: { name: { contains: query } } }] }
        : undefined,
      orderBy: [{ active: "desc" }, { name: "asc" }],
      include: { department: true },
    }),
    prisma.department.findMany({ orderBy: { name: "asc" } }),
  ]);
  const editing = edit ? await prisma.doctor.findUnique({ where: { id: Number(edit) } }) : null;
  const deptOptions = departments
    .filter((d) => d.active || d.id === editing?.departmentId)
    .map((d) => ({ value: d.id, label: d.name }));

  return (
    <>
      <PageHeader title="Doctors" description="Consulting doctors, their department and specialization." />
      <MasterGrid
        form={
          <Card title={editing ? "Edit doctor" : "Add doctor"}>
            <ActionForm key={editing?.id ?? "new"} action={saveDoctor} className="space-y-4" resetOnSuccess={!editing}>
              {editing && <input type="hidden" name="id" value={editing.id} />}
              <Field name="name" label="Doctor name" defaultValue={editing?.name} required />
              <SelectField name="departmentId" label="Department" options={deptOptions} defaultValue={editing?.departmentId} required />
              <Field name="specialization" label="Specialization" defaultValue={editing?.specialization ?? ""} />
              <Field name="email" label="Email (optional)" type="email" maxLength={254} defaultValue={editing?.email ?? ""} />
              <div className="grid grid-cols-2 gap-3">
                <Field name="mobile" label="Mobile (optional)" inputMode="numeric" maxLength={10} defaultValue={editing?.mobile ?? ""} />
                <Field name="pan" label="PAN (optional)" maxLength={10} defaultValue={editing?.pan ?? ""} className="input uppercase" />
              </div>
              <FormActions editing={!!editing} cancelHref="/masters/doctors" label="Add doctor" />
            </ActionForm>
          </Card>
        }
        list={
          <Card title={`Doctors (${doctors.length})`} actions={<SearchForm placeholder="Name, department or specialization" defaultValue={query} />} flush>
            {doctors.length === 0 ? (
              <EmptyState title={query ? "No doctors match your search" : "No doctors yet"} />
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Department</th>
                    <th>Specialization</th>
                    <th>Mobile</th>
                    <th>PAN</th>
                    <th>Status</th>
                    <th className="sr-only">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {doctors.map((d) => (
                    <tr key={d.id}>
                      <td className="font-medium">{d.name}</td>
                      <td>{d.department.name}</td>
                      <td>{d.specialization ?? "—"}</td>
                      <td>{d.mobile ?? "—"}</td>
                      <td>{d.pan ?? "—"}</td>
                      <td>
                        <StatusBadge active={d.active} />
                      </td>
                      <td>
                        <RowActions entity="doctor" id={d.id} active={d.active} editHref={`?edit=${d.id}`} />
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
