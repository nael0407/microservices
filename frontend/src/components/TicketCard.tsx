"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Pencil, Trash2, XCircle } from "lucide-react";
import { Ticket, TicketStatus } from "@/lib/api";

const STATUS_STYLE: Record<TicketStatus, { label: string; bg: string; text: string }> = {
  reserved: { label: "RESERVED", bg: "bg-[#FFE500]", text: "text-[#111111]" },
  paid: { label: "PAID", bg: "bg-[#2563EB]", text: "text-white" },
  "checked-in": { label: "CHECKED-IN", bg: "bg-[#16A34A]", text: "text-white" },
  cancelled: { label: "CANCELLED", bg: "bg-[#111111]", text: "text-white" },
  expired: { label: "EXPIRED", bg: "bg-[#FF4D00]", text: "text-white" },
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
    <article className="brutal-box overflow-hidden bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-[2.5px] border-[#111111] bg-[#111111] px-5 py-3 text-white">
        <div className="flex items-center gap-2">
          <span className="border-2 border-white px-2 py-0.5 font-mono-code text-xs font-bold">
            {ticket.tier}
          </span>
          <span className="font-mono-code text-xs text-[#E4E4E7]">{ticket.eventId}</span>
        </div>
        <span
          className={`border-2 border-white px-2.5 py-0.5 font-mono-code text-xs font-extrabold ${badge.bg} ${badge.text}`}
        >
          {badge.label}
        </span>
      </div>

      <div className="grid gap-6 p-5 md:grid-cols-[1fr_auto]">
        <div className="space-y-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#3F3F46]">
              Pemegang Tiket
            </p>
            {editingName ? (
              <form onSubmit={handleSaveName} className="mt-1.5 flex flex-wrap gap-2">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  maxLength={100}
                  required
                  className="brutal-input flex-1 py-1.5 text-sm"
                  aria-label="Nama baru pemegang tiket"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="brutal-btn bg-[#FFE500] px-3 py-1.5 text-xs"
                >
                  Simpan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingName(false);
                    setNameDraft(ticket.holderName);
                  }}
                  className="brutal-btn bg-white px-3 py-1.5 text-xs"
                >
                  Batal
                </button>
              </form>
            ) : (
              <div className="mt-0.5 flex items-center gap-2">
                <h3 className="font-display text-2xl font-extrabold text-[#111111]">
                  {ticket.holderName}
                </h3>
                {ticket.status === "reserved" && (
                  <button
                    type="button"
                    onClick={() => {
                      setNameDraft(ticket.holderName);
                      setEditingName(true);
                    }}
                    className="brutal-btn flex items-center gap-1 bg-[#F5F2EB] px-2 py-1 text-xs"
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                    Ubah
                  </button>
                )}
              </div>
            )}
            <p className="font-mono-code mt-1 text-sm text-[#3F3F46]">{ticket.holderContact}</p>
          </div>

          <div className="space-y-2 border-t-2 border-dashed border-[#111111] pt-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase text-[#3F3F46]">Ticket ID</p>
                <p className="font-mono-code truncate text-xs font-semibold text-[#111111]">
                  {ticket.ticketId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy("id", ticket.ticketId)}
                className="brutal-btn flex shrink-0 items-center gap-1 bg-white px-2.5 py-1 text-xs"
              >
                {copiedField === "id" ? (
                  <Check className="h-3.5 w-3.5 text-[#16A34A]" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedField === "id" ? "Tersalin" : "Salin ID"}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase text-[#3F3F46]">
                  HMAC-SHA256 Signature
                </p>
                <p className="font-mono-code truncate text-xs text-[#111111]">
                  {ticket.signature}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy("sig", ticket.signature)}
                className="brutal-btn flex shrink-0 items-center gap-1 bg-white px-2.5 py-1 text-xs"
              >
                {copiedField === "sig" ? (
                  <Check className="h-3.5 w-3.5 text-[#16A34A]" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedField === "sig" ? "Tersalin" : "Salin Sig"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t-2 border-[#111111] pt-3 text-xs">
            <div>
              <p className="font-bold uppercase text-[#3F3F46]">Batas Bayar (UTC)</p>
              <p className="font-mono-code font-semibold text-[#111111]">{ticket.expiresAt}</p>
            </div>
            <div>
              <p className="font-bold uppercase text-[#3F3F46]">Waktu Check-in</p>
              <p className="font-mono-code font-semibold text-[#111111]">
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
                className="brutal-btn flex items-center gap-1.5 bg-[#FF4D00] px-3.5 py-2 text-xs text-white"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Batalkan Tiket (Soft Delete)
              </button>
            </div>
          )}

          {ticket.status === "cancelled" && (
            <div className="flex items-center gap-2 border-2 border-[#111111] bg-[#F5F2EB] px-3 py-2 text-xs font-semibold">
              <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              Tiket sudah dibatalkan (status akhir).
            </div>
          )}
        </div>

        <div className="flex flex-col items-center justify-center border-2 border-[#111111] bg-[#F5F2EB] p-4">
          <div className="border-2 border-[#111111] bg-white p-2.5">
            <QRCodeSVG value={qrPayload} size={156} level="M" />
          </div>
          <p className="font-mono-code mt-2.5 text-center text-[11px] font-bold text-[#111111]">
            SCAN DI PINTU MASUK
          </p>
        </div>
      </div>
    </article>
  );
}

