import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { can, type Permission } from "@/lib/permissions";
import type { Role } from "@/generated/prisma/enums";

export type CurrentUser = { id: number; name: string; username: string; role: Role };

/** Reads the JWT session and confirms the user is still active and the session wasn't revoked. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = (await auth()) as { uid?: number; sv?: number } | null;
  if (!session?.uid) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.uid },
    select: { id: true, name: true, username: true, role: true, active: true, sessionVersion: true },
  });
  if (!user || !user.active || user.sessionVersion !== session.sv) return null;
  return { id: user.id, name: user.name, username: user.username, role: user.role };
});

/** For pages and layouts: redirects when signed out or not permitted. */
export async function requirePage(permission?: Permission): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?expired=1");
  if (permission && !can(user.role, permission)) redirect("/dashboard?denied=1");
  return user;
}
