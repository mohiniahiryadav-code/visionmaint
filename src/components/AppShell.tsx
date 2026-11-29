"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, QrCode, X } from "lucide-react";
import { useEffect, useState } from "react";
import { ShareQrModal } from "./ShareQrModal";

const NAV_ITEMS = [
  { href: "/", label: "Command Console" },
  { href: "/industries", label: "Industries" },
  { href: "/glasses", label: "Smart Glasses & Cost" },
  { href: "/records", label: "Maintenance Logs" },
  { href: "/firmware", label: "ESP32 Setup" },
];

function BrandMark() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="28" height="28" rx="14" fill="#0B0D10" />
      <rect
        x="5.5"
        y="9.5"
        width="7.5"
        height="5.5"
        rx="1.5"
        stroke="#FFFFFF"
        strokeWidth="1.6"
      />
      <rect
        x="15"
        y="9.5"
        width="7.5"
        height="5.5"
        rx="1.5"
        stroke="#7DD3FC"
        strokeWidth="1.6"
      />
      <path d="M13 12.2H15" stroke="#FFFFFF" strokeWidth="1.6" />
      <path
        d="M7 19H21"
        stroke="#94A3B8"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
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
  const [activeIndustry, setActiveIndustry] = useState("all");

  useEffect(() => {
    const syncHandler = (e: Event) => {
      const custom = e as CustomEvent<string>;
      if (custom.detail) setActiveIndustry(custom.detail);
    };
    window.addEventListener("visionmaint:industry-changed", syncHandler);
    return () =>
      window.removeEventListener("visionmaint:industry-changed", syncHandler);
  }, []);

  const handleHeaderIndustryChange = (nextId: string) => {
    setActiveIndustry(nextId);
    window.dispatchEvent(
      new CustomEvent("visionmaint:select-industry", { detail: nextId })
    );
    if (pathname !== "/") {
      router.push(
        nextId === "all" ? "/" : `/?industry=${encodeURIComponent(nextId)}`
      );
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Floating Frosted Glass Enterprise Header */}
      <header className="no-print sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-[#D8E1EC]">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand + Horizontal Links */}
          <div className="flex items-center gap-6 min-w-0">
            <Link href="/" className="flex items-center gap-2.5 shrink-0">
              <BrandMark />
              <div className="leading-none">
                <div className="font-display text-[15px] font-bold tracking-tight text-[#0F172A]">
                  VISIONMAINT <span className="font-medium text-[#475569]">XR</span>
                </div>
                <div className="font-display text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[#64748B] mt-1">
                  SMART GLASSES OPS
                </div>
              </div>
            </Link>

            <nav className="hidden xl:flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`whitespace-nowrap px-3.5 py-2 text-[13px] font-medium rounded-full transition-colors ${
                      active
                        ? "bg-[#0B0D10] text-white"
                        : "text-[#475569] hover:text-[#0F172A] hover:bg-white/90"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right Controls: WS status + Industry dropdown + Black Pill CTA */}
          <div className="hidden xl:flex items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#D8E1EC] bg-white/90">
              <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
              <span className="font-display text-[10px] font-semibold uppercase tracking-[0.14em] text-[#334155]">
                HUD LIVE
              </span>
            </div>

            <select
              aria-label="Active Industry Filter"
              value={activeIndustry}
              onChange={(e) => handleHeaderIndustryChange(e.target.value)}
              className="h-9 px-3.5 rounded-full border border-[#D8E1EC] bg-white text-xs font-medium text-[#0F172A] focus:outline-none focus:border-[#1D4E78]"
            >
              <option value="all">Industry: All Verticals</option>
              {industries.map((ind) => (
                <option key={ind.id} value={ind.id}>
                  Industry: {ind.shortName}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="whitespace-nowrap h-9 inline-flex items-center gap-1.5 px-3.5 rounded-full border border-[#D8E1EC] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-xs font-semibold transition-colors"
            >
              <QrCode className="h-3.5 w-3.5" />
              Share / QR
            </button>

            <Link
              href="/industries?new=1"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("visionmaint:open-industry-wizard")
                )
              }
              className="whitespace-nowrap h-9 inline-flex items-center px-4 rounded-full bg-[#0B0D10] hover:bg-[#1E293B] text-white text-xs font-semibold transition-colors"
            >
              + Add Industry
            </Link>
          </div>

          {/* Mobile / Tablet Actions */}
          <div className="xl:hidden flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#D8E1EC] bg-white text-xs font-semibold text-[#0F172A]"
            >
              <QrCode className="h-3.5 w-3.5" /> QR
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="p-2 rounded-full border border-[#D8E1EC] bg-white text-[#475569] hover:text-[#0F172A]"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Drawer */}
        {mobileOpen && (
          <div className="xl:hidden border-t border-[#D8E1EC] bg-white px-4 py-3 space-y-2">
            <nav className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`px-3.5 py-2 rounded-full text-sm font-medium ${
                      active
                        ? "bg-[#0B0D10] text-white"
                        : "text-[#475569] hover:bg-[#F1F5F9]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="pt-2 border-t border-[#D8E1EC] flex items-center gap-2">
              <select
                value={activeIndustry}
                onChange={(e) => {
                  handleHeaderIndustryChange(e.target.value);
                  setMobileOpen(false);
                }}
                className="flex-1 h-9 px-3 rounded-full border border-[#D8E1EC] bg-white text-xs text-[#0F172A]"
              >
                <option value="all">All Industries</option>
                {industries.map((ind) => (
                  <option key={ind.id} value={ind.id}>
                    {ind.shortName}
                  </option>
                ))}
              </select>
              <Link
                href="/industries?new=1"
                onClick={() => {
                  window.dispatchEvent(
                    new CustomEvent("visionmaint:open-industry-wizard")
                  );
                  setMobileOpen(false);
                }}
                className="h-9 inline-flex items-center px-4 rounded-full bg-[#0B0D10] text-white text-xs font-semibold"
              >
                + Add Industry
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0">{children}</main>

      <ShareQrModal open={shareOpen} onClose={() => setShareOpen(false)} />
    </div>
  );
}
