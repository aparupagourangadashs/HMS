import type { ReactNode } from "react";
import { APP_NAME } from "@/lib/config";
import { AmbientLines } from "@/components/AmbientLines";

export function AuthCard({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f5f8fc] p-4">
      <section className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-white shadow-[0_12px_42px_rgba(24,56,89,0.07)]">
        <div className="relative overflow-hidden bg-gradient-to-br from-[#10365b] via-[#1a5280] to-[#633e89] px-6 py-5 text-white">
          <AmbientLines className="-right-10 top-0 h-full w-[78%] min-w-[280px]" />
          <div className="relative">
            <p className="text-xs font-medium text-blue-100/80">{APP_NAME} · Account recovery</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight">{title}</h1>
          </div>
        </div>
        <div className="p-6 sm:p-8">
          <p className="text-sm leading-6 text-muted">{description}</p>
          {children}
        </div>
      </section>
    </main>
  );
}
