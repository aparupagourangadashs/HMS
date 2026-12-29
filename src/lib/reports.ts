import { prisma } from "@/lib/prisma";
import { dayRange } from "@/lib/dates";
import { billableDays } from "@/lib/billing";
import { toPaise, type Paise } from "@/lib/money";
import { GENDER_LABELS, PAYMENT_MODE_LABELS } from "@/lib/labels";
import { patientSearchWhere } from "@/lib/patients";
import type { PaymentMode } from "@/generated/prisma/enums";

export type FilterKey = "dates" | "doctor" | "department" | "mode" | "staff" | "q";
export type ColumnKind = "text" | "money" | "int" | "date" | "datetime";
export type Column = { key: string; label: string; kind?: ColumnKind; total?: boolean };
export type Cell = string | number | Date | null;
export type Row = Record<string, Cell>;

export type ReportFilters = {
  from: string;
  to: string;
  gte: Date;
  lt: Date;
  doctorId: number | null;
  departmentId: number | null;
  mode: PaymentMode | null;
  staffId: number | null;
  q: string;
};

export type ReportResult = {
  columns: Column[];
  rows: Row[];
  summary?: [string, Paise][];
  truncated?: boolean;
};

export type ReportDef = {
  slug: string;
  title: string;
  description: string;
  filters: FilterKey[];
  /** Label for the date filter, which differs by report. */
  dateLabel?: string;
  run: (f: ReportFilters) => Promise<ReportResult>;
};

const LIMIT = 5000;
const ageSex = (age: number, gender: keyof typeof GENDER_LABELS) => `${age} / ${GENDER_LABELS[gender].charAt(0)}`;
const byMode = (rows: { mode: PaymentMode; amount: Paise }[]): [string, Paise][] =>
  (Object.keys(PAYMENT_MODE_LABELS) as PaymentMode[]).map((m) => [
    PAYMENT_MODE_LABELS[m],
    rows.filter((r) => r.mode === m).reduce((t, r) => t + r.amount, 0),
  ]);
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function eachDay(f: ReportFilters): string[] {
  const days: string[] = [];
  for (let d = new Date(f.gte); d < f.lt; d.setDate(d.getDate() + 1)) days.push(dayKey(d));
  return days;
}

export function parseFilters(params: Record<string, string | string[] | undefined>): ReportFilters {
  const get = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : "");
  const int = (k: string) => {
    const n = Number(get(k));
    return get(k) && Number.isInteger(n) ? n : null;
  };
  const range = dayRange(get("from") || null, get("to") || null);
  // Cap ranges so a single request can't scan years of data.
  if (range.lt.getTime() - range.gte.getTime() > 400 * 86_400_000) {
    range.lt = new Date(range.gte);
    range.lt.setDate(range.lt.getDate() + 400);
  }
  const mode = get("mode") as PaymentMode;
  return {
    from: range.from,
    to: range.to,
    gte: range.gte,
    lt: range.lt,
    doctorId: int("doctor"),
    departmentId: int("department"),
    mode: Object.hasOwn(PAYMENT_MODE_LABELS, mode) ? mode : null,
    staffId: int("staff"),
    q: get("q").trim().slice(0, 60),
  };
}

