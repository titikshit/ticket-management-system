import { useState } from "react";
import { ApiError } from "../api/client";
import { useBookTickets, useInvalidateAfterBooking } from "../api/hooks";
import type { Event } from "../api/types";
import { formatDateTime, formatPrice } from "../lib/format";
import { Button } from "./Button";
import { Dialog } from "./Dialog";
import { useToast } from "./Toast";

interface BookDialogProps {
  event: Event | null;
  onClose: () => void;
}

export function BookDialog({ event, onClose }: BookDialogProps) {
  const [tickets, setTickets] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const invalidate = useInvalidateAfterBooking();
  const toast = useToast();
  const book = useBookTickets(async () => {
    await invalidate();
  });

  if (!event) return null;

  const max = Math.max(event.seatsAvailable, 1);
  const total = event.price * tickets;

  async function submit() {
    if (!event) return;
    setError(null);

    try {
      await book.mutateAsync({ eventId: event.id, tickets });
      toast.push(`Booked ${tickets} ${tickets === 1 ? "ticket" : "tickets"} for ${event.name}`);
      onClose();
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        setError(`Only ${event.seatsAvailable} seats are left`);
        await invalidate();
        return;
      }

      setError(caught instanceof ApiError ? caught.message : "Booking failed");
    }
  }

  return (
    <Dialog
      open
      title="Book tickets"
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" onClick={() => void submit()} disabled={book.isPending}>
            {book.isPending ? "Booking…" : `Confirm · ${formatPrice(total)}`}
          </Button>
        </>
      }
    >
      <div>
        <p className="text-xl font-semibold leading-title">{event.name}</p>
        <p className="text-sm text-muted">{event.venue}</p>
        <p className="text-sm text-muted">{formatDateTime(event.startsAt)}</p>
        <p className="mt-1 text-sm text-muted">{event.seatsAvailable} seats available</p>
      </div>

      <div className="flex items-center justify-between gap-4 rounded-sm border border-line px-3 py-2">
        <span className="text-sm font-medium">Tickets</span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Fewer tickets"
            onClick={() => setTickets((value) => Math.max(1, value - 1))}
            disabled={tickets <= 1}
            className="grid h-9 w-9 place-items-center rounded-pill border border-line text-lg disabled:opacity-40"
          >
            −
          </button>
          <span aria-live="polite" className="min-w-6 text-center text-base font-medium">
            {tickets}
          </span>
          <button
            type="button"
            aria-label="More tickets"
            onClick={() => setTickets((value) => Math.min(max, value + 1))}
            disabled={tickets >= max}
            className="grid h-9 w-9 place-items-center rounded-pill border border-line text-lg disabled:opacity-40"
          >
            +
          </button>
        </div>
      </div>

      <p className="text-sm text-muted">
        {formatPrice(event.price)} × {tickets} = <strong className="text-ink">{formatPrice(total)}</strong>
      </p>

      {error ? (
        <p role="alert" className="rounded-sm bg-accent-soft px-3 py-2 text-sm text-ink">
          {error}
        </p>
      ) : null}
    </Dialog>
  );
}
