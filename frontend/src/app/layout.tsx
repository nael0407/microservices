import type { Metadata } from "next";
import "./globals.css";
import { TopNav } from "@/components/TopNav";

export const metadata: Metadata = {
  title: "CloudTix — Platform Reservasi Tiket & E-Ticket Acara",
  description: "Pesan tiket acara kampus, kelola E-Ticket QR Anda, dan lakukan check-in cepat di lokasi.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@700;800&family=JetBrains+Mono:wght@400;600;700&family=Work+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="min-h-screen flex flex-col antialiased">
        <TopNav />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>
        <footer className="border-t border-slate-200 bg-[#152955] px-4 py-6 text-blue-100">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 text-xs sm:flex-row">
            <p className="font-semibold text-white">CloudTix — Solusi E-Ticketing Acara Kampus</p>
            <p className="text-blue-200">
              © 2026 CloudTix. Seluruh tiket dilindungi verifikasi tanda tangan digital.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
