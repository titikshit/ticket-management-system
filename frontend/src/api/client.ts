import type { ApiErrorBody, Event, MyBooking, Page, Booking, SearchFilters, User } from "./types";

const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? "";

let accessToken: string | null = null;
let onSessionExpired: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function onExpired(handler: () => void): void {
  onSessionExpired = handler;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  skipAuth?: boolean;
}

async function rawRequest(path: string, options: RequestOptions = {}): Promise<Response> {
  const headers: Record<string, string> = {};

  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (accessToken && !options.skipAuth) headers.Authorization = `Bearer ${accessToken}`;

  return fetch(`${API_URL}${path}`, {
    method: options.method ?? "GET",
    headers,
    credentials: "include",
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

let refreshInFlight: Promise<string | null> | null = null;

async function performRefresh(): Promise<string | null> {
  const response = await rawRequest("/api/auth/refresh", { method: "POST", skipAuth: true });

  if (!response.ok) return null;

  const body = (await response.json()) as { accessToken: string };
  accessToken = body.accessToken;
  return accessToken;
}

function refreshAccessToken(): Promise<string | null> {
  refreshInFlight ??= performRefresh().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}

export async function ensureSession(): Promise<boolean> {
  return (await refreshAccessToken()) !== null;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let response = await rawRequest(path, options);

  if (response.status === 401 && !options.skipAuth && accessToken) {
    const refreshed = await refreshAccessToken();

    if (!refreshed) {
      accessToken = null;
      onSessionExpired?.();
      throw new ApiError(401, "unauthorized", "Session expired");
    }

    response = await rawRequest(path, options);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let body: unknown = undefined;

  if (text) {
    try {
      body = JSON.parse(text) as unknown;
    } catch {
      body = undefined;
    }
  }

  if (!response.ok) {
    const error = body as ApiErrorBody | undefined;
    throw new ApiError(
      response.status,
      error?.error?.code ?? "unknown_error",
      error?.error?.message ?? `Request failed (${response.status})`,
    );
  }

  return body as T;
}

export interface AuthResult {
  user: User;
  accessToken: string;
}

export const api = {
  register: (input: { email: string; password: string; name: string }) =>
    request<AuthResult>("/api/auth/register", { method: "POST", body: input, skipAuth: true }),

  login: (input: { email: string; password: string }) =>
    request<AuthResult>("/api/auth/login", { method: "POST", body: input, skipAuth: true }),

  logout: () => request<void>("/api/auth/logout", { method: "POST", skipAuth: true }),

  events: (page = 1) => request<Page<Event>>(`/api/events?page=${page}`),

  adminEvents: (page = 1, includeDeleted = false) =>
    request<Page<Event>>(`/api/events?page=${page}${includeDeleted ? "&includeDeleted=true" : ""}`),

  search: (filters: SearchFilters, page = 1) => {
    const params = new URLSearchParams();

    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== "") params.set(key, String(value));
    }

    params.set("page", String(page));
    return request<Page<Event>>(`/api/events/search?${params.toString()}`);
  },

  book: (eventId: string, tickets: number) =>
    request<Booking>(`/api/events/${eventId}/book`, { method: "POST", body: { tickets } }),

  myBookings: () => request<{ data: MyBooking[] }>("/api/bookings/me"),

  cancelBooking: (bookingId: string) =>
    request<Booking>(`/api/bookings/${bookingId}/cancel`, { method: "POST" }),

  createEvent: (input: Record<string, unknown>) =>
    request<Event>("/api/events", { method: "POST", body: input }),

  updateEvent: (eventId: string, input: Record<string, unknown>) =>
    request<Event>(`/api/events/${eventId}`, { method: "PUT", body: input }),

  deleteEvent: (eventId: string) =>
    request<void>(`/api/events/${eventId}`, { method: "DELETE" }),

  addSeats: (eventId: string, seats: number) =>
    request<{ id: string; code: string; capacity: number; seatsAvailable: number }>(
      `/api/events/${eventId}/add-seats`,
      { method: "POST", body: { seats } },
    ),
};
