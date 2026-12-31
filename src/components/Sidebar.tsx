"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  BedDouble,
  Building2,
  CircleHelp,
  ClipboardCheck,
  FileBarChart,
  FileCheck2,
  FlaskConical,
  HandCoins,
  HeartPulse,
  KeyRound,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  PanelLeftClose,
  Pill,
  ReceiptIndianRupee,
  Stethoscope,
  UserRoundPlus,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import type { NavSection } from "@/lib/permissions";

type NavigationState = {
  desktopOpen: boolean;
  setDesktopOpen: (open: boolean) => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  dialogRef: RefObject<HTMLDialogElement | null>;
};

const NavigationContext = createContext<NavigationState | null>(null);

function useNavigation() {
  const context = useContext(NavigationContext);
  if (!context) throw new Error("Navigation controls require NavigationProvider");
  return context;
}

export function NavigationProvider({ children }: { children: ReactNode }) {
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (desktop.matches) dialogRef.current?.close();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  return (
    <NavigationContext.Provider value={{ desktopOpen, setDesktopOpen, mobileOpen, setMobileOpen, dialogRef }}>
      {children}
    </NavigationContext.Provider>
  );
}

export function NavigationToggle() {
  const { desktopOpen, setDesktopOpen, mobileOpen, setMobileOpen, dialogRef } = useNavigation();
  return (
    <>
      <button
        type="button"
        className="btn size-11 shrink-0 p-0 lg:hidden"
        aria-label="Open navigation"
        aria-haspopup="dialog"
        aria-expanded={mobileOpen}
        aria-controls="mobile-navigation"
        onClick={() => {
          const dialog = dialogRef.current;
          if (dialog && !dialog.open) {
            dialog.showModal();
            setMobileOpen(true);
          }
        }}
      >
        <Menu className="size-5" aria-hidden />
      </button>
      <button
        type="button"
        className="btn hidden size-10 shrink-0 p-0 lg:inline-flex"
        aria-label={desktopOpen ? "Close navigation" : "Open navigation"}
        aria-expanded={desktopOpen}
        aria-controls="desktop-navigation"
        onClick={() => setDesktopOpen(!desktopOpen)}
      >
        {desktopOpen ? <PanelLeftClose className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
      </button>
    </>
  );
}

const LINK_ICONS: Record<string, LucideIcon> = {
  "/dashboard": LayoutDashboard,
  "/patients/outpatients": UserRoundPlus,
  "/patients/inpatients": BedDouble,
  "/advances": HandCoins,
  "/advances/receipts": ReceiptIndianRupee,
  "/billing/department": FlaskConical,
  "/billing/consultations": Stethoscope,
  "/billing/bills": ReceiptIndianRupee,
  "/discharge": ClipboardCheck,
  "/discharge/bills": FileCheck2,
  "/reports": FileBarChart,
  "/campaigns": MessageSquareText,
  "/masters/departments": Building2,
  "/masters/doctors": Stethoscope,
  "/masters/rooms": BedDouble,
  "/masters/tests": FlaskConical,
  "/masters/drugs": Pill,
  "/masters/users": Users,
};

function activeNavigation(pathname: string, sections: NavSection[]) {
  return sections
    .flatMap((section) => section.links.map((link) => ({ section, link })))
    .filter(({ link }) => pathname === link.href || pathname.startsWith(`${link.href}/`))
    .sort((a, b) => b.link.href.length - a.link.href.length)[0];
}

export function PageIdentity({ sections }: { sections: NavSection[] }) {
  const pathname = usePathname();
  const active = activeNavigation(pathname, sections);
  const special = pathname.startsWith("/account/password")
    ? { section: "Account", label: "Change password", icon: KeyRound }
    : pathname.startsWith("/help")
      ? { section: "Resources", label: "Help center", icon: CircleHelp }
      : { section: "Workspace", label: "CarePoint HMS", icon: HeartPulse };
  const Icon = active ? (LINK_ICONS[active.link.href] ?? HeartPulse) : special.icon;

  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="hidden size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-strong sm:flex">
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">{active?.section.title ?? special.section}</p>
        <p className="truncate text-sm font-semibold text-foreground">{active?.link.label ?? special.label}</p>
      </div>
    </div>
  );
}

export function Sidebar({ sections, appName, hospitalName }: { sections: NavSection[]; appName: string; hospitalName: string }) {
  const { desktopOpen, setMobileOpen, dialogRef } = useNavigation();
  return (
    <>
      <aside id="desktop-navigation" className={`no-print sticky top-0 h-screen w-64 shrink-0 bg-sidebar text-sidebar-foreground ${desktopOpen ? "hidden lg:flex" : "hidden"}`}>
        <SidebarContents sections={sections} appName={appName} hospitalName={hospitalName} />
      </aside>
      <dialog
        id="mobile-navigation"
        ref={dialogRef}
        aria-label="Main navigation"
        className="no-print fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-72 max-w-[calc(100vw-3rem)] border-0 bg-sidebar p-0 text-sidebar-foreground backdrop:bg-slate-950/60 lg:hidden"
        onClose={() => setMobileOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialogRef.current?.close();
        }}
      >
        <SidebarContents
          sections={sections}
          appName={appName}
          hospitalName={hospitalName}
          onNavigate={() => dialogRef.current?.close()}
        />
      </dialog>
    </>
  );
}

function SidebarContents({ sections, appName, hospitalName, onNavigate }: { sections: NavSection[]; appName: string; hospitalName: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = activeNavigation(pathname, sections);

  return (
    <div className="flex h-full w-full flex-col">
      <div className="h-1 bg-gradient-to-r from-[#d62978] via-[#8c55a6] to-[#4b8cb5]" />
      <div className="flex items-center border-b border-white/10 pr-3">
        <Link href="/dashboard" onClick={onNavigate} className="flex min-w-0 flex-1 items-center gap-3 px-5 py-5 focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white">
          <span className="flex h-10 w-14 shrink-0 items-center justify-center rounded-xl bg-white">
            <Image src="/ratna-hospital-logo.png" alt="" width={52} height={30} className="object-contain" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold text-white">{hospitalName}</span>
            <span className="mt-0.5 block text-xs text-sidebar-foreground/75">{appName}</span>
          </span>
        </Link>
        {onNavigate && (
          <button type="button" className="flex size-11 shrink-0 items-center justify-center rounded-lg text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white" aria-label="Close navigation" onClick={onNavigate}>
            <X className="size-5" aria-hidden />
          </button>
        )}
      </div>
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-5">
        {sections.map((section) => (
          <div key={section.title} className="mt-5">
            <p className="px-3 text-[10px] font-semibold tracking-[0.14em] text-sidebar-foreground/60 uppercase">
              {section.title}
            </p>
            <ul className="mt-2 space-y-0.5">
              {section.links.map((link) => {
                const isActive = link.href === active?.link.href;
                const Icon = LINK_ICONS[link.href] ?? Wallet;
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      onClick={onNavigate}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                        isActive
                          ? "bg-white font-semibold text-[#163c61] shadow-sm"
                          : "hover:bg-sidebar-active/70 hover:text-white"
                      }`}
                    >
                      <Icon className={`size-4 shrink-0 ${isActive ? "text-accent" : "text-sidebar-foreground/75"}`} aria-hidden />
                      <span>{link.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 px-5 py-3 text-[11px] text-sidebar-foreground/65">
        Hospital management workspace
      </div>
    </div>
  );
}
