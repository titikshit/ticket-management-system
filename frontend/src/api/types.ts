export type Role = "USER" | "ADMIN";

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface Event {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  price: number;
  capacity: number;
  photoUrl: string | null;
  seatsAvailable: number;
  deletedAt: string | null;
}

export interface Booking {
  id: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: "CONFIRMED" | "CANCELLED";
  bookedAt: string;
  cancelledAt: string | null;
}

export interface MyBooking extends Booking {
  event: {
    id: string;
    code: string;
    name: string;
    venue: string;
    startsAt: string;
    photoUrl: string | null;
  };
}

export interface Page<T> {
  data: T[];
  page: number;
  limit: number;
  total: number;
}

export interface ApiErrorBody {
  error: { code: string; message: string };
}

export interface SearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  from?: string;
  to?: string;
  minPrice?: number;
  maxPrice?: number;
}
