import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { Event, Page, SearchFilters } from "./types";

export const eventKeys = {
  list: (filters: SearchFilters) => ["events", "list", filters] as const,
  admin: (includeDeleted: boolean) => ["events", "admin", includeDeleted] as const,
  bookings: ["bookings", "me"] as const,
};

function hasFilters(filters: SearchFilters): boolean {
  return Object.values(filters).some((value) => value !== undefined && value !== "");
}

async function fetchPage(filters: SearchFilters, page: number): Promise<Page<Event>> {
  return hasFilters(filters) ? api.search(filters, page) : api.events(page);
}

export function useEventFeed(filters: SearchFilters) {
  return useInfiniteQuery({
    queryKey: eventKeys.list(filters),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchPage(filters, pageParam),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.page * lastPage.limit;
      return loaded < lastPage.total ? lastPage.page + 1 : undefined;
    },
  });
}

export function useAdminEvents(includeDeleted: boolean) {
  return useQuery({
    queryKey: eventKeys.admin(includeDeleted),
    queryFn: () => api.adminEvents(1, includeDeleted),
  });
}

export function useMyBookings(enabled: boolean) {
  return useQuery({
    queryKey: eventKeys.bookings,
    queryFn: () => api.myBookings(),
    enabled,
  });
}

export function useInvalidateAfterBooking() {
  const queryClient = useQueryClient();

  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["events"] }),
      queryClient.invalidateQueries({ queryKey: eventKeys.bookings }),
    ]);
  };
}

export function useBookTickets(onDone: () => Promise<void> | void) {
  return useMutation({
    mutationFn: (input: { eventId: string; tickets: number }) =>
      api.book(input.eventId, input.tickets),
    onSuccess: async () => {
      await onDone();
    },
  });
}

export function useCancelBooking(onDone: () => Promise<void> | void) {
  return useMutation({
    mutationFn: (bookingId: string) => api.cancelBooking(bookingId),
    onSuccess: async () => {
      await onDone();
    },
  });
}

export function useEventMutations(onDone: () => Promise<void> | void) {
  const create = useMutation({
    mutationFn: (input: Record<string, unknown>) => api.createEvent(input),
    onSuccess: async () => onDone(),
  });

  const update = useMutation({
    mutationFn: (input: { id: string; values: Record<string, unknown> }) =>
      api.updateEvent(input.id, input.values),
    onSuccess: async () => onDone(),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.deleteEvent(id),
    onSuccess: async () => onDone(),
  });

  const addSeats = useMutation({
    mutationFn: (input: { id: string; seats: number }) => api.addSeats(input.id, input.seats),
    onSuccess: async () => onDone(),
  });

  return { create, update, remove, addSeats };
}
