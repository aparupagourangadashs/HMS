import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { Card, EmptyState, PageHeader, SearchForm } from "@/components/ui";
import { ActionForm, Field, SelectField } from "@/components/form";
import { GENDER_LABELS, options, ROLE_LABELS } from "@/lib/labels";
import { formatDate } from "@/lib/dates";
import { saveUser } from "../actions";
import { FormActions, MasterGrid, RowActions, StatusBadge } from "../shared";

export const metadata: Metadata = { title: "Staff users" };

export default async function UsersPage({ searchParams }: PageProps<"/masters/users">) {
  const me = await requirePage("masters");
  const { edit, q } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const users = await prisma.user.findMany({
    where: query ? { OR: [{ name: { contains: query } }, { username: { contains: query } }, { email: { contains: query } }] } : undefined,
    orderBy: [{ active: "desc" }, { name: "asc" }],
    select: { id: true, name: true, username: true, email: true, gender: true, role: true, active: true, createdAt: true },
  });
  const editing = users.find((u) => u.id === Number(edit));

  return (
    <>
      <PageHeader
        title="Staff users"
        description="Accounts for staff who use the system. Passwords are stored as one-way hashes and are never shown."
      />
      <MasterGrid
        form={
          <Card title={editing ? `Edit ${editing.username}` : "Add user"}>
            <ActionForm key={editing?.id ?? "new"} action={saveUser} className="space-y-4" resetOnSuccess={!editing}>
              {editing && <input type="hidden" name="id" value={editing.id} />}
              <Field name="name" label="Full name" defaultValue={editing?.name} />
              {!editing && <Field name="username" label="Username" autoComplete="off" hint="Lowercase; can't be changed later." />}
              <Field name="email" label="Email address" type="email" autoComplete="email" defaultValue={editing?.email ?? ""} hint="Used only for password reset links." />
              <div className="grid grid-cols-2 gap-3">
                <SelectField name="gender" label="Gender" options={options(GENDER_LABELS)} defaultValue={editing?.gender ?? ""} placeholder="Not specified" />
                <SelectField name="role" label="Role" options={options(ROLE_LABELS)} defaultValue={editing?.role} />
              </div>
              <Field
                name="password"
                label={editing ? "Reset password (optional)" : "Initial password"}
                type="password"
                autoComplete="new-password"
                hint={editing ? "Leave blank to keep the current password. Resetting signs the user out." : "At least 10 characters. Ask the user to change it after signing in."}
              />
              <FormActions editing={!!editing} cancelHref="/masters/users" label="Add user" />
            </ActionForm>
          </Card>
        }
        list={
          <Card title={`Users (${users.length})`} actions={<SearchForm placeholder="Name, username, or email" defaultValue={query} />} flush>
            {users.length === 0 ? (
              <EmptyState title="No users match your search" />
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Username</th>
                    <th>Email</th>
                    <th>Gender</th>
                    <th>Role</th>
                    <th>Created</th>
                    <th>Status</th>
                    <th className="sr-only">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="font-medium">
                        {u.name} {u.id === me.id && <span className="text-xs text-muted">(you)</span>}
                      </td>
                      <td>{u.username}</td>
                      <td>{u.email ?? "—"}</td>
                      <td>{u.gender ? GENDER_LABELS[u.gender] : "—"}</td>
                      <td>{ROLE_LABELS[u.role]}</td>
                      <td>{formatDate(u.createdAt)}</td>
                      <td>
                        <StatusBadge active={u.active} />
                      </td>
                      <td>
                        <RowActions entity="user" id={u.id} active={u.active} editHref={`?edit=${u.id}`} />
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
