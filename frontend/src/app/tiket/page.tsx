"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, Printer, Search, Ticket as TicketIcon } from "lucide-react";
import {
  ApiClientError,
  cancelTicket,
  getTicket,
  Ticket,
  updateTicketName,
} from "@/lib/api";
import { EVENTS } from "@/lib/events";
import { getSavedTicketRefs, SavedTicketRef } from "@/lib/storage";
import { TicketCard } from "@/components/TicketCard";

function MyTicketsContent() {
  const searchParams = useSearchParams();
  const [eventId, setEventId] = useState(EVENTS[0].id);
  const [ticketIdInput, setTicketIdInput] = useState("");
  const [recentRefs, setRecentRefs] = useState<SavedTicketRef[]>([]);

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const loadTicket = useCallback(async (evId: string, tId: string) => {
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const data = await getTicket(evId, tId);
      setTicket(data);
    } catch (err) {
      setTicket(null);
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Gagal memuat detail tiket.");
      }
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const saved = getSavedTicketRefs();
    setRecentRefs(saved);

    const qEvent = searchParams.get("eventId");
    const qTicket = searchParams.get("ticketId");
    if (qEvent && qTicket) {
      setEventId(qEvent);
      setTicketIdInput(qTicket);
      void loadTicket(qEvent, qTicket);
    } else if (saved.length > 0) {
      setEventId(saved[0].eventId);
      setTicketIdInput(saved[0].ticketId);
      void loadTicket(saved[0].eventId, saved[0].ticketId);
    }
  }, [loadTicket, searchParams]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketIdInput.trim()) return;
    await loadTicket(eventId, ticketIdInput.trim());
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
      setErrorMsg(err instanceof ApiClientError ? err.message : "Gagal memperbarui nama.");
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
      setNoticeMsg("Tiket berhasil dibatalkan.");
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Gagal membatalkan tiket.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="loket-card p-6">
        <h1 className="font-display text-2xl font-extrabold text-slate-900">Tiket Saya</h1>
        <p className="mt-1 text-sm text-slate-600">
          Lihat E-Ticket QR Anda, ubah nama peserta sebelum pembayaran, atau batalkan reservasi.
        </p>

        <form onSubmit={handleLookup} className="mt-4 grid gap-3 sm:grid-cols-[220px_1fr_auto]">
          <select
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
            aria-label="Pilih Acara"
            className="loket-input text-sm"
          >
            {EVENTS.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title.split(":")[0]}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={ticketIdInput}
            onChange={(e) => setTicketIdInput(e.target.value)}
            placeholder="Masukkan Kode Tiket (UUID)"
            aria-label="Kode Tiket"
            className="loket-input font-mono-code text-sm"
          />
          <button
            type="submit"
            disabled={busy || !ticketIdInput.trim()}
            className="loket-btn flex items-center justify-center gap-1.5 bg-[#0049CC] px-5 py-2.5 text-sm text-white hover:bg-[#003AA3]"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Cari Tiket
          </button>
        </form>

        {recentRefs.length > 0 && (
          <div className="mt-4 border-t border-slate-200 pt-3">
            <p className="text-xs font-semibold text-slate-500">Riwayat Pemesanan di Perangkat Ini:</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {recentRefs.map((ref) => (
                <button
                  key={`${ref.eventId}-${ref.ticketId}`}
                  type="button"
                  onClick={() => {
                    setEventId(ref.eventId);
                    setTicketIdInput(ref.ticketId);
                    void loadTicket(ref.eventId, ref.ticketId);
                  }}
                  className="loket-btn border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100"
                >
                  {ref.holderName} · {ref.tier}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {noticeMsg && (
        <div
          role="status"
          className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm font-medium text-blue-900"
        >
          {noticeMsg}
        </div>
      )}

      {ticket ? (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => window.print()}
              className="loket-btn flex items-center gap-1.5 border border-slate-300 bg-white px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              Cetak / Simpan PDF E-Ticket
            </button>
          </div>
          <TicketCard
            ticket={ticket}
            busy={busy}
            onUpdateName={handleUpdateName}
            onCancel={handleCancel}
          />
        </div>
      ) : (
        <div className="loket-card flex min-h-[240px] flex-col items-center justify-center p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[#0049CC]">
            <TicketIcon className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="font-display mt-3 text-lg font-bold text-slate-900">
            Belum Ada E-Ticket Ditampilkan
          </h2>
          <p className="mt-1 max-w-md text-sm text-slate-500">
            Masukkan kode tiket Anda di atas atau pilih dari riwayat pemesanan untuk membuka QR
            Code check-in.
          </p>
        </div>
      )}
    </div>
  );
}

export default function MyTicketsPage() {
  return (
    <Suspense fallback={<div className="loket-card p-8 text-center text-sm text-slate-500">Memuat tiket...</div>}>
      <MyTicketsContent />
    </Suspense>
  );
}

