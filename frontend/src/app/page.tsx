"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  MapPin,
  Ticket as TicketIcon,
} from "lucide-react";
import { ApiClientError, createTicket, Ticket, TicketTier } from "@/lib/api";
import { EVENTS } from "@/lib/events";
import { saveTicketRef } from "@/lib/storage";
import { TicketCard } from "@/components/TicketCard";

function generateUuid(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `tix-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

export default function EventDiscoveryPage() {
  const [selectedEventId, setSelectedEventId] = useState(EVENTS[0].id);
  const activeEvent = EVENTS.find((ev) => ev.id === selectedEventId) || EVENTS[0];

  const [holderName, setHolderName] = useState("");
  const [holderContact, setHolderContact] = useState("");
  const [tier, setTier] = useState<TicketTier>("REG");
  const [idemKey, setIdemKey] = useState("");

  const [createdTicket, setCreatedTicket] = useState<Ticket | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setIdemKey(generateUuid());
  }, [selectedEventId]);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const { ticket } = await createTicket(
        activeEvent.id,
        { holderName, holderContact, tier },
        idemKey
      );
      setCreatedTicket(ticket);
      saveTicketRef({
        eventId: ticket.eventId,
        ticketId: ticket.ticketId,
        holderName: ticket.holderName,
        tier: ticket.tier,
        savedAt: ticket.createdAt,
      });
      setHolderName("");
      setHolderContact("");
      setIdemKey(generateUuid());
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Terjadi kendala koneksi saat memesan tiket. Silakan coba lagi.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Acara Pilihan Kampus
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pilih acara dan amankan E-Ticket Anda secara instan.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {EVENTS.map((ev) => (
            <button
              key={ev.id}
              type="button"
              onClick={() => {
                setSelectedEventId(ev.id);
                setCreatedTicket(null);
                setErrorMsg(null);
              }}
              className={`loket-btn px-3.5 py-2 text-xs sm:text-sm ${
                selectedEventId === ev.id
                  ? "bg-[#152955] text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {ev.category}
            </button>
          ))}
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl bg-[#152955] p-6 text-white shadow-sm sm:p-8">
        <span className="inline-block rounded-full bg-[#0049CC] px-3 py-1 text-xs font-semibold text-white">
          {activeEvent.category}
        </span>
        <h2 className="font-display mt-3 max-w-3xl text-2xl font-extrabold tracking-tight sm:text-4xl">
          {activeEvent.title}
        </h2>
        <div className="mt-5 grid gap-3 text-sm text-blue-100 sm:grid-cols-3">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 shrink-0 text-blue-300" aria-hidden="true" />
            <span>{activeEvent.dateLabel}</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 shrink-0 text-blue-300" aria-hidden="true" />
            <span>{activeEvent.timeLabel}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-blue-300" aria-hidden="true" />
            <span>{activeEvent.venue}</span>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2 border-t border-white/15 pt-4 text-xs text-blue-200">
          <Building2 className="h-4 w-4 shrink-0 text-blue-300" aria-hidden="true" />
          <span>Diselenggarakan oleh {activeEvent.organizer}</span>
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <section className="loket-card p-6">
            <h3 className="font-display text-lg font-bold text-slate-900">Deskripsi Acara</h3>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{activeEvent.summary}</p>
            <ul className="mt-4 space-y-2">
              {activeEvent.highlights.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-slate-700">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#0049CC]"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="loket-card p-6">
            <h3 className="font-display text-lg font-bold text-slate-900">Jadwal & Sesi</h3>
            <div className="mt-4 divide-y divide-slate-200">
              {activeEvent.schedule.map((slot) => (
                <div key={slot.time} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{slot.topic}</p>
                    <p className="text-xs text-slate-500">{slot.speaker}</p>
                  </div>
                  <span className="font-mono-code shrink-0 text-xs font-semibold text-[#0049CC]">
                    {slot.time}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="loket-card p-6">
            <h3 className="font-display text-lg font-bold text-slate-900">Syarat & Ketentuan</h3>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-600">
              <li>Tiket yang sudah dipesan wajib dikonfirmasi pembayarannya sebelum batas waktu habis.</li>
              <li>E-Ticket dilengkapi tanda tangan digital unik dan hanya berlaku untuk satu kali check-in.</li>
              <li>Perubahan nama pemegang tiket atau pembatalan dapat dilakukan melalui halaman Tiket Saya.</li>
            </ul>
          </section>
        </div>

        <aside className="lg:col-span-5">
          <div className="loket-card sticky top-24 p-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <h3 className="font-display text-lg font-bold text-slate-900">Pilih & Pesan Tiket</h3>
              <TicketIcon className="h-5 w-5 text-[#0049CC]" aria-hidden="true" />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleCheckout} className="mt-4 space-y-4">
              <div className="space-y-2.5">
                <span className="block text-xs font-semibold text-slate-700">Kategori Tiket</span>
                {(["REG", "VIP"] as TicketTier[]).map((tierKey) => {
                  const info = activeEvent.tiers[tierKey];
                  const selected = tier === tierKey;
                  return (
                    <button
                      key={tierKey}
                      type="button"
                      onClick={() => setTier(tierKey)}
                      className={`loket-btn flex w-full items-center justify-between border p-3.5 text-left ${
                        selected
                          ? "border-[#0049CC] bg-blue-50/70 ring-2 ring-[#0049CC]/20"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900">{info.name}</p>
                        <p className="mt-0.5 text-xs font-normal text-slate-500">{info.perks}</p>
                      </div>
                      <span className="font-display text-sm font-extrabold text-[#0049CC]">
                        {info.priceLabel}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div>
                <label htmlFor="holder-name" className="block text-xs font-semibold text-slate-700">
                  Nama Lengkap Peserta
                </label>
                <input
                  id="holder-name"
                  type="text"
                  value={holderName}
                  onChange={(e) => setHolderName(e.target.value)}
                  placeholder="Masukkan nama sesuai identitas"
                  maxLength={100}
                  required
                  className="loket-input mt-1"
                />
              </div>

              <div>
                <label
                  htmlFor="holder-contact"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Nomor WhatsApp / HP
                </label>
                <input
                  id="holder-contact"
                  type="tel"
                  value={holderContact}
                  onChange={(e) => setHolderContact(e.target.value)}
                  placeholder="081234567890"
                  pattern="[0-9]{6,32}"
                  required
                  className="loket-input font-mono-code mt-1"
                />
              </div>

              <button
                type="submit"
                disabled={busy || !idemKey}
                className="loket-btn w-full bg-[#0049CC] py-3 text-sm text-white hover:bg-[#003AA3]"
              >
                {busy ? "Memproses Pemesanan..." : `Pesan ${activeEvent.tiers[tier].name}`}
              </button>
            </form>

            {createdTicket && (
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-sm font-bold text-emerald-900">Pemesanan Berhasil!</p>
                <p className="mt-1 text-xs text-emerald-800">
                  Kode Tiket: <span className="font-mono-code font-semibold">{createdTicket.ticketId}</span>
                </p>
                <Link
                  href={`/tiket?eventId=${encodeURIComponent(createdTicket.eventId)}&ticketId=${encodeURIComponent(createdTicket.ticketId)}`}
                  className="loket-btn mt-3 inline-block bg-emerald-600 px-4 py-2 text-xs text-white hover:bg-emerald-700"
                >
                  Buka E-Ticket & QR Code
                </Link>
              </div>
            )}
          </div>
        </aside>
      </div>

      {createdTicket && (
        <section className="space-y-3">
          <h3 className="font-display text-xl font-bold text-slate-900">E-Ticket Terbaru Anda</h3>
          <TicketCard
            ticket={createdTicket}
            onUpdateName={async () => {}}
            onCancel={async () => {}}
          />
        </section>
      )}
    </div>
  );
}
