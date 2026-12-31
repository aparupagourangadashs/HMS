import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BedDouble, HeartPulse, ReceiptIndianRupee, Users } from "lucide-react";
import { getCurrentUser } from "@/lib/session";
import { APP_NAME, HOSPITAL } from "@/lib/config";
import { AmbientLines } from "@/components/AmbientLines";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  if (await getCurrentUser()) redirect("/dashboard");
  const next = typeof params.next === "string" ? params.next : "/dashboard";
  const expired = params.expired === "1";
  const reset = params.reset === "1";

  return (
    <main className="grid min-h-screen bg-[#f5f8fc] lg:grid-cols-[minmax(0,1fr)_minmax(420px,540px)]">
      <section className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#10365b] via-[#1a5280] to-[#633e89] p-6 text-white sm:min-h-80 sm:p-12">
        <AmbientLines className="-right-16 top-0 h-full w-[82%] min-w-[420px]" />
        <div className="pointer-events-none absolute -top-20 right-0 size-80 rounded-full bg-white/10 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 size-72 rounded-full bg-pink-400/15 blur-3xl" aria-hidden />
        <div className="relative flex items-center gap-3">
          <span className="flex h-11 w-16 shrink-0 items-center justify-center rounded-xl bg-white">
            <Image src="/ratna-hospital-logo.png" alt="" width={60} height={34} className="object-contain" />
          </span>
          <div>
            <p className="font-bold">{HOSPITAL.name}</p>
            <p className="mt-0.5 text-xs text-blue-100/80">{APP_NAME}</p>
          </div>
        </div>
        <div className="relative max-w-xl py-8 sm:py-14 lg:py-20">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-semibold tracking-[0.14em] text-blue-50 uppercase">
            <HeartPulse className="size-3.5" aria-hidden /> Hospital workspace
          </p>
          <h1 className="mt-6 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">Connected care starts here.</h1>
          <p className="mt-4 max-w-lg text-sm leading-7 text-blue-50/85 sm:text-base">
            Manage patient registration, billing and discharge in one clear, connected workspace.
          </p>
          <div className="mt-8 flex flex-wrap gap-2">
            {[
              { icon: Users, label: "Patients" },
              { icon: ReceiptIndianRupee, label: "Billing" },
              { icon: BedDouble, label: "Admissions" },
            ].map(({ icon: Icon, label }) => (
              <span key={label} className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-medium text-blue-50">
                <Icon className="size-4" aria-hidden /> {label}
              </span>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-blue-100/70">A workspace for {HOSPITAL.name} staff</p>
      </section>
      <section className="flex items-center justify-center p-4 sm:p-12">
        <div className="w-full max-w-sm rounded-2xl border border-border bg-white p-6 shadow-[0_12px_42px_rgba(24,56,89,0.07)] sm:p-8">
          <span className="flex h-12 w-16 items-center justify-center rounded-xl bg-white ring-1 ring-border">
            <Image src="/ratna-hospital-logo.png" alt={`${HOSPITAL.name} logo`} width={60} height={34} className="object-contain" />
          </span>
          <h2 className="mt-5 text-2xl font-semibold tracking-tight">Staff sign in</h2>
          <p className="mt-2 text-sm leading-6 text-muted">Use the staff account issued by your administrator. Accounts are not self-registered.</p>
          {expired && (
            <p className="mt-2 text-sm text-warning">Your session ended. Sign in again to continue.</p>
          )}
          {reset && (
            <p className="mt-2 text-sm text-emerald-700">Your password was reset. Sign in with your new password.</p>
          )}
          <LoginForm next={next} />
          <p className="mt-4 text-center text-sm">
            <Link href="/forgot-password" className="font-medium text-accent-strong hover:underline">
              Forgot password?
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
