"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { Form, ok, runAction, UserError, type ActionState } from "@/lib/actions";
import { audit } from "@/lib/records";
import { toDecimalString } from "@/lib/money";
import { GENDER_LABELS, ROLE_LABELS } from "@/lib/labels";
import type { Gender, Role } from "@/generated/prisma/enums";

const GENDERS = Object.keys(GENDER_LABELS) as Gender[];
const ROLES = Object.keys(ROLE_LABELS) as Role[];

export async function saveDepartment(_s: ActionState, data: FormData): Promise<ActionState> {
  return runAction("masters", async (user) => {
    const form = new Form(data);
    const id = form.optionalInt("id");
    const name = form.text("name", "Department name", { required: true });
    form.check();
    const record = await prisma.$transaction(async (tx) => {
      const saved = id
        ? await tx.department.update({ where: { id }, data: { name } })
        : await tx.department.create({ data: { name } });
      await audit(tx, user.id, id ? "UPDATE" : "CREATE", "Department", saved.id, { name });
      return saved;
    });
    revalidatePath("/masters/departments");
    return ok(`${record.name} saved.`);
  });
}

export async function saveDoctor(_s: ActionState, data: FormData): Promise<ActionState> {
  return runAction("masters", async (user) => {
    const form = new Form(data);
    const id = form.optionalInt("id");
    const name = form.text("name", "Doctor name", { required: true });
    const departmentId = form.int("departmentId", "Department");
    const mobile = form.mobile("mobile", false) || null;
    const email = form.optional("email", "Email address", 254)?.toLowerCase() ?? null;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) form.errors.email = "Enter a valid email address.";
    const pan = form.optional("pan", "PAN", 10)?.toUpperCase() ?? null;
    if (pan && !/^[A-Z]{5}\d{4}[A-Z]$/.test(pan)) form.errors.pan = "Enter a valid 10-character PAN.";
    const specialization = form.optional("specialization", "Specialization");
    form.check();
    const values = { name, departmentId, mobile, email, pan, specialization };
    await prisma.$transaction(async (tx) => {
      const saved = id
        ? await tx.doctor.update({ where: { id }, data: values })
        : await tx.doctor.create({ data: values });
      await audit(tx, user.id, id ? "UPDATE" : "CREATE", "Doctor", saved.id, { name, departmentId });
    });
    revalidatePath("/masters/doctors");
    return ok(`${name} saved.`);
  });
}

export async function saveRoomType(_s: ActionState, data: FormData): Promise<ActionState> {
  return runAction("masters", async (user) => {
    const form = new Form(data);
    const id = form.optionalInt("id");
    const name = form.text("name", "Room type", { required: true, max: 60 });
    form.check();
    await prisma.$transaction(async (tx) => {
      const saved = id
        ? await tx.roomType.update({ where: { id }, data: { name } })
        : await tx.roomType.create({ data: { name } });
      await audit(tx, user.id, id ? "UPDATE" : "CREATE", "RoomType", saved.id, { name });
    });
    revalidatePath("/masters/rooms");
    return ok(`Room type ${name} saved.`);
  });
}

export async function saveRoomCategory(_s: ActionState, data: FormData): Promise<ActionState> {
  return runAction("masters", async (user) => {
    const form = new Form(data);
    const id = form.optionalInt("id");
    const roomTypeId = form.int("roomTypeId", "Room type");
    const name = form.text("name", "Category", { required: true, max: 60 });
    form.check();
    await prisma.$transaction(async (tx) => {
      const saved = id
        ? await tx.roomCategory.update({ where: { id }, data: { roomTypeId, name } })
        : await tx.roomCategory.create({ data: { roomTypeId, name } });
      await audit(tx, user.id, id ? "UPDATE" : "CREATE", "RoomCategory", saved.id, { roomTypeId, name });
    });
    revalidatePath("/masters/rooms");
    return ok(`Category ${name} saved.`);
  });
}

export async function saveRoom(_s: ActionState, data: FormData): Promise<ActionState> {
  return runAction("masters", async (user) => {
    const form = new Form(data);
    const id = form.optionalInt("id");
    const categoryId = form.int("categoryId", "Category");
    const number = form.text("number", "Room or bed number", { required: true, max: 20 });
    const dailyCharge = form.amount("dailyCharge", "Daily charge", { positive: true });
    form.check();
    const values = { categoryId, number, dailyCharge: toDecimalString(dailyCharge) };
    await prisma.$transaction(async (tx) => {
      const saved = id
        ? await tx.room.update({ where: { id }, data: values })
        : await tx.room.create({ data: values });
      await audit(tx, user.id, id ? "UPDATE" : "CREATE", "Room", saved.id, values);
    });
    revalidatePath("/masters/rooms");
    return ok(`Room ${number} saved.`);
  });
}

export async function saveTest(_s: ActionState, data: FormData): Promise<ActionState> {
  return runAction("masters", async (user) => {
    const form = new Form(data);
    const id = form.optionalInt("id");
    const departmentId = form.int("departmentId", "Department");
    const name = form.text("name", "Test name", { required: true });
    const amount = form.amount("amount", "Amount", { positive: true });
    const unit = form.optional("unit", "Unit", 40);
    const normalValue = form.optional("normalValue", "Normal value");
    form.check();
    const values = { departmentId, name, amount: toDecimalString(amount), unit, normalValue };
    await prisma.$transaction(async (tx) => {
      const saved = id
        ? await tx.test.update({ where: { id }, data: values })
        : await tx.test.create({ data: values });
      await audit(tx, user.id, id ? "UPDATE" : "CREATE", "Test", saved.id, values);
    });
    revalidatePath("/masters/tests");
    return ok(`${name} saved.`);
  });
}

