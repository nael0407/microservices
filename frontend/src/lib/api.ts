export type TicketTier = "REG" | "VIP";
export type TicketStatus = "reserved" | "paid" | "checked-in" | "cancelled" | "expired";

export interface Ticket {
  ticketId: string;
  eventId: string;
  holderName: string;
  holderContact: string;
  tier: TicketTier;
  status: TicketStatus;
  signature: string;
  expiresAt: string;
  checkedInAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HealthResponse {
  status: string;
  storage: string;
  bucket?: string;
}

export class ApiClientError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const STORAGE_URL_KEY = "ticketing_api_url";

export function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    const saved = window.sessionStorage.getItem(STORAGE_URL_KEY);
    if (saved && saved.trim()) {
      return saved.trim().replace(/\/+$/, "");
    }
  }
  return (process.env.NEXT_PUBLIC_API_URL || "").trim().replace(/\/+$/, "");
}

export function setApiBaseUrlOverride(url: string): void {
  if (typeof window !== "undefined") {
    const cleaned = url.trim().replace(/\/+$/, "");
    if (cleaned) {
      window.sessionStorage.setItem(STORAGE_URL_KEY, cleaned);
    } else {
      window.sessionStorage.removeItem(STORAGE_URL_KEY);
    }
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<{ status: number; data: T }> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    throw new ApiClientError(
      0,
      "MISSING_API_URL",
      "URL Lambda Function URL belum diatur. Isi NEXT_PUBLIC_API_URL atau atur lewat tombol URL API di atas."
    );
  }

  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });

  const text = await res.text();
  let parsed: unknown = {};
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { message: text };
    }
  }

  if (!res.ok) {
    const errObj = parsed as { error?: string; message?: string };
    throw new ApiClientError(
      res.status,
      errObj.error || `HTTP_${res.status}`,
      errObj.message || `Permintaan gagal dengan status ${res.status}`
    );
  }

  return { status: res.status, data: parsed as T };
}

export async function checkHealth(): Promise<HealthResponse> {
  const { data } = await requestJson<HealthResponse>("/health", { method: "GET" });
  return data;
}

export async function createTicket(
  eventId: string,
  payload: { holderName: string; holderContact: string; tier: TicketTier },
  idempotencyKey?: string
): Promise<{ status: number; ticket: Ticket }> {
  const headers: Record<string, string> = {};
  if (idempotencyKey) {
    headers["Idempotency-Key"] = idempotencyKey;
  }
  const { status, data } = await requestJson<Ticket>(
    `/events/${encodeURIComponent(eventId)}/tickets`,
    {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    }
  );
  return { status, ticket: data };
}

export async function getTicket(eventId: string, ticketId: string): Promise<Ticket> {
  const { data } = await requestJson<Ticket>(
    `/events/${encodeURIComponent(eventId)}/tickets/${encodeURIComponent(ticketId)}`,
    { method: "GET" }
  );
  return data;
}

export async function listTickets(eventId: string, limit = 50): Promise<Ticket[]> {
  const { data } = await requestJson<{ eventId: string; tickets: Ticket[] }>(
    `/events/${encodeURIComponent(eventId)}/tickets?limit=${limit}`,
    { method: "GET" }
  );
  return data.tickets || [];
}

export async function updateTicketName(
  eventId: string,
  ticketId: string,
  holderName: string
): Promise<Ticket> {
  const { data } = await requestJson<Ticket>(
    `/events/${encodeURIComponent(eventId)}/tickets/${encodeURIComponent(ticketId)}`,
    {
      method: "PUT",
      body: JSON.stringify({ holderName }),
    }
  );
  return data;
}

export async function confirmTicketPaid(
  eventId: string,
  ticketId: string,
  adminApiKey: string
): Promise<Ticket> {
  const { data } = await requestJson<Ticket>(
    `/events/${encodeURIComponent(eventId)}/tickets/${encodeURIComponent(ticketId)}`,
    {
      method: "PUT",
      headers: { "X-API-Key": adminApiKey },
      body: JSON.stringify({ status: "paid" }),
    }
  );
  return data;
}

export async function checkInTicket(
  eventId: string,
  ticketId: string,
  signature: string,
  adminApiKey: string
): Promise<Ticket> {
  const { data } = await requestJson<Ticket>(
    `/events/${encodeURIComponent(eventId)}/tickets/${encodeURIComponent(ticketId)}`,
    {
      method: "PUT",
      headers: { "X-API-Key": adminApiKey },
      body: JSON.stringify({ status: "checked-in", signature }),
    }
  );
  return data;
}

export async function cancelTicket(eventId: string, ticketId: string): Promise<Ticket> {
  const { data } = await requestJson<Ticket>(
    `/events/${encodeURIComponent(eventId)}/tickets/${encodeURIComponent(ticketId)}`,
    { method: "DELETE" }
  );
  return data;
}

