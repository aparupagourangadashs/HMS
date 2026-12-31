import type { Role } from "@/generated/prisma/enums";

/**
 * Proposed role-to-action matrix. The reference system's per-role rules were not observable,
 * so confirm these with the hospital before go-live (see docs/hms-implementation-plan.md).
 */
export const PERMISSIONS = {
  dashboard: ["ADMIN", "ACCOUNTANT", "RECEPTIONIST", "PATHOLOGY"],
  masters: ["ADMIN"],
  patients: ["ADMIN", "RECEPTIONIST", "ACCOUNTANT"],
  admissionCancel: ["ADMIN"],
  advances: ["ADMIN", "RECEPTIONIST", "ACCOUNTANT"],
  opBilling: ["ADMIN", "RECEPTIONIST", "ACCOUNTANT", "PATHOLOGY"],
  opBillReturn: ["ADMIN"],
  discharge: ["ADMIN", "ACCOUNTANT"],
  finalBillModify: ["ADMIN"],
  reports: ["ADMIN", "ACCOUNTANT"],
  campaigns: ["ADMIN", "RECEPTIONIST"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly Role[]).includes(role);
}

export type NavIcon =
  | "dashboard"
  | "masters"
  | "patients"
  | "advances"
  | "billing"
  | "discharge"
  | "reports"
  | "campaigns";

export type NavSection = {
  title: string;
  icon: NavIcon;
  permission: Permission;
  links: { href: string; label: string }[];
};

export const NAV: NavSection[] = [
  {
    title: "Overview",
    icon: "dashboard",
    permission: "dashboard",
    links: [{ href: "/dashboard", label: "Dashboard" }],
  },
  {
    title: "Patients",
    icon: "patients",
    permission: "patients",
    links: [
      { href: "/patients/outpatients", label: "Outpatient registration" },
      { href: "/patients/inpatients", label: "Inpatient admission" },
    ],
  },
  {
    title: "Advances",
    icon: "advances",
    permission: "advances",
    links: [
      { href: "/advances", label: "Receive IP advance" },
      { href: "/advances/receipts", label: "Advance receipts" },
    ],
  },
  {
    title: "OP billing",
    icon: "billing",
    permission: "opBilling",
    links: [
      { href: "/billing/department", label: "Department bill" },
      { href: "/billing/consultations", label: "Doctor consultation" },
      { href: "/billing/bills", label: "Find OP bills" },
    ],
  },
  {
    title: "Discharge",
    icon: "discharge",
    permission: "discharge",
    links: [
      { href: "/discharge", label: "Prepare final bill" },
      { href: "/discharge/bills", label: "Final bills" },
    ],
  },
  {
    title: "Reports",
    icon: "reports",
    permission: "reports",
    links: [{ href: "/reports", label: "All reports" }],
  },
  {
    title: "Communications",
    icon: "campaigns",
    permission: "campaigns",
    links: [{ href: "/campaigns", label: "Campaigns" }],
  },
  {
    title: "Masters",
    icon: "masters",
    permission: "masters",
    links: [
      { href: "/masters/departments", label: "Departments" },
      { href: "/masters/doctors", label: "Doctors" },
      { href: "/masters/rooms", label: "Rooms and beds" },
      { href: "/masters/tests", label: "Tests" },
      { href: "/masters/drugs", label: "Drugs" },
      { href: "/masters/users", label: "Staff users" },
    ],
  },
];
