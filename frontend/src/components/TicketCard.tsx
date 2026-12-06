"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Pencil, Trash2, XCircle } from "lucide-react";
import { Ticket, TicketStatus } from "@/lib/api";

const STATUS_STYLE: Record<TicketStatus, { label: string; badgeClass: string }> = {
  reserved: { label: "Menunggu Pembayaran", badgeClass: "bg-amber-100 text-amber-800 border-amber-200" },
  paid: { label: "Lunas (Siap Check-in)", badgeClass: "bg-blue-100 text-blue-800 border-blue-200" },
  "checked-in": { label: "Sudah Check-in", badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  cancelled: { label: "Dibatalkan", badgeClass: "bg-slate-100 text-slate-700 border-slate-200" },
  expired: { label: "Kedaluwarsa", badgeClass: "bg-rose-100 text-rose-800 border-rose-200" },
};

interface TicketCardProps {
  ticket: Ticket;
  onUpdateName: (newName: string) => Promise<void>;
  onCancel: () => Promise<void>;
  busy?: boolean;
}

export function TicketCard({ ticket, onUpdateName, onCancel, busy = false }: TicketCardProps) {
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(ticket.holderName);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const badge = STATUS_STYLE[ticket.status];
  const qrPayload = JSON.stringify({
    eventId: ticket.eventId,
    ticketId: ticket.ticketId,
    signature: ticket.signature,
  });

  const handleCopy = async (field: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1500);
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameDraft.trim()) return;
    await onUpdateName(nameDraft.trim());
    setEditingName(false);
  };

  return (
    <article className="loket-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#152955] px-5 py-3.5 text-white">
        <div className="flex items-center gap-2.5">
          <span className="rounded-md bg-[#0049CC] px-2.5 py-0.5 font-mono-code text-xs font-bold text-white">
            {ticket.tier}
          </span>
          <span className="font-mono-code text-xs text-blue-200">{ticket.eventId}</span>
        </div>
        <span
          className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${badge.badgeClass}`}
        >
          {badge.label}
        </span>
      </div>

      <div className="grid gap-6 p-5 md:grid-cols-[1fr_auto]">
        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Nama Pemegang Tiket
            </p>
            {editingName ? (
              <form onSubmit={handleSaveName} className="mt-1.5 flex flex-wrap gap-2">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  maxLength={100}
                  required
                  className="loket-input flex-1 py-1.5 text-sm"
                  aria-label="Nama baru pemegang tiket"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="loket-btn bg-[#0049CC] px-3.5 py-1.5 text-xs text-white hover:bg-[#003AA3]"
                >
                  Simpan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingName(false);
                    setNameDraft(ticket.holderName);
                  }}
                  className="loket-btn border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
              </form>
            ) : (
              <div className="mt-1 flex items-center gap-2.5">
                <h3 className="font-display text-2xl font-bold text-slate-900">
                  {ticket.holderName}
                </h3>
                {ticket.status === "reserved" && (
                  <button
                    type="button"
                    onClick={() => {
                      setNameDraft(ticket.holderName);
                      setEditingName(true);
                    }}
                    className="loket-btn flex items-center gap-1 border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100"
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                    Ubah
                  </button>
                )}
              </div>
            )}
            <p className="font-mono-code mt-0.5 text-sm text-slate-600">{ticket.holderContact}</p>
          </div>

          <div className="space-y-2.5 border-t border-dashed border-slate-200 pt-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase text-slate-500">Ticket ID</p>
                <p className="font-mono-code truncate text-xs font-semibold text-slate-900">
                  {ticket.ticketId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy("id", ticket.ticketId)}
                className="loket-btn flex shrink-0 items-center gap-1 border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100"
              >
                {copiedField === "id" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedField === "id" ? "Tersalin" : "Salin ID"}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  HMAC-SHA256 Signature
                </p>
                <p className="font-mono-code truncate text-xs text-slate-700">
                  {ticket.signature}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy("sig", ticket.signature)}
                className="loket-btn flex shrink-0 items-center gap-1 border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100"
              >
                {copiedField === "sig" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedField === "sig" ? "Tersalin" : "Salin Sig"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-slate-200 pt-3.5 text-xs">
            <div>
              <p className="font-semibold uppercase text-slate-500">Batas Bayar (UTC)</p>
              <p className="font-mono-code mt-0.5 font-semibold text-slate-800">
                {ticket.expiresAt}
              </p>
            </div>
            <div>
              <p className="font-semibold uppercase text-slate-500">Waktu Check-in</p>
              <p className="font-mono-code mt-0.5 font-semibold text-slate-800">
                {ticket.checkedInAt || "Belum check-in"}
              </p>
            </div>
          </div>

          {(ticket.status === "reserved" || ticket.status === "paid") && (
            <div className="pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => void onCancel()}
                className="loket-btn flex items-center gap-1.5 border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Batalkan Tiket
              </button>
            </div>
          )}

          {ticket.status === "cancelled" && (
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600">
              <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              Tiket sudah dibatalkan (status akhir).
            </div>
          )}
        </div>

        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="rounded-lg border border-slate-200 bg-white p-2.5 shadow-xs">
            <QRCodeSVG value={qrPayload} size={156} level="M" />
          </div>
          <p className="mt-2.5 text-center text-[11px] font-semibold tracking-wide text-slate-600">
            Tunjukkan QR saat check-in
          </p>
        </div>
      </div>
    </article>
  );
}
