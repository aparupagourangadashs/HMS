import type { Metadata } from "next";
import { BedDouble, CalendarDays, ClipboardCheck, FileCheck2, HandCoins, ReceiptIndianRupee, Stethoscope, Users, Wallet } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { can } from "@/lib/permissions";
import { addDays, dayRange, startOfDay, toDateInput } from "@/lib/dates";
import { formatMoney, toPaise, type Paise } from "@/lib/money";
import { Card, EmptyState, Notice, Stat } from "@/components/ui";
import { DateRangeFilter } from "@/components/filters";
import { AmbientLines } from "@/components/AmbientLines";

export const metadata: Metadata = { title: "Dashboard" };

const sum = (value: { toString(): string } | null | undefined): Paise => (value ? toPaise(value) : 0);

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const user = await requirePage("dashboard");
  const params = await searchParams;
  const range = dayRange(params.from as string | undefined, params.to as string | undefined);
  const period = { gte: range.gte, lt: range.lt };
  const finance = can(user.role, "reports");
  const trendStart = addDays(startOfDay(new Date()), -13);

  const [opVisits, admitted, admittedNow, discharged, advances, finals, opBills, consults, opByDept, consultByDoctor, trendBills, trendConsults, trendAdvances, trendFinals, freeBeds, totalBeds] =
    await Promise.all([
      prisma.opVisit.count({ where: { visitAt: period } }),
      prisma.ipAdmission.count({ where: { admittedAt: period } }),
      prisma.ipAdmission.count({ where: { status: "ADMITTED" } }),
      prisma.ipAdmission.count({ where: { dischargedAt: period } }),
      prisma.advance.aggregate({ where: { paidAt: period }, _sum: { amount: true } }),
      prisma.finalBill.aggregate({ where: { dischargeAt: period }, _sum: { gross: true, advance: true, payable: true, refund: true } }),
      prisma.opBill.aggregate({ where: { paidAt: period, status: "PAID" }, _sum: { net: true } }),
      prisma.consultation.aggregate({ where: { paidAt: period }, _sum: { net: true } }),
      prisma.opVisit.groupBy({ by: ["departmentId"], where: { visitAt: period }, _count: true }),
      prisma.consultation.groupBy({ by: ["doctorId"], where: { paidAt: period }, _count: true, _sum: { net: true } }),
      prisma.opBill.findMany({ where: { paidAt: { gte: trendStart }, status: "PAID" }, select: { paidAt: true, net: true } }),
      prisma.consultation.findMany({ where: { paidAt: { gte: trendStart } }, select: { paidAt: true, net: true } }),
      prisma.advance.findMany({ where: { paidAt: { gte: trendStart } }, select: { paidAt: true, amount: true } }),
      prisma.finalBill.findMany({ where: { paidAt: { gte: trendStart } }, select: { paidAt: true, payable: true, refund: true } }),
      prisma.room.count({ where: { active: true, occupiedByAdmissionId: null } }),
      prisma.room.count({ where: { active: true } }),
    ]);

  const [departments, doctors] = await Promise.all([
    prisma.department.findMany({ where: { id: { in: opByDept.map((d) => d.departmentId) } }, select: { id: true, name: true } }),
    prisma.doctor.findMany({ where: { id: { in: consultByDoctor.map((d) => d.doctorId) } }, select: { id: true, name: true } }),
  ]);
  const deptBars = opByDept
    .map((d) => ({ label: departments.find((x) => x.id === d.departmentId)?.name ?? "—", value: d._count, text: String(d._count) }))
    .sort((a, b) => b.value - a.value);
  const doctorBars = consultByDoctor
    .map((d) => ({ label: doctors.find((x) => x.id === d.doctorId)?.name ?? "—", value: sum(d._sum.net), text: `${formatMoney(sum(d._sum.net))} · ${d._count}` }))
    .sort((a, b) => b.value - a.value);

  const days = Array.from({ length: 14 }, (_, i) => toDateInput(addDays(trendStart, i)));
  const onDay = <T extends { paidAt: Date }>(list: T[], day: string) => list.filter((x) => toDateInput(x.paidAt) === day);
  const incomeBars = days.map((day) => {
    const value =
      onDay(trendBills, day).reduce((t, x) => t + toPaise(x.net), 0) +
      onDay(trendConsults, day).reduce((t, x) => t + toPaise(x.net), 0) +
      onDay(trendAdvances, day).reduce((t, x) => t + toPaise(x.amount), 0) +
      onDay(trendFinals, day).reduce((t, x) => t + toPaise(x.payable) - toPaise(x.refund), 0);
    return { label: day.slice(5), value: Math.max(value, 0), text: formatMoney(value) };
  });

  return (
    <>
      <div className="relative mb-6 overflow-hidden rounded-2xl bg-gradient-to-br from-[#10365b] via-[#1a5280] to-[#633e89] px-7 py-7 text-white shadow-sm">
        <AmbientLines className="-right-12 top-0 h-full w-[70%] min-w-[380px]" />
        <div className="pointer-events-none absolute -top-20 right-6 size-60 rounded-full bg-white/10 blur-3xl" aria-hidden />
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.16em] text-blue-100/80 uppercase">Hospital overview</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight">Welcome, {user.name}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-50/85">A clear view of visits, admissions and collections for the selected period.</p>
          </div>
          <div className="shrink-0 rounded-xl border border-white/20 bg-white/10 px-4 py-3">
            <p className="flex items-center gap-2 text-xs font-medium text-blue-100"><CalendarDays className="size-4" aria-hidden /> Selected period</p>
            <p className="mt-2 text-sm font-semibold">{range.from} to {range.to}</p>
          </div>
        </div>
      </div>
      {params.denied && (
        <div className="mb-4">
          <Notice tone="warning">You don&apos;t have access to that page. Ask an administrator if you need it.</Notice>
        </div>
      )}
      <div className="card no-print mb-6 flex flex-wrap items-end justify-between gap-4 p-4">
        <div>
          <p className="text-sm font-semibold">Activity period</p>
          <p className="mt-1 text-xs text-muted">Choose a date range to update the dashboard.</p>
        </div>
        <DateRangeFilter from={range.from} to={range.to} />
      </div>
      <div className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2 xl:grid-cols-4">
        <Stat label="OP visits" value={opVisits} href="/billing/consultations" icon={Stethoscope} />
        <Stat label="Admissions" value={admitted} hint={`${admittedNow} currently admitted`} href="/patients/inpatients" icon={Users} />
        <Stat label="Discharges" value={discharged} href={can(user.role, "discharge") ? "/discharge/bills" : undefined} icon={ClipboardCheck} />
        <Stat label="Free beds" value={`${freeBeds} / ${totalBeds}`} hint="Active beds not occupied" icon={BedDouble} />
        {finance && (
          <>
            <Stat label="Advance received" value={formatMoney(sum(advances._sum.amount))} icon={HandCoins} />
            <Stat label="Advance adjusted" value={formatMoney(sum(finals._sum.advance))} hint="On final bills in period" icon={Wallet} />
            <Stat label="Final bill charges" value={formatMoney(sum(finals._sum.gross))} hint={`Refunds ${formatMoney(sum(finals._sum.refund))}`} icon={FileCheck2} />
            <Stat label="OP collection" value={formatMoney(sum(opBills._sum.net) + sum(consults._sum.net))} hint="Department bills + consultations" icon={ReceiptIndianRupee} />
          </>
        )}
      </div>
      <div className={`mt-6 grid gap-6 md:grid-cols-2 ${finance ? "xl:grid-cols-3" : ""}`}>
        <Card title="OP visits by department">
          <Bars data={deptBars} />
        </Card>
        <Card title="Consultations by doctor">
          <Bars data={doctorBars} />
        </Card>
        {finance && (
          <Card title="Income — last 14 days" description="All collections less refunds">
            <Columns data={incomeBars} />
          </Card>
        )}
      </div>
    </>
  );
}

type Bar = { label: string; value: number; text: string };

function Bars({ data }: { data: Bar[] }) {
  if (data.length === 0) return <EmptyState title="No data for this period" />;
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <ul className="space-y-2">
      {data.slice(0, 10).map((d) => (
        <li key={d.label} className="text-sm">
          <div className="flex justify-between gap-2">
            <span className="truncate">{d.label}</span>
            <span className="text-muted tabular-nums">{d.text}</span>
          </div>
          <div className="mt-1 h-2 rounded bg-surface-muted">
            <div className="h-2 rounded bg-brand" style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Columns({ data }: { data: Bar[] }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="flex h-48 items-end gap-1" role="img" aria-label="Daily income for the last 14 days">
      {data.map((d) => (
        <div key={d.label} className="flex h-full flex-1 flex-col justify-end" title={`${d.label}: ${d.text}`}>
          <div className="rounded-t bg-gradient-to-t from-brand to-[#a74d9b]" style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 2 : 0 }} />
          <span className="mt-1 text-center text-[10px] text-muted">{d.label.slice(3)}</span>
        </div>
      ))}
    </div>
  );
}
