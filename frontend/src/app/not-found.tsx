import Link from "next/link";
import { Ticket } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="loket-card mx-auto my-12 max-w-lg p-8 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[#0049CC]">
        <Ticket className="h-6 w-6" aria-hidden="true" />
      </div>
      <h1 className="font-display mt-4 text-2xl font-bold text-slate-900">
        Halaman Tidak Ditemukan
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Tautan yang Anda tuju tidak tersedia atau acara sudah dipindahkan.
      </p>
      <Link
        href="/"
        className="loket-btn mt-6 inline-block bg-[#0049CC] px-5 py-2.5 text-sm text-white hover:bg-[#003AA3]"
      >
        Kembali ke Beranda
      </Link>
    </div>
  );
}

