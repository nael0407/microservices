import type { Metadata } from "next";
import "./globals.css";
import { TopNav } from "@/components/TopNav";

export const metadata: Metadata = {
  title: "Seminar Cloud 2026 — Serverless Ticketing & QR Check-in",
  description: "Sistem reservasi tiket dan check-in QR berbasis AWS Lambda Function URL + Amazon S3.",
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
        <footer className="border-t-2 border-[#111111] bg-white px-4 py-3 text-center text-xs font-medium text-[#3F3F46]">
          Track C Serverless · Lambda Function URL + AWS Lambda + Amazon S3 Conditional Writes
        </footer>
      </body>
    </html>
  );
}

