import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { Card, EmptyState, PageHeader, SearchForm } from "@/components/ui";
import { ActionForm, Field, SelectField } from "@/components/form";
import { formatMoney, toPaise } from "@/lib/money";
import { saveTest } from "../actions";
import { FormActions, MasterGrid, RowActions, StatusBadge } from "../shared";

export const metadata: Metadata = { title: "Tests" };

export default async function TestsPage({ searchParams }: PageProps<"/masters/tests">) {
  await requirePage("masters");
  const { edit, q } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const [tests, departments] = await Promise.all([
    prisma.test.findMany({
      where: query ? { OR: [{ name: { contains: query } }, { department: { name: { contains: query } } }] } : undefined,
      orderBy: [{ department: { name: "asc" } }, { name: "asc" }],
      include: { department: true },
      take: 500,
    }),
    prisma.department.findMany({ orderBy: { name: "asc" } }),
  ]);
  const editing = edit ? await prisma.test.findUnique({ where: { id: Number(edit) } }) : null;
  const deptOptions = departments
    .filter((d) => d.active || d.id === editing?.departmentId)
    .map((d) => ({ value: d.id, label: d.name }));

  return (
    <>
      <PageHeader title="Tests" description="Investigations and services billed through the OP department bill." />
      <MasterGrid
        form={
          <Card title={editing ? "Edit test" : "Add test"}>
            <ActionForm key={editing?.id ?? "new"} action={saveTest} className="space-y-4" resetOnSuccess={!editing}>
              {editing && <input type="hidden" name="id" value={editing.id} />}
              <SelectField name="departmentId" label="Department" options={deptOptions} defaultValue={editing?.departmentId} />
              <Field name="name" label="Test name" defaultValue={editing?.name} />
              <Field name="amount" label="Amount (₹)" inputMode="decimal" defaultValue={editing ? String(editing.amount) : ""} />
              <div className="grid grid-cols-2 gap-3">
                <Field name="unit" label="Unit" defaultValue={editing?.unit ?? ""} hint="e.g. mg/dL" />
                <Field name="normalValue" label="Normal range" defaultValue={editing?.normalValue ?? ""} />
              </div>
              <FormActions editing={!!editing} cancelHref="/masters/tests" label="Add test" />
            </ActionForm>
          </Card>
        }
        list={
          <Card title={`Tests (${tests.length})`} actions={<SearchForm placeholder="Test or department" defaultValue={query} />} flush>
            {tests.length === 0 ? (
              <EmptyState title={query ? "No tests match your search" : "No tests yet"} />
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Department</th>
                    <th>Test</th>
                    <th>Unit</th>
                    <th>Normal range</th>
                    <th className="num">Amount</th>
                    <th>Status</th>
                    <th className="sr-only">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {tests.map((t) => (
                    <tr key={t.id}>
                      <td>{t.department.name}</td>
                      <td className="font-medium">{t.name}</td>
                      <td>{t.unit ?? "—"}</td>
                      <td>{t.normalValue ?? "—"}</td>
                      <td className="num">{formatMoney(toPaise(t.amount))}</td>
                      <td>
                        <StatusBadge active={t.active} />
                      </td>
                      <td>
                        <RowActions entity="test" id={t.id} active={t.active} editHref={`?edit=${t.id}`} />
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
