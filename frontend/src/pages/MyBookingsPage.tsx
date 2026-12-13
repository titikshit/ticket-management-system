import { useAuth } from "../auth/AuthProvider";
import { useCancelBooking, useInvalidateAfterBooking, useMyBookings } from "../api/hooks";
import { hasStarted } from "../lib/format";
import { formatDateTime, formatPrice } from "../lib/format";
import { Button } from "../components/Button";
import { EmptyState, ErrorStrip } from "../components/StateBlocks";
import { useToast } from "../components/Toast";
import { Link } from "react-router-dom";

export function MyBookingsPage() {
  const { user } = useAuth();
  const bookings = useMyBookings(Boolean(user));
  const invalidate = useInvalidateAfterBooking();
  const toast = useToast();
  const cancel = useCancelBooking(async () => {
    await invalidate();
  });

  if (bookings.isPending) {
    return (
      <div className="mt-6 flex flex-col gap-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="h-24 animate-pulse rounded-card border border-line bg-soft" />
        ))}
      </div>
    );
  }

  if (bookings.isError) {
    return (
      <div className="mt-6">
        <ErrorStrip message="Could not load your bookings." onRetry={() => void bookings.refetch()} />
      </div>
    );
  }

  const rows = bookings.data?.data ?? [];

  return (
    <div className="mt-6 flex flex-col gap-6">
      <h1 className="text-3xl font-bold leading-heading tracking-heading">My bookings</h1>

      {rows.length === 0 ? (
        <EmptyState
          title="No bookings yet"
          hint="Find something worth going to and book your first ticket."
          actionLabel="Browse events"
          onAction={() => {
            window.location.assign("/");
          }}
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((booking) => {
            const cancellable =
              booking.status === "CONFIRMED" && !hasStarted(booking.event.startsAt);

            return (
              <li
                key={booking.id}
                className="grid gap-4 rounded-card border border-line p-4 sm:grid-cols-[auto_1fr_auto] sm:items-center"
              >
                <div className="grid h-[var(--size-date-block)] w-[var(--size-date-block)] place-items-center rounded-sm bg-soft text-center">
                  <span className="text-2xl font-semibold leading-none">
                    {new Date(booking.event.startsAt).getDate()}
                  </span>
                  <span className="text-xs tracking-label text-muted uppercase">
                    {new Date(booking.event.startsAt).toLocaleString("en-US", { month: "short" })}
                  </span>
                </div>

                <div className="flex flex-col gap-1">
                  <Link to="/" className="text-xl font-semibold leading-title hover:text-accent">
                    {booking.event.name}
                  </Link>
                  <p className="text-sm text-muted">{booking.event.venue}</p>
                  <p className="text-sm text-muted">{formatDateTime(booking.event.startsAt)}</p>
                  <p className="text-sm text-muted">
                    {booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"} ·{" "}
                    {formatPrice(booking.totalPrice)} ·{" "}
                    <span
                      className={booking.status === "CANCELLED" ? "text-accent" : "text-ink"}
                    >
                      {booking.status === "CANCELLED" ? "Cancelled" : "Confirmed"}
                    </span>
                  </p>
                </div>

                <div className="flex justify-start sm:justify-end">
                  {cancellable ? (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={cancel.isPending}
                      onClick={() => {
                        void cancel
                          .mutateAsync(booking.id)
                          .then(() => {
                            toast.push("Booking cancelled");
                          })
                          .catch((error: unknown) => {
                            toast.push(
                              error instanceof Error ? error.message : "Could not cancel",
                            );
                          });
                      }}
                    >
                      Cancel
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
