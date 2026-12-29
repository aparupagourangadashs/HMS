import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowDown,
  ArrowRight,
  BedDouble,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  FileBarChart,
  FileText,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  ReceiptIndianRupee,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export const metadata: Metadata = { title: "Help center" };

const topics = [
  ["start", "Getting started"],
  ["flow", "The big picture"],
  ["outpatient", "Outpatient journey"],
  ["inpatient", "Inpatient journey"],
  ["menus", "Menu guide"],
  ["reports", "Reports & receipts"],
  ["roles", "Roles & safeguards"],
] as const;

const menuCards = [
  { icon: LayoutDashboard, title: "Dashboard", text: "See activity, current occupancy and permitted collection summaries." },
  { icon: Users, title: "Patients", text: "Register outpatient visits and admit inpatients to available beds." },
  { icon: Wallet, title: "Advances", text: "Record an admitted patient's advance and find its receipt." },
  { icon: ReceiptIndianRupee, title: "OP billing", text: "Bill department tests, record consultations and find OP bills." },
  { icon: BedDouble, title: "Discharge", text: "Prepare final bills, adjust advances and discharge patients." },
  { icon: FileBarChart, title: "Reports", text: "Review and export patient, room and collection reports." },
  { icon: Settings2, title: "Masters", text: "Administrators maintain departments, doctors, beds, tests, drugs and staff." },
] satisfies { icon: LucideIcon; title: string; text: string }[];

const inpatientSteps = [
  {
    title: "Admit & assign a bed",
    detail: "Find or register the patient, select an active doctor, patient type and available bed, then save the admission.",
    label: "Patients → Inpatient admission",
  },
  {
    title: "Receive an advance",
    detail: "If money is received before discharge, record the amount, payment mode and time against the admitted patient.",
    label: "Advances → Receive IP advance · Optional",
  },
  {
    title: "Prepare the final bill",
    detail: "Review discharge time, bed and other charges, doctor fees, any discount and recorded advances.",
    label: "Discharge → Prepare final bill",
  },
  {
    title: "Settle & discharge",
    detail: "Review the payable amount or refund before saving. The final bill is created and the bed is released.",
    label: "Discharge → Final bills",
  },
] as const;

