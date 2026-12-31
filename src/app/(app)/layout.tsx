import Link from "next/link";
import { CircleHelp, KeyRound, LogOut } from "lucide-react";
import { NavigationProvider, NavigationToggle, PageIdentity, Sidebar } from "@/components/Sidebar";
import { Calculator } from "@/components/Calculator";
import { requirePage } from "@/lib/session";
import { can, NAV } from "@/lib/permissions";
import { ROLE_LABELS } from "@/lib/labels";
import { APP_NAME, HOSPITAL } from "@/lib/config";
import { logout } from "@/app/auth-actions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requirePage();
  const sections = NAV.filter((section) => can(user.role, section.permission));

  return (
    <NavigationProvider>
      <div className="flex min-h-screen">
        <a href="#main-content" className="no-print sr-only z-50 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
          Skip to content
        </a>
        <Sidebar sections={sections} appName={APP_NAME} hospitalName={HOSPITAL.name} />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-print flex items-center justify-between gap-2 border-b border-border bg-surface px-3 py-3 shadow-[0_1px_8px_rgba(24,56,89,0.03)] sm:gap-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <NavigationToggle />
              <PageIdentity sections={sections} />
            </div>
            <div className="flex shrink-0 items-center gap-2 sm:gap-4">
              <div className="hidden items-center gap-3 sm:flex">
                <span className="flex size-9 items-center justify-center rounded-full bg-[#eaf1fa] text-sm font-bold text-brand" aria-hidden>
                  {user.name.trim().charAt(0).toUpperCase()}
                </span>
                <div className="text-sm leading-tight">
                  <p className="font-semibold">{user.name}</p>
                  <p className="mt-1 text-xs text-muted">{ROLE_LABELS[user.role]}</p>
                </div>
              </div>
              <Calculator />
              <Link href="/account/password" className="btn btn-sm min-h-11 min-w-11 sm:min-h-0 sm:min-w-0" title="Change password">
                <KeyRound className="size-4" aria-hidden />
                <span className="sr-only sm:not-sr-only">Password</span>
              </Link>
              <form action={logout}>
                <button type="submit" className="btn btn-sm min-h-11 min-w-11 sm:min-h-0 sm:min-w-0">
                  <LogOut className="size-4" aria-hidden />
                  <span className="sr-only sm:not-sr-only">Sign out</span>
                </button>
              </form>
            </div>
          </header>
          <main id="main-content" className="min-w-0 flex-1 px-3 pt-5 pb-24 sm:px-6 sm:py-7 lg:px-8">{children}</main>
        </div>
        <Link
          href="/help"
          className="no-print fixed right-3 bottom-3 z-20 inline-flex items-center gap-2 rounded-full bg-accent p-3 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:right-6 sm:bottom-6 sm:px-5"
        >
          <CircleHelp className="size-5" aria-hidden />
          <span className="sr-only sm:not-sr-only">Help center</span>
        </Link>
      </div>
    </NavigationProvider>
  );
}
