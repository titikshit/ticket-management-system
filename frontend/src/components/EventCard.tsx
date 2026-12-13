import { useState } from "react";
import type { Event } from "../api/types";
import { categoryGradient, dateChip, formatPrice, hasStarted } from "../lib/format";
import { Button } from "./Button";

interface EventCardProps {
  event: Event;
  onBook: (event: Event) => void;
}

export function EventCard({ event, onBook }: EventCardProps) {
  const [saved, setSaved] = useState(false);
  const started = hasStarted(event.startsAt);
  const soldOut = event.seatsAvailable === 0;
  const chip = dateChip(event.startsAt);

  const label = soldOut ? "Sold out" : started ? "Started" : "Book";
  const disabled = soldOut || started;

  return (
    <article className="flex w-[78%] shrink-0 flex-col gap-3 sm:w-auto sm:shrink">
      <div className="relative aspect-[3/4] overflow-hidden rounded-card border border-line bg-soft">
        {event.photoUrl ? (
          <img
            src={event.photoUrl}
            alt=""
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div
            aria-hidden="true"
            className="h-full w-full"
            style={{ backgroundImage: categoryGradient(event.category) }}
          />
        )}

        <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/85 to-transparent" />

        <span className="absolute left-[var(--space-card-pad)] top-[var(--space-card-pad)] grid h-[var(--size-date-chip)] min-w-[var(--size-date-chip)] place-items-center rounded-sm bg-surface/95 px-1.5 text-center leading-none">
          <span className="block text-xs font-semibold">{chip.day}</span>
          <span className="block text-[10px] tracking-label text-muted">{chip.month}</span>
        </span>

        <button
          type="button"
          aria-pressed={saved}
          aria-label={`Save ${event.name}`}
          onClick={() => setSaved((value) => !value)}
          className="absolute right-[var(--space-card-pad)] top-[var(--space-card-pad)] grid h-[var(--size-button)] w-[var(--size-button)] place-items-center rounded-pill border border-line bg-surface/95 transition-colors duration-[var(--duration-base)]"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path
              d="M12 20s-7-4.35-7-9a4 4 0 0 1 7-2.65A4 4 0 0 1 19 11c0 4.65-7 9-7 9Z"
              fill={saved ? "var(--color-accent)" : "none"}
              stroke={saved ? "var(--color-accent)" : "var(--color-ink)"}
              strokeWidth="1.6"
            />
          </svg>
        </button>

        <div className="absolute inset-x-0 bottom-0 p-[var(--space-card-pad)] pt-8">
          <p className="text-xs tracking-label text-white/85 uppercase">{event.category}</p>
          <h3 className="mt-1 text-xl font-semibold leading-title text-white">{event.name}</h3>
          <p className="text-sm text-white/85">{event.venue}</p>
          <p className="mt-1 text-sm font-medium text-white">From {formatPrice(event.price)}</p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-muted">
          {event.seatsAvailable > 0
            ? `${event.seatsAvailable} seats left`
            : started
              ? "Already started"
              : "No seats left"}
        </span>
        <Button
          type="button"
          variant={disabled ? "secondary" : "primary"}
          disabled={disabled}
          onClick={() => onBook(event)}
        >
          {label}
        </Button>
      </div>
    </article>
  );
}