function GuideSection({
  id,
  number,
  title,
  description,
  children,
}: {
  id: string;
  number: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="mb-6 flex items-start gap-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-pink-50 text-sm font-bold text-pink-800">{number}</span>
        <div>
          <h2 id={`${id}-title`} className="text-xl font-semibold tracking-tight text-slate-900">{title}</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function DiagramBox({
  icon: Icon,
  eyebrow,
  title,
  detail,
  tone = "neutral",
}: {
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  detail: string;
  tone?: "neutral" | "op" | "ip";
}) {
  const styles = {
    neutral: "border-slate-200 bg-white text-slate-700",
    op: "border-pink-200 bg-pink-50/80 text-pink-900",
    ip: "border-sky-200 bg-sky-50/80 text-sky-900",
  };
  return (
    <div className={`rounded-xl border p-4 ${styles[tone]}`}>
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/80">
          <Icon className="size-4" aria-hidden />
        </span>
        <div>
          <p className="text-[10px] font-bold tracking-[0.14em] uppercase opacity-70">{eyebrow}</p>
          <p className="mt-1 text-sm font-semibold">{title}</p>
          <p className="mt-1 text-xs leading-5 opacity-80">{detail}</p>
        </div>
      </div>
    </div>
  );
}

function Connector() {
  return (
    <div className="flex flex-col items-center text-slate-400" aria-hidden>
      <span className="h-4 w-px bg-slate-300" />
      <ArrowDown className="size-4" />
    </div>
  );
}

function BranchConnector({ merge = false }: { merge?: boolean }) {
  return (
    <div aria-hidden>
      <div className="sm:hidden"><Connector /></div>
      <div className="relative mx-auto hidden h-10 w-1/2 text-slate-400 sm:block">
        <span className="absolute inset-x-0 top-3 h-px bg-slate-300" />
        {merge ? (
          <>
            <span className="absolute top-0 left-0 h-3 w-px bg-slate-300" />
            <span className="absolute top-0 right-0 h-3 w-px bg-slate-300" />
            <span className="absolute top-3 left-1/2 h-3 w-px bg-slate-300" />
            <ArrowDown className="absolute top-5 left-1/2 size-4 -translate-x-1/2" />
          </>
        ) : (
          <>
            <span className="absolute top-0 left-1/2 h-3 w-px bg-slate-300" />
            <span className="absolute top-3 left-0 h-3 w-px bg-slate-300" />
            <span className="absolute top-3 right-0 h-3 w-px bg-slate-300" />
            <ArrowDown className="absolute top-5 left-0 size-4 -translate-x-1/2" />
            <ArrowDown className="absolute top-5 right-0 size-4 translate-x-1/2" />
          </>
        )}
      </div>
    </div>
  );
}

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-7xl pb-24">
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#10365b] via-[#1a5280] to-[#633e89] text-white shadow-sm">
        <div className="pointer-events-none absolute -top-24 right-10 size-72 rounded-full bg-pink-400/10 blur-3xl" aria-hidden />
        <div className="relative grid gap-8 p-7 sm:p-10 xl:grid-cols-[1.25fr_0.75fr] xl:items-center">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-pink-200/20 bg-white/10 px-3 py-1.5 text-[11px] font-semibold tracking-[0.16em] text-pink-100 uppercase">
              <BookOpen className="size-3.5" aria-hidden /> CarePoint field guide
            </p>
            <h1 className="mt-5 max-w-xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
              Your guide to a smoother day.
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-pink-50/80 sm:text-base">
              Follow a patient&apos;s journey from registration to billing and discharge. Explore clear steps,
              visual flows and examples you can try.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="#flow" className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[#163c61] transition-colors hover:bg-pink-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                Explore the workflow <ArrowRight className="size-4" aria-hidden />
              </a>
              <a href="#start" className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                Getting started
              </a>
            </div>
          </div>
          <div className="rounded-2xl border border-white/15 bg-white/[0.07] p-5" aria-hidden>
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold tracking-[0.18em] text-pink-100/70 uppercase">One connected journey</p>
              <Sparkles className="size-4 text-pink-200" />
            </div>
            <div className="mt-4 rounded-lg border border-white/15 bg-white/10 px-4 py-3 text-sm font-medium">
              <Users className="mr-2 inline size-4 text-pink-200" /> Patient
            </div>
            <div className="ml-5 h-5 w-px bg-pink-200/35" />
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-pink-200/20 bg-pink-300/10 px-3 py-3 text-xs font-medium text-pink-50">
                <Stethoscope className="mb-2 size-4 text-pink-200" /> Outpatient
              </div>
              <div className="rounded-lg border border-sky-200/20 bg-sky-300/10 px-3 py-3 text-xs font-medium text-sky-50">
                <BedDouble className="mb-2 size-4 text-sky-200" /> Inpatient
              </div>
            </div>
            <div className="ml-5 h-5 w-px bg-pink-200/35" />
            <div className="rounded-lg border border-white/15 bg-white/10 px-4 py-3 text-sm font-medium">
              <FileText className="mr-2 inline size-4 text-pink-200" /> Receipts &amp; reports
            </div>
          </div>
        </div>
      </header>

      <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-amber-700" aria-hidden />
        <p><strong>Demo data is not real activity.</strong> Records marked DEMO are fictional but are included in totals, reports and bed occupancy. Other imported patient data is also present; only show it to authorized people.</p>
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[210px_minmax(0,1fr)]">
        <nav aria-label="Help topics" className="no-print rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:sticky xl:top-6">
          <p className="px-2 text-[10px] font-bold tracking-[0.16em] text-slate-500 uppercase">In this guide</p>
          <ul className="mt-3 grid gap-1 sm:grid-cols-2 xl:grid-cols-1">
            {topics.map(([id, label], index) => (
              <li key={id}>
                <a href={`#${id}`} className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm text-slate-600 transition-colors hover:bg-pink-50 hover:text-pink-900 focus-visible:outline-2 focus-visible:outline-pink-700">
                  <span className="text-xs font-semibold text-pink-700">{String(index + 1).padStart(2, "0")}</span>
                  {label}
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-4 hidden rounded-xl bg-pink-50 p-3 xl:block">
            <LifeBuoy className="size-4 text-pink-700" aria-hidden />
            <p className="mt-2 text-xs leading-5 text-pink-900">Need this guide later? Use the floating Help center button on any signed-in screen.</p>
          </div>
        </nav>

        <div className="min-w-0 space-y-6">
          <GuideSection id="start" number="01" title="Start with the essentials" description="Three small steps make the rest of the workflow easier.">
            <div className="grid gap-3 md:grid-cols-3">
              {[
                { icon: KeyRound, title: "Sign in", detail: "Use your own staff account. Change your password from the top bar." },
                { icon: Search, title: "Find the patient", detail: "Search and check the name and identifier before creating a new record." },
                { icon: ClipboardList, title: "Choose a task", detail: "Use the navigation menu. On small screens, open it with the menu button at the top. Available screens depend on your role." },
              ].map(({ icon: Icon, title, detail }, index) => (
                <div key={title} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex items-center justify-between">
                    <Icon className="size-5 text-pink-700" aria-hidden />
                    <span className="text-xs font-semibold text-slate-400">0{index + 1}</span>
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-slate-900">{title}</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-600">{detail}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-xl border border-pink-100 bg-pink-50/60 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-pink-950"><Sparkles className="size-4 text-pink-700" aria-hidden /> Try the prepared examples</p>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-pink-950/85">
                <li><strong>DEMO - Current Patient</strong> · UHID DEMO-UH-01 · IP DEMO-IP-01. An active admission with a demo bed, advances and OP charges.</li>
                <li><strong>DEMO - Discharged Patient</strong> · UHID DEMO-UH-02. A completed final bill, DEMO-FB-01.</li>
              </ul>
              <p className="mt-3 text-xs leading-5 text-pink-900/80">Search for DEMO. Phone numbers are fictional placeholders; do not call them. New demo transactions created through normal screens receive ordinary document numbers, so identify them by the DEMO patient name.</p>
            </div>
          </GuideSection>

          <GuideSection id="flow" number="02" title="See the big picture" description="One patient record can be used for outpatient visits and inpatient admissions.">
            <figure aria-label="Patient journey overview" className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-6">
              <div className="mx-auto max-w-sm">
                <DiagramBox icon={Users} eyebrow="Start here" title="Patient record" detail="Find an existing patient or register a new one." />
              </div>
              <BranchConnector />
              <div className="relative grid gap-3 sm:grid-cols-2">
                <DiagramBox icon={Stethoscope} eyebrow="Outpatient · OP" title="Visit & OP billing" detail="Register a visit; record consultations or department bills as needed." tone="op" />
                <DiagramBox icon={BedDouble} eyebrow="Inpatient · IP" title="Admission & discharge" detail="Assign a bed, record any advances, then prepare the final bill." tone="ip" />
              </div>
              <BranchConnector merge />
              <div className="mx-auto max-w-sm">
                <DiagramBox icon={FileBarChart} eyebrow="Review" title="Receipts & reports" detail="Find saved documents and review activity in reports, according to your role." />
              </div>
              <figcaption className="mt-4 text-center text-xs leading-5 text-slate-600">Choose the path that fits the visit; an inpatient admission does not require an outpatient visit first.</figcaption>
            </figure>
            <div className="mt-4 flex items-start gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm leading-6 text-slate-600">
              <Settings2 className="mt-1 size-4 shrink-0 text-pink-700" aria-hidden />
              <p><strong className="text-slate-800">Behind the scenes:</strong> administrators set up the masters—doctors, departments, beds and tests—that staff select during these workflows.</p>
            </div>
          </GuideSection>

          <GuideSection id="outpatient" number="03" title="Follow an outpatient visit" description="An OP visit can be followed by a consultation, a department bill, both, or neither.">
            <figure aria-label="Outpatient flowchart" className="rounded-2xl border border-pink-100 bg-pink-50/40 p-4 sm:p-6">
              <div className="mx-auto max-w-md">
                <DiagramBox icon={ClipboardList} eyebrow="Step 1 · Patients" title="Register the OP visit" detail="Search first. Select a doctor and visit time; a new patient also receives a UHID." tone="op" />
              </div>
              <BranchConnector />
              <div className="grid gap-3 sm:grid-cols-2">
                <DiagramBox icon={Stethoscope} eyebrow="Optional · OP billing" title="Doctor consultation" detail="Select the visit, enter the fee, discount and payment details." />
                <DiagramBox icon={ReceiptIndianRupee} eyebrow="Optional · OP billing" title="Department bill" detail="Find the patient, select tests and enter payment details. Prices come from the test master." />
              </div>
              <BranchConnector merge />
              <div className="mx-auto max-w-md">
                <DiagramBox icon={FileText} eyebrow="Review" title="Find the saved receipt or bill" detail="Consultations and department bills produce separate documents. An administrator can return an OP bill with a reason." tone="op" />
              </div>
              <figcaption className="mt-4 text-center text-xs leading-5 text-slate-600">Start at Patients → Outpatient registration. Use OP billing when a consultation or test payment is needed.</figcaption>
            </figure>
            <div className="mt-4 rounded-xl border border-slate-200 p-4">
              <p className="text-[10px] font-bold tracking-[0.14em] text-pink-700 uppercase">Worked example · department bill</p>
              <p className="mt-2 text-sm leading-6 text-slate-600">A ₹500 test with a ₹50 discount results in a <strong className="text-slate-900">₹450 net bill</strong>. A consultation is a separate receipt.</p>
            </div>
          </GuideSection>

          <GuideSection id="inpatient" number="04" title="Follow an inpatient stay" description="From a bed assignment to the final bill, follow the steps in order.">
            <figure aria-label="Inpatient flowchart" className="rounded-2xl border border-sky-100 bg-sky-50/40 p-4 sm:p-6">
              <ol className="relative space-y-3 before:absolute before:top-5 before:bottom-5 before:left-4 before:w-px before:bg-sky-200">
                {inpatientSteps.map((step, index) => (
                  <li key={step.title} className="relative flex items-start gap-4">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full border-4 border-sky-50 bg-sky-700 text-xs font-bold text-white">{index + 1}</span>
                    <div className="min-w-0 flex-1 rounded-xl border border-sky-100 bg-white p-4 shadow-sm">
                      <p className="text-sm font-semibold text-slate-900">{step.title}</p>
                      <p className="mt-1 text-xs leading-5 text-slate-600">{step.detail}</p>
                      <p className="mt-2 text-[11px] font-semibold text-sky-800">{step.label}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <figcaption className="mt-4 text-xs leading-5 text-slate-600">An advance cannot be dated before admission. A patient cannot have two active admissions.</figcaption>
            </figure>
            <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
              <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
                <p className="text-[10px] font-bold tracking-[0.14em] text-sky-800 uppercase">Worked example · final settlement</p>
              </div>
              <div className="grid grid-cols-2 gap-4 p-4 text-sm sm:grid-cols-4">
                <div><p className="text-xs text-slate-500">Charges</p><p className="mt-1 font-semibold text-slate-900">₹4,000</p></div>
                <div><p className="text-xs text-slate-500">Less discount</p><p className="mt-1 font-semibold text-slate-900">− ₹200</p></div>
                <div><p className="text-xs text-slate-500">Less advance</p><p className="mt-1 font-semibold text-slate-900">− ₹1,000</p></div>
                <div><p className="text-xs text-pink-700">Remaining payable</p><p className="mt-1 font-bold text-pink-800">₹2,800</p></div>
              </div>
              <p className="border-t border-slate-100 px-4 py-3 text-xs leading-5 text-slate-600">Advances are adjusted against the bill. If they exceed the discounted bill, the preview shows a refund. Any started 24-hour stay counts as one billable day, with a minimum of one day.</p>
            </div>
          </GuideSection>

          <GuideSection id="menus" number="05" title="Find your way around" description="A quick reference for the main areas in the left-hand menu.">
            <div className="grid gap-3 sm:grid-cols-2">
              {menuCards.map(({ icon: Icon, title, text }) => (
                <div key={title} className="flex gap-3 rounded-xl border border-slate-200 p-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-pink-800"><Icon className="size-4" aria-hidden /></span>
                  <div><h3 className="text-sm font-semibold text-slate-900">{title}</h3><p className="mt-1 text-xs leading-5 text-slate-600">{text}</p></div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-600">Deactivated masters remain on historical records but cannot be selected for new transactions. Occupied beds cannot be deactivated.</p>
          </GuideSection>

          <GuideSection id="reports" number="06" title="Reports and receipts" description="Review activity, find saved documents and export reports when needed.">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <FileBarChart className="size-5 text-pink-700" aria-hidden />
                <h3 className="mt-3 text-sm font-semibold text-slate-900">Explore reports</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">Choose Reports → All reports, select a report and set its filters. Reports cover collections, room charts, admissions, OP-to-IP conversion, discharges, doctor payments and patient advances.</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <FileText className="size-5 text-pink-700" aria-hidden />
                <h3 className="mt-3 text-sm font-semibold text-slate-900">Find and print documents</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">Use Advance receipts, Find OP bills or Final bills to find the appropriate record. Open the document and use the print option or your browser&apos;s print function.</p>
              </div>
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-600">Filters vary by report; date ranges are limited to 400 days and results to 5,000 records. Doctor-wise and patient-wise doctor-payment definitions are proposed and must be confirmed with accounts. Reconcile figures with actual receipts; demo transactions are included in totals.</p>
          </GuideSection>

          <GuideSection id="roles" number="07" title="Roles and safeguards" description="The menus you see depend on your staff role.">
            <div className="space-y-2">
              {[
                ["Administrator", "All menus, masters and staff; can return OP bills, remove eligible mistaken admissions and correct final bills."],
                ["Accountant", "Dashboard, patients, advances, OP billing, discharge and reports."],
                ["Receptionist", "Dashboard, patients, advances and OP billing."],
                ["Pathology", "Dashboard and OP billing."],
              ].map(([role, access]) => (
                <div key={role} className="flex items-start gap-3 rounded-xl border border-slate-200 px-4 py-3">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-pink-700" aria-hidden />
                  <p className="text-sm leading-6 text-slate-600"><strong className="text-slate-900">{role}:</strong> {access}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-600">The role matrix is proposed and should be confirmed by the hospital before go-live. Use individual accounts, do not share passwords, and verify patient and payment details before saving.</p>
            <Link href="/dashboard" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-pink-800 hover:text-pink-600">
              Return to dashboard <ArrowRight className="size-4" aria-hidden />
            </Link>
          </GuideSection>
        </div>
      </div>
    </div>
  );
}
