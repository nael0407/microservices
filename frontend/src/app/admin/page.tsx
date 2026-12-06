"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, KeyRound, RefreshCw, ScanLine, Search } from "lucide-react";
import {
  ApiClientError,
  checkInTicket,
  confirmTicketPaid,
  listTickets,
  Ticket,
} from "@/lib/api";
import { EVENTS } from "@/lib/events";

const ADMIN_KEY_STORAGE = "ticketing_admin_api_key";

export default function AdminPage() {
  const [eventId, setEventId] = useState(EVENTS[0].id);
  const [adminKey, setAdminKey] = useState("");
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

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
      const rows = await listTickets(eventId, 100);
      setTickets(rows);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Gagal memuat daftar peserta.");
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
      const updated = await confirmTicketPaid(eventId, ticketId, adminKey);
      setNoticeMsg(`Pembayaran tiket ${updated.holderName} (${updated.ticketId}) dikonfirmasi.`);
      await loadList();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
        if (err.code === "TICKET_EXPIRED") await loadList();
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
      const updated = await checkInTicket(eventId, targetId, targetSig, adminKey);
      setNoticeMsg(`Check-in berhasil: ${updated.holderName} (${updated.tier}).`);
      setScanTicketId("");
      setScanSignature("");
      await loadList();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Gagal memproses check-in.");
    } finally {
      setBusy(false);
    }
  };

  const visibleTickets = tickets.filter((t) => {
    const matchStatus = filterStatus === "all" || t.status === filterStatus;
    const q = searchQuery.trim().toLowerCase();
    const matchSearch =
      !q ||
      t.holderName.toLowerCase().includes(q) ||
      t.holderContact.includes(q) ||
      t.ticketId.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const countBy = (st: string) => tickets.filter((t) => t.status === st).length;

  return (
    <div className="space-y-6">
      <section className="loket-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
              Portal Panitia & Gatekeeper
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Kelola konfirmasi pembayaran peserta dan validasi tiket masuk acara.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void loadList()}
            className="loket-btn flex items-center gap-1.5 bg-[#0049CC] px-4 py-2 text-sm text-white hover:bg-[#003AA3]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Muat Ulang
          </button>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="admin-event-id" className="block text-xs font-semibold text-slate-700">
              Pilih Acara
            </label>
            <select
              id="admin-event-id"
              value={eventId}
              onChange={(e) => setEventId(e.target.value)}
              className="loket-input mt-1 text-sm"
            >
              {EVENTS.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="admin-api-key"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              Kunci Akses Panitia
            </label>
            <input
              id="admin-api-key"
              type="password"
              value={adminKey}
              onChange={(e) => handleAdminKeyChange(e.target.value)}
              placeholder="Masukkan kunci akses panitia"
              className="loket-input font-mono-code mt-1 text-sm"
            />
          </div>
        </div>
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
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
          <span>{noticeMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="loket-card p-4">
          <p className="text-xs font-semibold text-slate-500">Menunggu Bayar</p>
          <p className="font-display font-mono-code mt-1 text-2xl font-bold text-amber-600">
            {countBy("reserved")}
          </p>
        </div>
        <div className="loket-card p-4">
          <p className="text-xs font-semibold text-slate-500">Lunas (Paid)</p>
          <p className="font-display font-mono-code mt-1 text-2xl font-bold text-[#0049CC]">
            {countBy("paid")}
          </p>
        </div>
        <div className="loket-card p-4">
          <p className="text-xs font-semibold text-slate-500">Sudah Check-in</p>
          <p className="font-display font-mono-code mt-1 text-2xl font-bold text-emerald-600">
            {countBy("checked-in")}
          </p>
        </div>
        <div className="loket-card p-4">
          <p className="text-xs font-semibold text-slate-500">Batal / Kedaluwarsa</p>
          <p className="font-display font-mono-code mt-1 text-2xl font-bold text-slate-600">
            {countBy("cancelled") + countBy("expired")}
          </p>
        </div>
      </div>

      <section className="loket-card p-5">
        <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
          <ScanLine className="h-5 w-5 text-[#0049CC]" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-slate-900">Check-in Gerbang Masuk</h2>
        </div>

        <form onSubmit={handleCheckIn} className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <input
            type="text"
            value={scanTicketId}
            onChange={(e) => setScanTicketId(e.target.value)}
            placeholder="Kode Tiket atau hasil scan QR"
            required
            aria-label="Kode Tiket untuk check-in"
            className="loket-input font-mono-code text-sm"
          />
          <input
            type="text"
            value={scanSignature}
            onChange={(e) => setScanSignature(e.target.value)}
            placeholder="Kode Verifikasi Tanda Tangan"
            aria-label="Kode verifikasi tiket"
            className="loket-input font-mono-code text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="loket-btn bg-emerald-600 px-5 py-2.5 text-sm text-white hover:bg-emerald-700"
          >
            Validasi & Check-in
          </button>
        </form>
      </section>

      <section className="loket-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, HP, atau kode..."
              aria-label="Cari peserta"
              className="loket-input py-1.5 pl-9 text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {["all", "reserved", "paid", "checked-in", "cancelled", "expired"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                className={`loket-btn px-3 py-1 text-xs capitalize ${
                  filterStatus === st
                    ? "bg-[#152955] text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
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
              <tr className="border-b border-slate-200 bg-white text-xs font-semibold uppercase text-slate-500">
                <th className="px-4 py-3">Peserta</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Kode Tiket</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {visibleTickets.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">
                    Tidak ada data peserta yang sesuai.
                  </td>
                </tr>
              ) : (
                visibleTickets.map((t) => (
                  <tr key={t.ticketId} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{t.holderName}</p>
                      <p className="font-mono-code text-xs text-slate-500">{t.holderContact}</p>
                    </td>
                    <td className="px-4 py-3 font-mono-code font-semibold text-slate-700">
                      {t.tier}
                    </td>
                    <td className="px-4 py-3 font-mono-code text-xs font-semibold uppercase text-slate-700">
                      {t.status}
                    </td>
                    <td className="px-4 py-3 font-mono-code text-xs text-slate-600">
                      {t.ticketId}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        {t.status === "reserved" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleConfirmPaid(t.ticketId)}
                            className="loket-btn bg-[#0049CC] px-3 py-1.5 text-xs text-white hover:bg-[#003AA3]"
                          >
                            Konfirmasi Bayar
                          </button>
                        )}
                        {t.status === "paid" && (
                          <button
                            type="button"
                            onClick={() => {
                              setScanTicketId(t.ticketId);
                              setScanSignature(t.signature);
                            }}
                            className="loket-btn border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            Pilih Check-in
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
