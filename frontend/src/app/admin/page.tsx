"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, KeyRound, RefreshCw, ScanLine } from "lucide-react";
import {
  ApiClientError,
  checkInTicket,
  confirmTicketPaid,
  listTickets,
  Ticket,
} from "@/lib/api";

const ADMIN_KEY_STORAGE = "ticketing_admin_api_key";

export default function AdminPage() {
  const [eventId, setEventId] = useState("seminar-cloud-2026");
  const [adminKey, setAdminKey] = useState("");
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>("all");

  const [scanTicketId, setScanTicketId] = useState("");
  const [scanSignature, setScanSignature] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  useEffect(() => {
    const saved = window.sessionStorage.getItem(ADMIN_KEY_STORAGE);
    if (saved) setAdminKey(saved);
  }, []);

  const handleAdminKeyChange = (val: string) => {
    setAdminKey(val);
    if (val) {
      window.sessionStorage.setItem(ADMIN_KEY_STORAGE, val);
    } else {
      window.sessionStorage.removeItem(ADMIN_KEY_STORAGE);
    }
  };

  const loadList = useCallback(async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const rows = await listTickets(eventId.trim() || "seminar-cloud-2026", 50);
      setTickets(rows);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(`[${err.code}] ${err.message}`);
      } else {
        setErrorMsg("Gagal memuat daftar tiket.");
      }
    } finally {
      setBusy(false);
    }
  }, [eventId]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const handleConfirmPaid = async (ticketId: string) => {
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const updated = await confirmTicketPaid(eventId.trim() || "seminar-cloud-2026", ticketId, adminKey);
      setNoticeMsg(`Tiket ${updated.ticketId} berhasil dikonfirmasi PAID.`);
      await loadList();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(`[${err.code}] ${err.message}`);
        if (err.code === "TICKET_EXPIRED") {
          await loadList();
        }
      } else {
        setErrorMsg("Gagal mengonfirmasi pembayaran.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      let targetId = scanTicketId.trim();
      let targetSig = scanSignature.trim();
      if (targetId.startsWith("{")) {
        const parsed = JSON.parse(targetId) as { ticketId?: string; signature?: string };
        targetId = parsed.ticketId || targetId;
        targetSig = parsed.signature || targetSig;
      }
      const updated = await checkInTicket(
        eventId.trim() || "seminar-cloud-2026",
        targetId,
        targetSig,
        adminKey
      );
      setNoticeMsg(
        `Check-in BERHASIL untuk ${updated.holderName} (${updated.ticketId}) pada ${updated.checkedInAt}.`
      );
      await loadList();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(`[${err.code}] ${err.message}`);
      } else {
        setErrorMsg("Gagal memproses check-in.");
      }
    } finally {
      setBusy(false);
    }
  };

  const visibleTickets =
    filterStatus === "all" ? tickets : tickets.filter((t) => t.status === filterStatus);

  const countBy = (st: string) => tickets.filter((t) => t.status === st).length;

  return (
    <div className="space-y-6">
      <section className="brutal-box bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#111111]">
              Panel Panitia & Gatekeeper Check-in
            </h1>
            <p className="mt-1 text-sm font-medium text-[#3F3F46]">
              Konfirmasi pembayaran (paid) dan validasi check-in (HMAC-SHA256 + IfMatch ETag).
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void loadList()}
            className="brutal-btn flex items-center gap-1.5 bg-[#FFE500] px-4 py-2 text-sm"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Muat Ulang Data
          </button>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="admin-event-id" className="block text-xs font-bold uppercase">
              Event ID
            </label>
            <input
              id="admin-event-id"
              type="text"
              value={eventId}
              onChange={(e) => setEventId(e.target.value)}
              className="brutal-input font-mono-code mt-1 text-sm"
            />
          </div>
          <div>
            <label htmlFor="admin-api-key" className="flex items-center gap-1.5 text-xs font-bold uppercase">
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              X-API-Key Panitia
            </label>
            <input
              id="admin-api-key"
              type="password"
              value={adminKey}
              onChange={(e) => handleAdminKeyChange(e.target.value)}
              placeholder="Masukkan ADMIN_API_KEY"
              className="brutal-input font-mono-code mt-1 text-sm"
            />
          </div>
        </div>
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
          className="brutal-box-sm flex items-start gap-2.5 bg-[#16A34A] p-4 text-sm font-bold text-white"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{noticeMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="brutal-box-sm bg-[#FFE500] p-3.5">
          <p className="text-xs font-bold uppercase">Reserved</p>
          <p className="font-display font-mono-code text-2xl font-extrabold">{countBy("reserved")}</p>
        </div>
        <div className="brutal-box-sm bg-[#2563EB] p-3.5 text-white">
          <p className="text-xs font-bold uppercase">Paid</p>
          <p className="font-display font-mono-code text-2xl font-extrabold">{countBy("paid")}</p>
        </div>
        <div className="brutal-box-sm bg-[#16A34A] p-3.5 text-white">
          <p className="text-xs font-bold uppercase">Checked-in</p>
          <p className="font-display font-mono-code text-2xl font-extrabold">
            {countBy("checked-in")}
          </p>
        </div>
        <div className="brutal-box-sm bg-[#111111] p-3.5 text-white">
          <p className="text-xs font-bold uppercase">Cancelled / Expired</p>
          <p className="font-display font-mono-code text-2xl font-extrabold">
            {countBy("cancelled") + countBy("expired")}
          </p>
        </div>
      </div>

      <section className="brutal-box bg-white p-5">
        <div className="flex items-center gap-2 border-b-2 border-[#111111] pb-3">
          <ScanLine className="h-5 w-5" aria-hidden="true" />
          <h2 className="font-display text-xl font-extrabold">Scanner Check-in Gerbang</h2>
        </div>

        <form onSubmit={handleCheckIn} className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <input
            type="text"
            value={scanTicketId}
            onChange={(e) => setScanTicketId(e.target.value)}
            placeholder="Ticket ID (atau paste JSON QR)"
            required
            aria-label="Ticket ID untuk check-in"
            className="brutal-input font-mono-code text-sm"
          />
          <input
            type="text"
            value={scanSignature}
            onChange={(e) => setScanSignature(e.target.value)}
            placeholder="HMAC-SHA256 Signature"
            aria-label="Signature tiket"
            className="brutal-input font-mono-code text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="brutal-btn bg-[#16A34A] px-5 py-2.5 text-sm text-white"
          >
            Validasi & Check-in
          </button>
        </form>
      </section>

      <section className="brutal-box overflow-hidden bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#111111] bg-[#F5F2EB] px-5 py-3.5">
          <h2 className="font-display text-lg font-extrabold">
            Daftar Tiket ({visibleTickets.length})
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {["all", "reserved", "paid", "checked-in", "cancelled", "expired"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                className={`brutal-btn px-2.5 py-1 text-xs uppercase ${
                  filterStatus === st ? "bg-[#111111] text-[#FFE500]" : "bg-white text-[#111111]"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-[#111111] bg-white text-xs font-extrabold uppercase">
                <th className="px-4 py-3">Pemegang</th>
                <th className="px-4 py-3">Tier</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Ticket ID</th>
                <th className="px-4 py-3 text-right">Aksi Panitia</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-[#111111]">
              {visibleTickets.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-[#3F3F46]">
                    Belum ada tiket untuk filter ini.
                  </td>
                </tr>
              ) : (
                visibleTickets.map((t) => (
                  <tr key={t.ticketId} className="hover:bg-[#FFFDF0]">
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#111111]">{t.holderName}</p>
                      <p className="font-mono-code text-xs text-[#3F3F46]">{t.holderContact}</p>
                    </td>
                    <td className="px-4 py-3 font-mono-code font-bold">{t.tier}</td>
                    <td className="px-4 py-3 font-mono-code text-xs font-extrabold uppercase">
                      {t.status}
                    </td>
                    <td className="px-4 py-3 font-mono-code text-xs">{t.ticketId}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        {t.status === "reserved" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleConfirmPaid(t.ticketId)}
                            className="brutal-btn bg-[#2563EB] px-3 py-1.5 text-xs text-white"
                          >
                            Confirm Paid
                          </button>
                        )}
                        {t.status === "paid" && (
                          <button
                            type="button"
                            onClick={() => {
                              setScanTicketId(t.ticketId);
                              setScanSignature(t.signature);
                            }}
                            className="brutal-btn bg-[#FFE500] px-3 py-1.5 text-xs text-[#111111]"
                          >
                            Isi Scanner
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

