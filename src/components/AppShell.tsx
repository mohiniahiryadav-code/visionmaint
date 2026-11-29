"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, QrCode, X } from "lucide-react";
import { useEffect, useState } from "react";
import { ShareQrModal } from "./ShareQrModal";

const NAV_ITEMS = [
  { href: "/", label: "01 Overview" },
  { href: "/industries", label: "02 Industries" },
  { href: "/glasses", label: "03 Hardware" },
  { href: "/records", label: "04 Why It Matters" },
];

function BrandMark() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true" className="shrink-0">
      <rect width="26" height="26" rx="13" fill="#0D0D0F" />
      <rect x="4.5" y="9" width="7" height="5" rx="1.5" stroke="#FFFFFF" strokeWidth="1.5" />
      <rect x="14.5" y="9" width="7" height="5" rx="1.5" stroke="#38BDF8" strokeWidth="1.5" />
      <path d="M11.5 11.5H14.5" stroke="#FFFFFF" strokeWidth="1.5" />
      <circle cx="18" cy="11.5" r="1" fill="#38BDF8" />
      <path d="M6 17H20" stroke="#94A3B8" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function PulseDot() {
  return (
    <span className="relative flex h-2 w-2">
      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
    </span>
  );
}

interface NavIndustry {
  id: string;
  shortName: string;
  name: string;
}

export function AppShell({
  children,
  industries = [],
}: {
  children: React.ReactNode;
  industries?: NavIndustry[];
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeIndustry, setActiveIndustry] = useState("all");

  // Hide navbar on /glasses-display (pure OLED mode)
  const isOledDisplay = pathname === "/glasses-display";

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const syncHandler = (e: Event) => {
      const custom = e as CustomEvent<string>;
      if (custom.detail) setActiveIndustry(custom.detail);
    };
    window.addEventListener("visionmaint:industry-changed", syncHandler);
    return () => window.removeEventListener("visionmaint:industry-changed", syncHandler);
  }, []);

  const handleHeaderIndustryChange = (nextId: string) => {
    setActiveIndustry(nextId);
    window.dispatchEvent(new CustomEvent("visionmaint:select-industry", { detail: nextId }));
    if (pathname !== "/") {
      router.push(nextId === "all" ? "/" : `/?industry=${encodeURIComponent(nextId)}`);
    }
  };

  if (isOledDisplay) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F6F4]">
      {/* Floating Pill Navbar */}
      <header className="no-print fixed top-0 inset-x-0 z-50 flex justify-center pt-3 px-4">
        <nav
          className={`w-full max-w-6xl flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl transition-all duration-300 ${
            scrolled
              ? "bg-white/90 backdrop-blur-xl shadow-[0_8px_32px_-8px_rgba(0,0,0,0.12)] border border-[#E4E4E7]"
              : "bg-white/70 backdrop-blur-md border border-[#E4E4E7]/60"
          }`}
        >
          {/* LEFT — Brand */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <BrandMark />
            <div className="leading-none hidden sm:block">
              <div className="font-display text-[13px] font-bold tracking-widest text-[#0D0D0F] uppercase">
                VISIONMAINT <span className="text-[#0284C7]">XR</span>
              </div>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 ml-1 pl-3 border-l border-[#E4E4E7]">
              <PulseDot />
              <span className="font-mono text-[10px] text-emerald-600 font-semibold tracking-wider uppercase">System Online</span>
            </div>
          </Link>

          {/* CENTER — Nav Pills */}
          <div className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold tracking-wide transition-all duration-150 ${
                    active
                      ? "bg-[#0D0D0F] text-white"
                      : "text-[#52525B] hover:text-[#0D0D0F] hover:bg-[#F4F4F5]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>

          {/* RIGHT — Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Industry filter — desktop only */}
            <select
              aria-label="Industry Filter"
              value={activeIndustry}
              onChange={(e) => handleHeaderIndustryChange(e.target.value)}
              className="hidden xl:block h-8 px-3 rounded-full border border-[#E4E4E7] bg-white text-[11px] font-medium text-[#3F3F46] focus:outline-none focus:border-[#0284C7] font-mono"
            >
              <option value="all">All Verticals</option>
              {industries.map((ind) => (
                <option key={ind.id} value={ind.id}>{ind.shortName}</option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="h-8 inline-flex items-center gap-1.5 px-3 rounded-full border border-[#E4E4E7] bg-white hover:bg-[#F4F4F5] text-[#3F3F46] text-[11px] font-semibold transition-colors"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Share / QR</span>
            </button>

            <Link
              href="/"
              className="h-8 inline-flex items-center px-3.5 rounded-full bg-[#0D0D0F] hover:bg-[#1C1C1E] text-white text-[11px] font-semibold tracking-wide transition-colors whitespace-nowrap"
            >
              Try Live HUD →
            </Link>

            {/* Mobile hamburger */}
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden p-1.5 rounded-full border border-[#E4E4E7] bg-white text-[#52525B]"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </nav>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden absolute top-[calc(100%_+_4px)] inset-x-4 rounded-2xl bg-white border border-[#E4E4E7] shadow-xl p-4 space-y-2">
            <nav className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`px-4 py-2.5 rounded-xl text-sm font-semibold tracking-wide ${
                      active ? "bg-[#0D0D0F] text-white" : "text-[#52525B] hover:bg-[#F4F4F5]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="pt-2 border-t border-[#F4F4F5] flex gap-2">
              <select
                value={activeIndustry}
                onChange={(e) => { handleHeaderIndustryChange(e.target.value); setMobileOpen(false); }}
                className="flex-1 h-9 px-3 rounded-xl border border-[#E4E4E7] bg-white text-xs text-[#3F3F46]"
              >
                <option value="all">All Verticals</option>
                {industries.map((ind) => (
                  <option key={ind.id} value={ind.id}>{ind.shortName}</option>
                ))}
              </select>
              <Link
                href="/industries?new=1"
                onClick={() => { window.dispatchEvent(new CustomEvent("visionmaint:open-industry-wizard")); setMobileOpen(false); }}
                className="h-9 inline-flex items-center px-4 rounded-xl bg-[#0D0D0F] text-white text-xs font-semibold"
              >
                + Add
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Page Content with top padding for fixed navbar */}
      <main className="flex-1 min-w-0 pt-[68px]">{children}</main>

      <ShareQrModal open={shareOpen} onClose={() => setShareOpen(false)} />
    </div>
  );
}
