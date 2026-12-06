"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Calendar, ShieldCheck, Ticket } from "lucide-react";

export function TopNav() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 bg-[#152955] text-white shadow-sm">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <Link href="/" className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0049CC] text-white">
            <Ticket className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-display text-lg font-extrabold leading-tight tracking-tight text-white">
              CloudTix
            </p>
            <p className="text-[11px] font-medium text-blue-200">Platform Tiket & Manajemen Acara</p>
          </div>
        </Link>

        <nav aria-label="Navigasi utama" className="flex flex-wrap items-center gap-2">
          <Link
            href="/"
            className={`loket-btn flex items-center gap-1.5 px-3.5 py-2 text-sm ${
              pathname === "/"
                ? "bg-[#0049CC] text-white"
                : "bg-white/10 text-blue-100 hover:bg-white/20"
            }`}
          >
            <Calendar className="h-4 w-4" aria-hidden="true" />
            Jelajah Acara
          </Link>
          <Link
            href="/tiket"
            className={`loket-btn flex items-center gap-1.5 px-3.5 py-2 text-sm ${
              pathname === "/tiket"
                ? "bg-[#0049CC] text-white"
                : "bg-white/10 text-blue-100 hover:bg-white/20"
            }`}
          >
            <Ticket className="h-4 w-4" aria-hidden="true" />
            Tiket Saya
          </Link>
          <Link
            href="/admin"
            className={`loket-btn flex items-center gap-1.5 px-3.5 py-2 text-sm ${
              pathname === "/admin"
                ? "bg-[#0049CC] text-white"
                : "bg-white/10 text-blue-100 hover:bg-white/20"
            }`}
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Portal Panitia
          </Link>
        </nav>
      </div>
    </header>
  );
}
