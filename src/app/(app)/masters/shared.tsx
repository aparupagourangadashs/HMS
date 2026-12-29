import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui";
import { RowAction, SubmitButton } from "@/components/form";
import { setActive } from "./actions";

export function MasterGrid({ form, list }: { form: ReactNode; list: ReactNode }) {
  return <div className="grid items-start gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">{form}{list}</div>;
}

export function StatusBadge({ active }: { active: boolean }) {
  return active ? <Badge tone="success">Active</Badge> : <Badge>Inactive</Badge>;
}

export function RowActions({
  entity,
  id,
  active,
  editHref,
}: {
  entity: string;
  id: number;
  active: boolean;
  editHref?: string;
}) {
  return (
    <div className="flex justify-end gap-2">
      {editHref && (
        <Link href={editHref} className="btn btn-sm" scroll={false}>
          Edit
        </Link>
      )}
      <RowAction
        action={setActive}
        fields={{ entity, id, active: active ? "false" : "true" }}
        label={active ? "Deactivate" : "Activate"}
        variant={active ? "danger" : "default"}
        confirm={active ? "Deactivate this entry? It will no longer be available for new records." : undefined}
      />
    </div>
  );
}

export function FormActions({ editing, cancelHref, label }: { editing: boolean; cancelHref: string; label: string }) {
  return (
    <div className="flex gap-2 pt-2">
      <SubmitButton>{editing ? "Save changes" : label}</SubmitButton>
      {editing && (
        <Link href={cancelHref} className="btn" scroll={false}>
          Cancel
        </Link>
      )}
    </div>
  );
}