export const REPORTS: ReportDef[] = [
  {
    slug: "op-department",
    title: "OP department-wise collection",
    description: "Department bill lines and consultation fees, with totals by payment mode. Returned bills are excluded.",
    filters: ["dates", "department", "mode", "staff"],
    async run(f) {
      const [items, consults] = await Promise.all([
        prisma.opBillItem.findMany({
          where: {
            departmentId: f.departmentId ?? undefined,
            bill: { status: "PAID", paidAt: { gte: f.gte, lt: f.lt }, mode: f.mode ?? undefined, createdById: f.staffId ?? undefined },
          },
          include: { department: true, bill: { include: { patient: true, createdBy: true } } },
          take: LIMIT,
        }),
        prisma.consultation.findMany({
          where: {
            paidAt: { gte: f.gte, lt: f.lt },
            mode: f.mode ?? undefined,
            createdById: f.staffId ?? undefined,
            doctor: f.departmentId ? { departmentId: f.departmentId } : undefined,
          },
          include: { doctor: { include: { department: true } }, opVisit: { include: { patient: true } }, createdBy: true },
          take: LIMIT,
        }),
      ]);
      const rows = [
        ...items.map((i) => ({
          date: i.bill.paidAt,
          no: i.bill.billNo,
          patient: i.bill.patient.name,
          uhid: i.bill.patient.uhid,
          department: i.department.name,
          particular: i.testName,
          mode: PAYMENT_MODE_LABELS[i.bill.mode],
          staff: i.bill.createdBy.name,
          amount: toPaise(i.amount),
          discount: toPaise(i.discount),
          net: toPaise(i.net),
          _mode: i.bill.mode,
        })),
        ...consults.map((c) => ({
          date: c.paidAt,
          no: c.receiptNo,
          patient: c.opVisit.patient.name,
          uhid: c.opVisit.patient.uhid,
          department: c.doctor.department.name,
          particular: `${c.head} — ${c.doctor.name}`,
          mode: PAYMENT_MODE_LABELS[c.mode],
          staff: c.createdBy.name,
          amount: toPaise(c.amount),
          discount: toPaise(c.discount),
          net: toPaise(c.net),
          _mode: c.mode,
        })),
      ].sort((a, b) => a.date.getTime() - b.date.getTime());
      return {
        columns: [
          { key: "date", label: "Date", kind: "datetime" },
          { key: "no", label: "Bill / receipt" },
          { key: "patient", label: "Patient" },
          { key: "uhid", label: "UHID" },
          { key: "department", label: "Department" },
          { key: "particular", label: "Particular" },
          { key: "mode", label: "Mode" },
          { key: "staff", label: "Billed by" },
          { key: "amount", label: "Amount", kind: "money", total: true },
          { key: "discount", label: "Discount", kind: "money", total: true },
          { key: "net", label: "Net", kind: "money", total: true },
        ],
        rows: rows.map((r) => {
          const { _mode, ...row } = r;
          void _mode;
          return row;
        }),
        summary: byMode(rows.map((r) => ({ mode: r._mode, amount: r.net }))),
        truncated: items.length === LIMIT || consults.length === LIMIT,
      };
    },
  },
  {
    slug: "daily-income",
    title: "Daily income summary",
    description: "All money received per day: OP bills, consultations, IP advances and final-bill settlements, less refunds.",
    filters: ["dates"],
    async run(f) {
      const range = { gte: f.gte, lt: f.lt };
      const [bills, consults, advances, finals] = await Promise.all([
        prisma.opBill.findMany({ where: { status: "PAID", paidAt: range }, select: { paidAt: true, net: true } }),
        prisma.consultation.findMany({ where: { paidAt: range }, select: { paidAt: true, net: true } }),
        prisma.advance.findMany({ where: { paidAt: range }, select: { paidAt: true, amount: true } }),
        prisma.finalBill.findMany({ where: { paidAt: range }, select: { paidAt: true, payable: true, refund: true } }),
      ]);
      const rows = eachDay(f).map((day) => {
        const on = <T extends { paidAt: Date }>(list: T[]) => list.filter((x) => dayKey(x.paidAt) === day);
        const op = on(bills).reduce((t, x) => t + toPaise(x.net), 0);
        const consult = on(consults).reduce((t, x) => t + toPaise(x.net), 0);
        const advance = on(advances).reduce((t, x) => t + toPaise(x.amount), 0);
        const settled = on(finals).reduce((t, x) => t + toPaise(x.payable), 0);
        const refund = on(finals).reduce((t, x) => t + toPaise(x.refund), 0);
        return { date: day, op, consult, advance, settled, refund, net: op + consult + advance + settled - refund };
      });
      return {
        columns: [
          { key: "date", label: "Date" },
          { key: "op", label: "OP department bills", kind: "money", total: true },
          { key: "consult", label: "Consultations", kind: "money", total: true },
          { key: "advance", label: "IP advances", kind: "money", total: true },
          { key: "settled", label: "Final bill collected", kind: "money", total: true },
          { key: "refund", label: "Refunds paid", kind: "money", total: true },
          { key: "net", label: "Net income", kind: "money", total: true },
        ],
        rows,
      };
    },
  },
  {
    slug: "day-collection",
    title: "Day-wise collection (DCR)",
    description: "Inpatient collection per day: advances received, final bills by discharge date and their adjustments.",
    filters: ["dates"],
    async run(f) {
      const range = { gte: f.gte, lt: f.lt };
      const [advances, finals] = await Promise.all([
        prisma.advance.findMany({ where: { paidAt: range }, select: { paidAt: true, amount: true } }),
        prisma.finalBill.findMany({ where: { dischargeAt: range } }),
      ]);
      const rows = eachDay(f).map((day) => {
        const bills = finals.filter((b) => dayKey(b.dischargeAt) === day);
        const sum = (pick: (b: (typeof finals)[number]) => { toString(): string }) => bills.reduce((t, b) => t + toPaise(pick(b)), 0);
        const gross = sum((b) => b.gross);
        const discount = sum((b) => b.discount);
        return {
          date: day,
          bills: bills.length,
          advanceReceived: advances.filter((a) => dayKey(a.paidAt) === day).reduce((t, a) => t + toPaise(a.amount), 0),
          advanceAdjusted: sum((b) => b.advance),
          charges: sum((b) => b.chargesTotal),
          doctor: sum((b) => b.doctorTotal),
          gross,
          discount,
          net: gross - discount,
          payable: sum((b) => b.payable),
          refund: sum((b) => b.refund),
        };
      });
      return {
        columns: [
          { key: "date", label: "Date" },
          { key: "bills", label: "Bills", kind: "int", total: true },
          { key: "advanceReceived", label: "Advance received", kind: "money", total: true },
          { key: "advanceAdjusted", label: "Advance adjusted", kind: "money", total: true },
          { key: "charges", label: "Hospital charges", kind: "money", total: true },
          { key: "doctor", label: "Doctor fees", kind: "money", total: true },
          { key: "gross", label: "Gross", kind: "money", total: true },
          { key: "discount", label: "Discount", kind: "money", total: true },
          { key: "net", label: "Net", kind: "money", total: true },
          { key: "payable", label: "Collected", kind: "money", total: true },
          { key: "refund", label: "Refunded", kind: "money", total: true },
        ],
        rows,
      };
    },
  },
  {
    slug: "room-chart",
    title: "Patient-wise room chart",
    description: "Room occupancy by patient for admissions in the period, including patients still admitted.",
    filters: ["dates", "q"],
    dateLabel: "Admitted between",
    async run(f) {
      const list = await prisma.ipAdmission.findMany({
        where: { admittedAt: { gte: f.gte, lt: f.lt }, patient: f.q ? patientSearchWhere(f.q) : undefined },
        include: { patient: true, doctor: true, room: { include: { category: { include: { roomType: true } } } } },
        orderBy: { admittedAt: "asc" },
        take: LIMIT,
      });
      const now = new Date();
      return {
        columns: [
          { key: "uhid", label: "UHID" },
          { key: "ipNo", label: "IP no." },
          { key: "name", label: "Name" },
          { key: "ageSex", label: "Age / sex" },
          { key: "admitted", label: "Admitted", kind: "datetime" },
          { key: "discharged", label: "Discharged", kind: "datetime" },
          { key: "doctor", label: "Doctor" },
          { key: "address", label: "Address" },
          { key: "room", label: "Room" },
          { key: "roomType", label: "Type / category" },
          { key: "days", label: "Days", kind: "int", total: true },
        ],
        rows: list.map((a) => ({
          uhid: a.patient.uhid,
          ipNo: a.ipNo,
          name: a.patient.name,
          ageSex: ageSex(a.patient.age, a.patient.gender),
          admitted: a.admittedAt,
          discharged: a.dischargedAt,
          doctor: a.doctor.name,
          address: a.patient.address,
          room: a.room.number,
          roomType: `${a.room.category.roomType.name} / ${a.room.category.name}`,
          days: billableDays(a.admittedAt, a.dischargedAt ?? now),
        })),
        truncated: list.length === LIMIT,
      };
    },
  },
  {
    slug: "ip-admissions",
    title: "IP admission-wise",
    description: "Admissions in the period with doctor, room and referral.",
    filters: ["dates", "doctor", "q"],
    dateLabel: "Admitted between",
    async run(f) {
      const list = await prisma.ipAdmission.findMany({
        where: {
          admittedAt: { gte: f.gte, lt: f.lt },
          doctorId: f.doctorId ?? undefined,
          patient: f.q ? patientSearchWhere(f.q) : undefined,
        },
        include: { patient: true, doctor: true, room: true },
        orderBy: { admittedAt: "asc" },
        take: LIMIT,
      });
      return {
        columns: [
          { key: "uhid", label: "UHID" },
          { key: "ipNo", label: "IP no." },
          { key: "name", label: "Name" },
          { key: "ageSex", label: "Age / sex" },
          { key: "mobile", label: "Mobile" },
          { key: "admitted", label: "Admitted", kind: "datetime" },
          { key: "doctor", label: "Doctor" },
          { key: "room", label: "Room" },
          { key: "referredBy", label: "Referred by" },
          { key: "status", label: "Status" },
        ],
        rows: list.map((a) => ({
          uhid: a.patient.uhid,
          ipNo: a.ipNo,
          name: a.patient.name,
          ageSex: ageSex(a.patient.age, a.patient.gender),
          mobile: a.patient.mobile,
          admitted: a.admittedAt,
          doctor: a.doctor.name,
          room: a.room.number,
          referredBy: a.referredBy,
          status: a.status === "ADMITTED" ? "Admitted" : "Discharged",
        })),
        truncated: list.length === LIMIT,
      };
    },
  },
  {
    slug: "op-to-ip",
    title: "OPD to IPD conversion",
    description: "OP visits in the period that were followed by an admission of the same patient (matched by UHID).",
    filters: ["dates", "department", "q"],
    dateLabel: "OP visit between",
    async run(f) {
      const visits = await prisma.opVisit.findMany({
        where: {
          visitAt: { gte: f.gte, lt: f.lt },
          departmentId: f.departmentId ?? undefined,
          patient: { ...(f.q ? patientSearchWhere(f.q) : {}), admissions: { some: {} } },
        },
        include: {
          department: true,
          doctor: true,
          patient: { include: { admissions: { include: { department: true, doctor: true }, orderBy: { admittedAt: "asc" } } } },
        },
        orderBy: { visitAt: "asc" },
        take: LIMIT,
      });
      const rows: Row[] = [];
      for (const v of visits) {
        const ip = v.patient.admissions.find((a) => a.admittedAt >= v.visitAt);
        if (!ip) continue;
        rows.push({
          uhid: v.patient.uhid,
          name: v.patient.name,
          opNo: v.opNo,
          opDate: v.visitAt,
          opDept: v.department.name,
          opDoctor: v.doctor.name,
          ipNo: ip.ipNo,
          ipDate: ip.admittedAt,
          ipDept: ip.department.name,
          ipDoctor: ip.doctor.name,
          gap: Math.floor((ip.admittedAt.getTime() - v.visitAt.getTime()) / 86_400_000),
          admissions: v.patient.admissions.length,
        });
      }
      return {
        columns: [
          { key: "uhid", label: "UHID" },
          { key: "name", label: "Name" },
          { key: "opNo", label: "OP no." },
          { key: "opDate", label: "OP date", kind: "datetime" },
          { key: "opDept", label: "OP department" },
          { key: "opDoctor", label: "OP doctor" },
          { key: "ipNo", label: "IP no." },
          { key: "ipDate", label: "IP date", kind: "datetime" },
          { key: "ipDept", label: "IP department" },
          { key: "ipDoctor", label: "IP doctor" },
          { key: "gap", label: "Days between", kind: "int" },
          { key: "admissions", label: "Total admissions", kind: "int" },
        ],
        rows,
        truncated: visits.length === LIMIT,
      };
    },
  },
  {
    slug: "ip-discharge",
    title: "IP discharge-wise",
    description: "Final bills by discharge date with advance adjustment, payable and refund.",
    filters: ["dates", "mode", "q"],
    dateLabel: "Discharged between",
    async run(f) {
      const list = await prisma.finalBill.findMany({
        where: {
          dischargeAt: { gte: f.gte, lt: f.lt },
          mode: f.mode ?? undefined,
          admission: f.q ? { patient: patientSearchWhere(f.q) } : undefined,
        },
        include: { admission: { include: { patient: true } } },
        orderBy: { dischargeAt: "asc" },
        take: LIMIT,
      });
      return {
        columns: [
          { key: "billNo", label: "Bill no." },
          { key: "ipNo", label: "IP no." },
          { key: "name", label: "Name" },
          { key: "discharged", label: "Discharged", kind: "datetime" },
          { key: "paid", label: "Payment date", kind: "datetime" },
          { key: "gross", label: "Total", kind: "money", total: true },
          { key: "discount", label: "Discount", kind: "money", total: true },
          { key: "advance", label: "Advance", kind: "money", total: true },
          { key: "payable", label: "Payable", kind: "money", total: true },
          { key: "refund", label: "Refund", kind: "money", total: true },
          { key: "mode", label: "Mode" },
        ],
        rows: list.map((b) => ({
          billNo: b.billNo,
          ipNo: b.admission.ipNo,
          name: b.admission.patient.name,
          discharged: b.dischargeAt,
          paid: b.paidAt,
          gross: toPaise(b.gross),
          discount: toPaise(b.discount),
          advance: toPaise(b.advance),
          payable: toPaise(b.payable),
          refund: toPaise(b.refund),
          mode: PAYMENT_MODE_LABELS[b.mode],
        })),
        summary: byMode(list.map((b) => ({ mode: b.mode, amount: toPaise(b.payable) - toPaise(b.refund) }))),
        truncated: list.length === LIMIT,
      };
    },
  },
  {
    slug: "doctor-payment",
    title: "Doctor-wise payment",
    description: "Consultation fees collected and doctor fees on final bills, per doctor. Proposed definition — confirm with accounts.",
    filters: ["dates", "doctor"],
    async run(f) {
      const [consults, finals, doctors] = await Promise.all([
        prisma.consultation.groupBy({
          by: ["doctorId"],
          where: { paidAt: { gte: f.gte, lt: f.lt }, doctorId: f.doctorId ?? undefined },
          _sum: { net: true },
          _count: true,
        }),
        prisma.finalBillDoctor.groupBy({
          by: ["doctorId"],
          where: { bill: { dischargeAt: { gte: f.gte, lt: f.lt } }, doctorId: f.doctorId ?? undefined },
          _sum: { amount: true },
          _count: true,
        }),
        prisma.doctor.findMany({ include: { department: true } }),
      ]);
      const rows = doctors
        .map((d) => {
          const c = consults.find((x) => x.doctorId === d.id);
          const b = finals.find((x) => x.doctorId === d.id);
          const consult = c?._sum.net ? toPaise(c._sum.net) : 0;
          const ip = b?._sum.amount ? toPaise(b._sum.amount) : 0;
          return {
            doctor: d.name,
            department: d.department.name,
            consultCount: c?._count ?? 0,
            consult,
            ipCount: b?._count ?? 0,
            ip,
            total: consult + ip,
          };
        })
        .filter((r) => r.consultCount || r.ipCount)
        .sort((a, b) => b.total - a.total);
      return {
        columns: [
          { key: "doctor", label: "Doctor" },
          { key: "department", label: "Department" },
          { key: "consultCount", label: "Consultations", kind: "int", total: true },
          { key: "consult", label: "Consultation fees", kind: "money", total: true },
          { key: "ipCount", label: "IP bills", kind: "int", total: true },
          { key: "ip", label: "IP doctor fees", kind: "money", total: true },
          { key: "total", label: "Total", kind: "money", total: true },
        ],
        rows,
      };
    },
  },
  {
    slug: "patient-advance",
    title: "Patient-wise advance",
    description: "Advance receipts in the period with totals by payment mode.",
    filters: ["dates", "mode", "q"],
    async run(f) {
      const list = await prisma.advance.findMany({
        where: {
          paidAt: { gte: f.gte, lt: f.lt },
          mode: f.mode ?? undefined,
          admission: f.q ? { patient: patientSearchWhere(f.q) } : undefined,
        },
        include: { admission: { include: { patient: true, room: true } } },
        orderBy: { paidAt: "asc" },
        take: LIMIT,
      });
      return {
        columns: [
          { key: "receiptNo", label: "Receipt no." },
          { key: "uhid", label: "UHID" },
          { key: "ipNo", label: "IP no." },
          { key: "name", label: "Name" },
          { key: "admitted", label: "Admitted", kind: "datetime" },
          { key: "paid", label: "Paid on", kind: "datetime" },
          { key: "mode", label: "Mode" },
          { key: "room", label: "Room" },
          { key: "amount", label: "Amount", kind: "money", total: true },
        ],
        rows: list.map((a) => ({
          receiptNo: a.receiptNo,
          uhid: a.admission.patient.uhid,
          ipNo: a.admission.ipNo,
          name: a.admission.patient.name,
          admitted: a.admission.admittedAt,
          paid: a.paidAt,
          mode: PAYMENT_MODE_LABELS[a.mode],
          room: a.admission.room.number,
          amount: toPaise(a.amount),
        })),
        summary: byMode(list.map((a) => ({ mode: a.mode, amount: toPaise(a.amount) }))),
        truncated: list.length === LIMIT,
      };
    },
  },
  {
    slug: "patient-doctor-payment",
    title: "Patient-wise doctor payment",
    description: "Every consultation fee and final-bill doctor fee per patient. Proposed definition — confirm with accounts.",
    filters: ["dates", "doctor", "q"],
    async run(f) {
      const [consults, finals] = await Promise.all([
        prisma.consultation.findMany({
          where: {
            paidAt: { gte: f.gte, lt: f.lt },
            doctorId: f.doctorId ?? undefined,
            opVisit: f.q ? { patient: patientSearchWhere(f.q) } : undefined,
          },
          include: { doctor: true, opVisit: { include: { patient: true } } },
          take: LIMIT,
        }),
        prisma.finalBillDoctor.findMany({
          where: {
            doctorId: f.doctorId ?? undefined,
            bill: { dischargeAt: { gte: f.gte, lt: f.lt }, admission: f.q ? { patient: patientSearchWhere(f.q) } : undefined },
          },
          include: { doctor: true, bill: { include: { admission: { include: { patient: true } } } } },
          take: LIMIT,
        }),
      ]);
      const rows = [
        ...consults.map((c) => ({
          date: c.paidAt,
          source: "OP consultation",
          no: c.receiptNo,
          uhid: c.opVisit.patient.uhid,
          name: c.opVisit.patient.name,
          doctor: c.doctor.name,
          amount: toPaise(c.net),
        })),
        ...finals.map((d) => ({
          date: d.bill.dischargeAt,
          source: "IP final bill",
          no: d.bill.billNo,
          uhid: d.bill.admission.patient.uhid,
          name: d.bill.admission.patient.name,
          doctor: d.doctor.name,
          amount: toPaise(d.amount),
        })),
      ].sort((a, b) => a.name.localeCompare(b.name) || a.date.getTime() - b.date.getTime());
      return {
        columns: [
          { key: "uhid", label: "UHID" },
          { key: "name", label: "Patient" },
          { key: "date", label: "Date", kind: "datetime" },
          { key: "source", label: "Source" },
          { key: "no", label: "Receipt / bill" },
          { key: "doctor", label: "Doctor" },
          { key: "amount", label: "Amount", kind: "money", total: true },
        ],
        rows,
        truncated: consults.length === LIMIT || finals.length === LIMIT,
      };
    },
  },
];

export function findReport(slug: string): ReportDef | undefined {
  return REPORTS.find((r) => r.slug === slug);
}

