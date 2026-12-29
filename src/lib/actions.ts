import { unstable_rethrow } from "next/navigation";
import { getCurrentUser, type CurrentUser } from "@/lib/session";
import { can, type Permission } from "@/lib/permissions";
import { parseAmount, type Paise } from "@/lib/money";

export type ActionState = {
  ok: boolean;
  message: string;
  errors?: Record<string, string>;
  /** Changes on every response so clients can react to repeated identical results. */
  at?: number;
} | null;

/** An error whose message is safe to show to staff. */
export class UserError extends Error {
  constructor(message: string, public errors?: Record<string, string>) {
    super(message);
  }
}

export function ok(message: string): ActionState {
  return { ok: true, message, at: Date.now() };
}

/** Runs a server action body with an authorization check and consistent error handling. */
export async function runAction(
  permission: Permission | null,
  body: (user: CurrentUser) => Promise<ActionState>,
): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Your session has ended. Sign in again.", at: Date.now() };
  if (permission && !can(user.role, permission)) {
    return { ok: false, message: "You don't have permission to do this.", at: Date.now() };
  }
  try {
    return await body(user);
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof UserError) {
      return { ok: false, message: error.message, errors: error.errors, at: Date.now() };
    }
    if (isUniqueViolation(error)) {
      return { ok: false, message: "A record with these details already exists.", at: Date.now() };
    }
    console.error("Action failed", error);
    return { ok: false, message: "Something went wrong. Try again.", at: Date.now() };
  }
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === "P2002";
}

/** Small helpers for reading FormData with validation. */
export class Form {
  readonly errors: Record<string, string> = {};
  constructor(private data: FormData) {}

  text(name: string, label: string, opts: { required?: boolean; max?: number } = {}): string {
    const value = String(this.data.get(name) ?? "").trim();
    const max = opts.max ?? 120;
    if (opts.required && !value) this.errors[name] = `Enter ${label.toLowerCase()}.`;
    else if (value.length > max) this.errors[name] = `${label} must be ${max} characters or fewer.`;
    return value;
  }

  optional(name: string, label: string, max = 120): string | null {
    return this.text(name, label, { max }) || null;
  }

  int(name: string, label: string, opts: { min?: number; max?: number } = {}): number {
    const raw = String(this.data.get(name) ?? "").trim();
    const value = Number(raw);
    if (!raw || !Number.isInteger(value)) {
      this.errors[name] = `Select or enter ${label.toLowerCase()}.`;
      return 0;
    }
    if ((opts.min !== undefined && value < opts.min) || (opts.max !== undefined && value > opts.max)) {
      this.errors[name] = `${label} must be between ${opts.min} and ${opts.max}.`;
    }
    return value;
  }

  optionalInt(name: string): number | null {
    const raw = String(this.data.get(name) ?? "").trim();
    const value = Number(raw);
    return raw && Number.isInteger(value) ? value : null;
  }

  amount(name: string, label: string, opts: { positive?: boolean } = {}): Paise {
    const raw = String(this.data.get(name) ?? "").trim() || "0";
    const value = parseAmount(raw);
    if (value === null) {
      this.errors[name] = `${label} must be a number with up to 2 decimal places.`;
      return 0;
    }
    if (opts.positive && value <= 0) this.errors[name] = `${label} must be more than zero.`;
    return value;
  }

  choice<T extends string>(name: string, label: string, allowed: readonly T[]): T {
    const value = String(this.data.get(name) ?? "") as T;
    if (!allowed.includes(value)) this.errors[name] = `Select ${label.toLowerCase()}.`;
    return value;
  }

  optionalChoice<T extends string>(name: string, allowed: readonly T[]): T | null {
    const value = String(this.data.get(name) ?? "") as T;
    return allowed.includes(value) ? value : null;
  }

  dateTime(name: string, label: string): Date {
    const raw = String(this.data.get(name) ?? "");
    const value = new Date(raw);
    if (!raw || Number.isNaN(value.getTime())) {
      this.errors[name] = `Enter a valid ${label.toLowerCase()}.`;
      return new Date(0);
    }
    return value;
  }

  bool(name: string): boolean {
    return this.data.get(name) === "on" || this.data.get(name) === "true";
  }

  mobile(name: string, required = true): string {
    const value = String(this.data.get(name) ?? "").replace(/\s+/g, "");
    if (!value && !required) return "";
    if (!/^[6-9]\d{9}$/.test(value)) this.errors[name] = "Enter a 10-digit mobile number.";
    return value;
  }

  /** Throws a UserError with every field error collected so far. */
  check(): void {
    if (Object.keys(this.errors).length) {
      throw new UserError("Check the highlighted fields.", this.errors);
    }
  }
}
