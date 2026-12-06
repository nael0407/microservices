"use client";

import { useState } from "react";
import { AlertTriangle, RefreshCw, Search, Ticket as TicketIcon } from "lucide-react";
import {
  ApiClientError,
  cancelTicket,
  createTicket,
  getTicket,
  Ticket,
  TicketTier,
  updateTicketName,
} from "@/lib/api";
import { TicketCard } from "@/components/TicketCard";

function generateUuid(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

export default function ParticipantPage() {
  const [eventId, setEventId] = useState("seminar-cloud-2026");
  const [holderName, setHolderName] = useState("");
  const [holderContact, setHolderContact] = useState("");
  const [tier, setTier] = useState<TicketTier>("REG");
  const [idemKey, setIdemKey] = useState<string>(() => generateUuid());

  const [lookupId, setLookupId] = useState("");
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const { status, ticket: created } = await createTicket(
        eventId.trim() || "seminar-cloud-2026",
        { holderName, holderContact, tier },
        idemKey
      );
      setTicket(created);
      setLookupId(created.ticketId);
      setNoticeMsg(
        status === 200
          ? "Idempotency-Key yang sama terdeteksi: mengembalikan tiket yang sudah ada tanpa duplikat (HTTP 200)."
          : "Tiket berhasil dipesan (HTTP 201). Simpan Ticket ID atau QR untuk check-in."
      );
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(`[${err.code}] ${err.message}`);
      } else {
        setErrorMsg("Gagal menghubungi server backend.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupId.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const found = await getTicket(eventId.trim() || "seminar-cloud-2026", lookupId.trim());
      setTicket(found);
      setNoticeMsg("Detail tiket berhasil dimuat dari Amazon S3.");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(`[${err.code}] ${err.message}`);
      } else {
        setErrorMsg("Gagal mengambil detail tiket.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateName = async (newName: string) => {
    if (!ticket) return;
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const updated = await updateTicketName(ticket.eventId, ticket.ticketId, newName);
      setTicket(updated);
      setNoticeMsg("Nama pemegang tiket berhasil diperbarui.");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(`[${err.code}] ${err.message}`);
      } else {
        setErrorMsg("Gagal memperbarui nama tiket.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!ticket) return;
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const cancelled = await cancelTicket(ticket.eventId, ticket.ticketId);
      setTicket(cancelled);
      setNoticeMsg("Tiket berhasil dibatalkan (soft delete → cancelled).");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(`[${err.code}] ${err.message}`);
      } else {
        setErrorMsg("Gagal membatalkan tiket.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="brutal-box bg-white p-5 sm:p-6">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#111111] sm:text-4xl">
          Reservasi Tiket & E-Ticket QR
        </h1>
        <p className="mt-2 max-w-2xl text-sm font-medium text-[#3F3F46]">
          Pesan tiket acara kampus secara langsung ke backend Serverless (Lambda Function URL +
          Amazon S3). Setiap tiket dilengkapi token HMAC-SHA256 dan kunci idempotensi.
        </p>
      </section>

      {errorMsg && (
        <div
          role="alert"
          className="brutal-box-sm flex items-start gap-2.5 bg-[#FF4D00] p-4 text-sm font-bold text-white"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {noticeMsg && (
        <div
          role="status"
          className="brutal-box-sm bg-[#FFE500] p-4 text-sm font-bold text-[#111111]"
        >
          {noticeMsg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="brutal-box bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b-2 border-[#111111] pb-3">
            <h2 className="font-display text-xl font-extrabold">Pesan Tiket Baru</h2>
            <TicketIcon className="h-5 w-5" aria-hidden="true" />
          </div>

          <form onSubmit={handleCreate} className="mt-4 space-y-4">
            <div>
              <label htmlFor="event-id" className="block text-xs font-bold uppercase">
                Event ID
              </label>
              <input
                id="event-id"
                type="text"
                value={eventId}
                onChange={(e) => setEventId(e.target.value)}
                required
                className="brutal-input font-mono-code mt-1 text-sm"
              />
            </div>

            <div>
              <label htmlFor="holder-name" className="block text-xs font-bold uppercase">
                Nama Lengkap
              </label>
              <input
                id="holder-name"
                type="text"
                value={holderName}
                onChange={(e) => setHolderName(e.target.value)}
                placeholder="Natanael Sebastian"
                maxLength={100}
                required
                className="brutal-input mt-1"
              />
            </div>

            <div>
              <label htmlFor="holder-contact" className="block text-xs font-bold uppercase">
                Nomor HP (6–32 digit angka)
              </label>
              <input
                id="holder-contact"
                type="tel"
                value={holderContact}
                onChange={(e) => setHolderContact(e.target.value)}
                placeholder="081234567890"
                pattern="[0-9]{6,32}"
                required
                className="brutal-input font-mono-code mt-1"
              />
            </div>

            <div>
              <span className="block text-xs font-bold uppercase">Kategori Tiket</span>
              <div className="mt-1.5 grid grid-cols-2 gap-3">
                {(["REG", "VIP"] as TicketTier[]).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setTier(option)}
                    className={`brutal-btn py-2.5 text-sm ${
                      tier === option ? "bg-[#FFE500] text-[#111111]" : "bg-white text-[#111111]"
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-2 border-dashed border-[#111111] bg-[#F5F2EB] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase text-[#3F3F46]">
                  Idempotency-Key
                </span>
                <button
                  type="button"
                  onClick={() => setIdemKey(generateUuid())}
                  className="flex items-center gap-1 text-xs font-bold underline cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  Key Baru
                </button>
              </div>
              <p className="font-mono-code mt-1 truncate text-xs text-[#111111]">{idemKey}</p>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="brutal-btn w-full bg-[#FFE500] py-3 text-base text-[#111111]"
            >
              {busy ? "Memproses..." : "Pesan Tiket Sekarang"}
            </button>
          </form>
        </section>

        <section className="space-y-5 lg:col-span-7">
          <div className="brutal-box bg-white p-5">
            <h2 className="font-display text-xl font-extrabold">Cari / Cek Status Tiket</h2>
            <form onSubmit={handleLookup} className="mt-3 flex flex-col gap-2.5 sm:flex-row">
              <input
                type="text"
                value={lookupId}
                onChange={(e) => setLookupId(e.target.value)}
                placeholder="Masukkan Ticket ID (UUID / Idempotency-Key)"
                aria-label="Ticket ID"
                className="brutal-input font-mono-code flex-1 text-sm"
              />
              <button
                type="submit"
                disabled={busy || !lookupId.trim()}
                className="brutal-btn flex items-center justify-center gap-1.5 bg-[#111111] px-5 py-2.5 text-sm text-[#FFE500]"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                Cek Tiket
              </button>
            </form>
          </div>

          {ticket ? (
            <TicketCard
              ticket={ticket}
              busy={busy}
              onUpdateName={handleUpdateName}
              onCancel={handleCancel}
            />
          ) : (
            <div className="brutal-box flex min-h-[260px] flex-col items-center justify-center bg-white p-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center border-2 border-[#111111] bg-[#F5F2EB]">
                <TicketIcon className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="font-display mt-3 text-lg font-extrabold">Belum Ada Tiket Dipilih</h3>
              <p className="mt-1 max-w-md text-sm text-[#3F3F46]">
                Pesan tiket baru di formulir sebelah kiri atau masukkan Ticket ID di atas untuk
                menampilkan E-Ticket dan QR Code.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

