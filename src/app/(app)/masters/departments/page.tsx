import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { ActionForm, Field } from "@/components/form";
import { saveDepartment } from "../actions";
import { FormActions, MasterGrid, RowActions, StatusBadge } from "../shared";

export const metadata: Metadata = { title: "Departments" };

export default async function DepartmentsPage({ searchParams }: PageProps<"/masters/departments">) {
  await requirePage("masters");
  const { edit } = await searchParams;
  const departments = await prisma.department.findMany({
    orderBy: [{ active: "desc" }, { name: "asc" }],
    include: { _count: { select: { doctors: true, tests: true } } },
  });
  const editing = departments.find((d) => d.id === Number(edit));

  return (
    <>
      <PageHeader title="Departments" description="Clinical and diagnostic departments used for doctors, tests and OP billing." />
      <MasterGrid
        form={
          <Card title={editing ? "Edit department" : "Add department"}>
            <ActionForm key={editing?.id ?? "new"} action={saveDepartment} className="space-y-4" resetOnSuccess={!editing}>
              {editing && <input type="hidden" name="id" value={editing.id} />}
              <Field name="name" label="Department name" defaultValue={editing?.name} required maxLength={120} />
              <FormActions editing={!!editing} cancelHref="/masters/departments" label="Add department" />
            </ActionForm>
          </Card>
        }
        list={
          <Card title={`Departments (${departments.length})`} flush>
            {departments.length === 0 ? (
              <EmptyState title="No departments yet">Add the first department using the form.</EmptyState>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th className="num">Doctors</th>
                    <th className="num">Tests</th>
                    <th>Status</th>
                    <th className="sr-only">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {departments.map((d) => (
                    <tr key={d.id}>
                      <td className="font-medium">{d.name}</td>
                      <td className="num">{d._count.doctors}</td>
                      <td className="num">{d._count.tests}</td>
                      <td>
                        <StatusBadge active={d.active} />
                      </td>
                      <td>
                        <RowActions entity="department" id={d.id} active={d.active} editHref={`?edit=${d.id}`} />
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
