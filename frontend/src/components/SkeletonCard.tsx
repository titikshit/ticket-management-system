export function SkeletonCard() {
  return (
    <div className="flex w-[78%] shrink-0 flex-col gap-3 sm:w-auto sm:shrink" aria-hidden="true">
      <div className="aspect-[3/4] animate-pulse rounded-card border border-line bg-soft" />
      <div className="flex items-center justify-between gap-3">
        <div className="h-3 w-24 animate-pulse rounded-pill bg-soft" />
        <div className="h-[var(--size-button)] w-24 animate-pulse rounded-pill bg-soft" />
      </div>
    </div>
  );
}
