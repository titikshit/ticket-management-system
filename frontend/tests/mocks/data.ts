import type { Event, MyBooking, User } from "../../src/api/types";

export const adminUser: User = {
  id: "11111111-1111-1111-1111-111111111111",
  email: "admin@example.com",
  name: "Admin",
  role: "ADMIN",
};

export const memberUser: User = {
  id: "22222222-2222-2222-2222-222222222222",
  email: "ada@example.com",
  name: "Ada",
  role: "USER",
};

export function makeEvent(overrides: Partial<Event> = {}): Event {
  return {
    id: "33333333-3333-3333-3333-333333333333",
    code: "CONC-001",
    name: "Jazz Night",
    venue: "Blue Note",
    category: "concert",
    startsAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    price: 25,
    capacity: 100,
    photoUrl: null,
    seatsAvailable: 10,
    deletedAt: null,
    ...overrides,
  };
}

export function makeBooking(overrides: Partial<MyBooking> = {}): MyBooking {
  return {
    id: "44444444-4444-4444-4444-444444444444",
    eventId: "33333333-3333-3333-3333-333333333333",
    tickets: 2,
    totalPrice: 50,
    status: "CONFIRMED",
    bookedAt: new Date().toISOString(),
    cancelledAt: null,
    event: {
      id: "33333333-3333-3333-3333-333333333333",
      code: "CONC-001",
      name: "Jazz Night",
      venue: "Blue Note",
      startsAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
      photoUrl: null,
    },
    ...overrides,
  };
}
