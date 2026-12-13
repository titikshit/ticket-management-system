import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

export function Carousel({ children, label }: { children: ReactNode; label: string }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [overflowing, setOverflowing] = useState(false);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  function measure() {
    const track = trackRef.current;
    if (!track) return;

    setOverflowing(track.scrollWidth > track.clientWidth + 4);
    setAtStart(track.scrollLeft <= 4);
    setAtEnd(track.scrollLeft + track.clientWidth >= track.scrollWidth - 4);
  }

  useEffect(() => {
    measure();
    const track = trackRef.current;
    if (!track) return;

    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => observer.disconnect();
  }, [children]);

  function scrollBy(direction: 1 | -1) {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({ left: direction * track.clientWidth * 0.8, behavior: "smooth" });
  }

  return (
    <div className="relative">
      {overflowing ? (
        <>
          <button
            type="button"
            aria-label="Previous events"
            disabled={atStart}
            onClick={() => scrollBy(-1)}
            className="absolute -left-5 top-[38%] z-10 hidden h-[var(--size-arrow)] w-[var(--size-arrow)] place-items-center rounded-pill border border-line bg-surface text-ink disabled:opacity-40 lg:grid"
          >
            <span aria-hidden="true">‹</span>
          </button>
          <button
            type="button"
            aria-label="Next events"
            disabled={atEnd}
            onClick={() => scrollBy(1)}
            className="absolute -right-5 top-[38%] z-10 hidden h-[var(--size-arrow)] w-[var(--size-arrow)] place-items-center rounded-pill border border-line bg-surface text-ink disabled:opacity-40 lg:grid"
          >
            <span aria-hidden="true">›</span>
          </button>
        </>
      ) : null}

      <div
        ref={trackRef}
        role="region"
        aria-label={label}
        tabIndex={0}
        onScroll={measure}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") {
            event.preventDefault();
            scrollBy(1);
          }
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            scrollBy(-1);
          }
        }}
        className="flex gap-[var(--space-card-gap)] overflow-x-auto scroll-smooth pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:grid sm:grid-cols-2 sm:overflow-visible md:grid-cols-3 lg:grid-cols-4"
      >
        {children}
      </div>
    </div>
  );
}
