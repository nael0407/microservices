export interface SavedTicketRef {
  eventId: string;
  ticketId: string;
  holderName: string;
  tier: string;
  savedAt: string;
}

const KEY = "cloudtix_recent_tickets";

export function saveTicketRef(ref: SavedTicketRef): void {
  if (typeof window === "undefined") return;
  const existing = getSavedTicketRefs().filter(
    (item) => !(item.eventId === ref.eventId && item.ticketId === ref.ticketId)
  );
  const updated = [ref, ...existing].slice(0, 10);
  window.localStorage.setItem(KEY, JSON.stringify(updated));
}

export function getSavedTicketRefs(): SavedTicketRef[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