export async function saveDrug(_s: ActionState, data: FormData): Promise<ActionState> {
  return runAction("masters", async (user) => {
    const form = new Form(data);
    const id = form.optionalInt("id");
    const values = {
      name: form.text("name", "Drug name", { required: true }),
      route: form.optional("route", "Route", 60),
      dosage: form.optional("dosage", "Dosage", 60),
      frequency: form.optional("frequency", "Frequency", 60),
      duration: form.optional("duration", "Duration", 60),
      instruction: form.optional("instruction", "Instruction", 255),
    };
    form.check();
    await prisma.$transaction(async (tx) => {
      const saved = id
        ? await tx.drug.update({ where: { id }, data: values })
        : await tx.drug.create({ data: values });
      await audit(tx, user.id, id ? "UPDATE" : "CREATE", "Drug", saved.id, { name: values.name });
    });
    revalidatePath("/masters/drugs");
    return ok(`${values.name} saved.`);
  });
}

export async function saveUser(_s: ActionState, data: FormData): Promise<ActionState> {
  return runAction("masters", async (user) => {
    const form = new Form(data);
    const id = form.optionalInt("id");
    const name = form.text("name", "Name", { required: true });
    const username = form.text("username", "Username", { required: !id, max: 60 }).toLowerCase();
    const email = form.optional("email", "Email address", 254)?.toLowerCase() ?? null;
    if (!id && username && !/^[a-z0-9._-]{3,60}$/.test(username)) {
      form.errors.username = "Use 3–60 letters, numbers, dots, dashes or underscores.";
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      form.errors.email = "Enter a valid email address.";
    }
    const gender = form.optionalChoice("gender", GENDERS);
    const role = form.choice("role", "Role", ROLES);
    const password = String(data.get("password") ?? "");
    if ((!id || password) && password.length < 10) form.errors.password = "Use at least 10 characters.";
    form.check();

    if (id === user.id && role !== "ADMIN") {
      throw new UserError("You can't remove your own administrator role.");
    }
    const oldEmail = id ? (await prisma.user.findUnique({ where: { id }, select: { email: true } }))?.email : null;
    const passwordHash = password ? await bcrypt.hash(password, 12) : undefined;
    const emailChanged = Boolean(id && oldEmail !== email);
    await prisma.$transaction(async (tx) => {
      const saved = id
        ? await tx.user.update({
            where: { id },
            data: {
              name,
              email,
              gender,
              role,
              ...(passwordHash ? { passwordHash, sessionVersion: { increment: 1 } } : {}),
            },
          })
        : await tx.user.create({ data: { name, username, email, gender, role, passwordHash: passwordHash! } });
      if (id && (emailChanged || passwordHash)) {
        await tx.passwordResetToken.updateMany({
          where: { userId: saved.id },
          data: { usedAt: new Date() },
        });
      }
      await audit(tx, user.id, id ? "UPDATE" : "CREATE", "User", saved.id, {
        role,
        emailConfigured: Boolean(email),
        passwordReset: Boolean(id && passwordHash),
      });
    });
    revalidatePath("/masters/users");
    return ok(`${name} saved.`);
  });
}

const TOGGLEABLE = ["department", "doctor", "roomType", "roomCategory", "room", "test", "drug", "user"] as const;
type Toggleable = (typeof TOGGLEABLE)[number];

const PATHS: Record<Toggleable, string> = {
  department: "/masters/departments",
  doctor: "/masters/doctors",
  roomType: "/masters/rooms",
  roomCategory: "/masters/rooms",
  room: "/masters/rooms",
  test: "/masters/tests",
  drug: "/masters/drugs",
  user: "/masters/users",
};

/** Deactivated entries stay on historical records but can't be picked for new ones. */
export async function setActive(_s: ActionState, data: FormData): Promise<ActionState> {
  return runAction("masters", async (user) => {
    const form = new Form(data);
    const entity = form.choice("entity", "Record type", TOGGLEABLE);
    const id = form.int("id", "Record");
    const active = form.bool("active");
    form.check();

    if (entity === "user" && id === user.id && !active) throw new UserError("You can't deactivate your own account.");
    if (entity === "room" && !active) {
      const room = await prisma.room.findUnique({ where: { id } });
      if (room?.occupiedByAdmissionId) throw new UserError("This bed is occupied. Discharge or move the patient first.");
    }

    await prisma.$transaction(async (tx) => {
      // Each model has the same { id, active } shape; the cast keeps the switch short.
      const delegate = tx[entity] as unknown as {
        update(args: { where: { id: number }; data: Record<string, unknown> }): Promise<unknown>;
      };
      const extra = entity === "user" && !active ? { sessionVersion: { increment: 1 } } : {};
      await delegate.update({ where: { id }, data: { active, ...extra } });
      if (entity === "user" && !active) {
        await tx.passwordResetToken.updateMany({ where: { userId: id }, data: { usedAt: new Date() } });
      }
      await audit(tx, user.id, active ? "ACTIVATE" : "DEACTIVATE", entity, id);
    });
    revalidatePath(PATHS[entity]);
    return ok(active ? "Activated." : "Deactivated.");
  });
}
