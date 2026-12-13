import { useEffect, useMemo, useState } from "react";
import { useEventFeed } from "../api/hooks";
import { useAuth } from "../auth/AuthProvider";
import { Link } from "react-router-dom";
import type { Event, SearchFilters } from "../api/types";
import { withPreset } from "../lib/format";
import { BookDialog } from "../components/BookDialog";
import { Button } from "../components/Button";
import { Carousel } from "../components/Carousel";
import { EventCard } from "../components/EventCard";
import { SkeletonCard } from "../components/SkeletonCard";
import { EmptyState, ErrorStrip } from "../components/StateBlocks";

const CATEGORIES = ["concert", "conference", "sports", "theatre"];
const DATE_PRESETS = [
  { id: "all", label: "All dates" },
  { id: "weekend", label: "This weekend" },
  { id: "month", label: "Next 30 days" },
] as const;

type PresetId = (typeof DATE_PRESETS)[number]["id"];

export function HomePage() {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [preset, setPreset] = useState<PresetId>("all");
  const [category, setCategory] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [selected, setSelected] = useState<Event | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const filters = useMemo<SearchFilters>(() => {
    const range = withPreset(preset);
    return {
      ...(debounced ? { name: debounced } : {}),
      ...(category ? { category } : {}),
      ...range,
    };
  }, [debounced, category, preset]);

  const feed = useEventFeed(filters);
  const events = useMemo(
    () => (feed.data?.pages ?? []).flatMap((page) => page.data),
    [feed.data],
  );
  const total = feed.data?.pages[0]?.total ?? 0;

  const carouselItems = events.slice(0, showAll ? 8 : 4);
  const hasFilters = Boolean(debounced || category || preset !== "all");

  function clearFilters() {
    setQuery("");
    setCategory(null);
    setPreset("all");
    setShowAll(false);
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center gap-6 pt-16 text-center">
        <h1 className="max-w-[18ch] text-4xl font-bold leading-heading tracking-tight">
          Tickets for concerts, sports, theatre and conferences
        </h1>
        <p className="max-w-[46ch] text-base text-muted">
          Browse is available once you sign in — every event page and booking is tied to your
          account.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            to="/login"
            className="inline-flex h-[var(--size-button)] items-center rounded-pill bg-accent px-5 text-sm font-medium text-white"
          >
            Sign in
          </Link>
          <Link
            to="/register"
            className="inline-flex h-[var(--size-button)] items-center rounded-pill border border-line px-5 text-sm font-medium text-ink"
          >
            Create account
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 pt-4">
      <div className="flex flex-col items-center gap-6">
        <div
          role="search"
          className="flex h-[var(--size-search)] w-full max-w-[760px] items-center gap-3 rounded-pill border border-line px-5"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <circle cx="11" cy="11" r="6" fill="none" stroke="var(--color-muted)" strokeWidth="1.6" />
            <path d="m16 16 4 4" stroke="var(--color-muted)" strokeWidth="1.6" />
          </svg>
          <label className="sr-only" htmlFor="event-search">
            Search events
          </label>
          <input
            id="event-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search events, artists and venues"
            className="h-full w-full bg-transparent text-base text-ink outline-none placeholder:text-muted"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {DATE_PRESETS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={preset === item.id}
            onClick={() => setPreset(item.id)}
            className={`h-[var(--size-chip)] rounded-pill border px-4 text-sm transition-colors duration-[var(--duration-base)] ${
              preset === item.id
                ? "border-transparent bg-accent-soft text-accent"
                : "border-line bg-surface text-ink"
            }`}
          >
            {item.label}
          </button>
        ))}

        <span aria-hidden="true" className="h-6 w-px bg-line" />

        {CATEGORIES.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={category === item}
            onClick={() => setCategory((current) => (current === item ? null : item))}
            className={`h-[var(--size-chip)] rounded-pill border px-4 text-sm capitalize transition-colors duration-[var(--duration-base)] ${
              category === item
                ? "border-transparent bg-accent-soft text-accent"
                : "border-line bg-surface text-ink"
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      <section aria-labelledby="upcoming-heading" className="mt-6">
        <div className="mb-6 flex items-center justify-between gap-4">
          <h2 id="upcoming-heading" className="text-3xl font-bold leading-heading tracking-heading">
            Upcoming events
          </h2>
          <button
            type="button"
            onClick={() => setShowAll((value) => !value)}
            className="text-sm text-ink underline-offset-4 hover:underline"
          >
            {showAll ? "Show less" : "See all"}
          </button>
        </div>

        {feed.isPending ? (
          <div className="grid grid-cols-1 gap-[var(--space-card-gap)] sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <SkeletonCard key={index} />
            ))}
          </div>
        ) : feed.isError ? (
          <ErrorStrip
            message="Could not load events."
            onRetry={() => void feed.refetch()}
          />
        ) : events.length === 0 ? (
          <EmptyState
            title="No events match these filters"
            hint="Try a different search, date range or category."
            actionLabel={hasFilters ? "Clear filters" : undefined}
            onAction={hasFilters ? clearFilters : undefined}
          />
        ) : (
          <>
            <Carousel label="Upcoming events">
              {carouselItems.map((event) => (
                <EventCard key={event.id} event={event} onBook={setSelected} />
              ))}
            </Carousel>

            {showAll ? (
              <div className="mt-8 grid grid-cols-1 gap-[var(--space-card-gap)] sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {events.map((event) => (
                  <EventCard key={event.id} event={event} onBook={setSelected} />
                ))}
              </div>
            ) : null}

            <div className="mt-8 flex flex-col items-center gap-3">
              <p className="text-sm text-muted">
                Showing {events.length} of {total} events
              </p>
              {feed.hasNextPage ? (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void feed.fetchNextPage()}
                  disabled={feed.isFetchingNextPage}
                >
                  {feed.isFetchingNextPage ? "Loading…" : "Load more"}
                </Button>
              ) : null}
            </div>
          </>
        )}
      </section>

      <BookDialog key={selected?.id ?? "none"} event={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
