import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { ActionForm, Field, SelectField } from "@/components/form";
import { formatMoney, toPaise } from "@/lib/money";
import { saveRoom, saveRoomCategory, saveRoomType } from "../actions";
import { FormActions, RowActions, StatusBadge } from "../shared";

export const metadata: Metadata = { title: "Rooms and beds" };

export default async function RoomsPage({ searchParams }: PageProps<"/masters/rooms">) {
  await requirePage("masters");
  const { editType, editCategory, editRoom } = await searchParams;
  const [types, categories, rooms] = await Promise.all([
    prisma.roomType.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { categories: true } } } }),
    prisma.roomCategory.findMany({ orderBy: [{ roomType: { name: "asc" } }, { name: "asc" }], include: { roomType: true, _count: { select: { rooms: true } } } }),
    prisma.room.findMany({ orderBy: { number: "asc" }, include: { category: { include: { roomType: true } } } }),
  ]);
  const type = types.find((t) => t.id === Number(editType));
  const category = categories.find((c) => c.id === Number(editCategory));
  const room = rooms.find((r) => r.id === Number(editRoom));

  const typeOptions = types.filter((t) => t.active || t.id === category?.roomTypeId).map((t) => ({ value: t.id, label: t.name }));
  const categoryOptions = categories
    .filter((c) => (c.active && c.roomType.active) || c.id === room?.categoryId)
    .map((c) => ({ value: c.id, label: `${c.roomType.name} › ${c.name}` }));

  return (
    <>
      <PageHeader
        title="Rooms and beds"
        description="Set up room types, categories within each type, and the individual rooms or beds with their daily charge."
      />
      <div className="grid items-start gap-6 md:grid-cols-2 xl:grid-cols-3">
        <Card title={type ? "Edit room type" : "Add room type"} description="For example: private room, general ward, critical care.">
          <ActionForm key={type?.id ?? "new"} action={saveRoomType} className="space-y-3" resetOnSuccess={!type}>
            {type && <input type="hidden" name="id" value={type.id} />}
            <Field name="name" label="Room type" defaultValue={type?.name} maxLength={60} />
            <FormActions editing={!!type} cancelHref="/masters/rooms" label="Add room type" />
          </ActionForm>
        </Card>
        <Card title={category ? "Edit category" : "Add category"} description="For example: AC, non-AC, male ward.">
          <ActionForm key={category?.id ?? "new"} action={saveRoomCategory} className="space-y-3" resetOnSuccess={!category}>
            {category && <input type="hidden" name="id" value={category.id} />}
            <SelectField name="roomTypeId" label="Room type" options={typeOptions} defaultValue={category?.roomTypeId} />
            <Field name="name" label="Category" defaultValue={category?.name} maxLength={60} />
            <FormActions editing={!!category} cancelHref="/masters/rooms" label="Add category" />
          </ActionForm>
        </Card>
        <Card title={room ? "Edit room or bed" : "Add room or bed"} description="Each bed can hold one admitted patient.">
          <ActionForm key={room?.id ?? "new"} action={saveRoom} className="space-y-3" resetOnSuccess={!room}>
            {room && <input type="hidden" name="id" value={room.id} />}
            <SelectField name="categoryId" label="Type and category" options={categoryOptions} defaultValue={room?.categoryId} />
            <div className="grid grid-cols-2 gap-3">
              <Field name="number" label="Room / bed no." defaultValue={room?.number} maxLength={20} />
              <Field name="dailyCharge" label="Charge per day (₹)" inputMode="decimal" defaultValue={room ? String(room.dailyCharge) : ""} />
            </div>
            <FormActions editing={!!room} cancelHref="/masters/rooms" label="Add room" />
          </ActionForm>
        </Card>
      </div>

      <div className="mt-6 grid items-start gap-6 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,2fr)]">
        <Card title="Room types" flush>
          {types.length === 0 ? (
            <EmptyState title="No room types" />
          ) : (
            <table className="table">
              <tbody>
                {types.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <p className="font-medium">{t.name}</p>
                      <p className="text-xs text-muted">{t._count.categories} categories</p>
                    </td>
                    <td>
                      <StatusBadge active={t.active} />
                    </td>
                    <td>
                      <RowActions entity="roomType" id={t.id} active={t.active} editHref={`?editType=${t.id}`} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card title="Categories" flush>
          {categories.length === 0 ? (
            <EmptyState title="No categories" />
          ) : (
            <table className="table">
              <tbody>
                {categories.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <p className="font-medium">{c.name}</p>
                      <p className="text-xs text-muted">
                        {c.roomType.name} · {c._count.rooms} rooms
                      </p>
                    </td>
                    <td>
                      <StatusBadge active={c.active} />
                    </td>
                    <td>
                      <RowActions entity="roomCategory" id={c.id} active={c.active} editHref={`?editCategory=${c.id}`} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card title={`Rooms and beds (${rooms.length})`} flush>
          {rooms.length === 0 ? (
            <EmptyState title="No rooms" />
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>No.</th>
                  <th>Type › Category</th>
                  <th className="num">Per day</th>
                  <th>Occupancy</th>
                  <th>Status</th>
                  <th className="sr-only">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rooms.map((r) => (
                  <tr key={r.id}>
                    <td className="font-medium">{r.number}</td>
                    <td>
                      {r.category.roomType.name} › {r.category.name}
                    </td>
                    <td className="num">{formatMoney(toPaise(r.dailyCharge))}</td>
                    <td>{r.occupiedByAdmissionId ? <Badge tone="warning">Occupied</Badge> : <Badge>Free</Badge>}</td>
                    <td>
                      <StatusBadge active={r.active} />
                    </td>
                    <td>
                      <RowActions entity="room" id={r.id} active={r.active} editHref={`?editRoom=${r.id}`} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </>
  );
}
