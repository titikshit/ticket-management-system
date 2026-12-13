import { useMemo, useState } from "react";
import { useAdminEvents, useEventMutations } from "../api/hooks";
import type { Event } from "../api/types";
import { formatDateTime, formatPrice, hasStarted } from "../lib/format";
import { Button } from "../components/Button";
import { Dialog } from "../components/Dialog";
import { SkeletonCard } from "../components/SkeletonCard";
import { EmptyState, ErrorStrip } from "../components/StateBlocks";
import { TextField } from "../components/TextField";
import { useToast } from "../components/Toast";

type Tab = "upcoming" | "deleted";

interface FormState {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  price: string;
  capacity: string;
}

const EMPTY_FORM: FormState = {
  code: "",
  name: "",
  venue: "",
  category: "concert",
  startsAt: "",
  price: "",
  capacity: "",
};

function toLocalInput(value: string): string {
  const date = new Date(value);
  const pad = (part: number) => String(part).padStart(2, "0");

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toForm(event: Event): FormState {
  return {
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: toLocalInput(event.startsAt),
    price: String(event.price),
    capacity: String(event.capacity),
  };
}

export function AdminEventsPage() {
  const [tab, setTab] = useState<Tab>("upcoming");
  const query = useAdminEvents(true);
  const toast = useToast();
  const { create, update, remove, addSeats } = useEventMutations(async () => {
    await query.refetch();
  });

  const [editing, setEditing] = useState<Event | "new" | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [deleting, setDeleting] = useState<Event | null>(null);
  const [seatsFor, setSeatsFor] = useState<Event | null>(null);
  const [seats, setSeats] = useState("50");
  const [formError, setFormError] = useState<string | null>(null);

  const rows = useMemo(() => {
    const all = query.data?.data ?? [];

    return tab === "deleted"
      ? all.filter((event) => Boolean(event.deletedAt))
      : all.filter((event) => !event.deletedAt && !hasStarted(event.startsAt));
  }, [query.data, tab]);

  function openNew() {
    setForm(EMPTY_FORM);
    setFormError(null);
    setEditing("new");
  }

  function openEdit(event: Event) {
    setForm(toForm(event));
    setFormError(null);
    setEditing(event);
  }

  async function submitForm() {
    setFormError(null);

    try {
      const startsAt = new Date(form.startsAt);

      if (Number.isNaN(startsAt.getTime())) {
        throw new Error("Pick a valid start date and time");
      }

      const payload = {
        code: form.code,
        name: form.name,
        venue: form.venue,
        category: form.category,
        startsAt: startsAt.toISOString(),
        price: Number(form.price),
        capacity: Number(form.capacity),
      };

      if (editing === "new") {
        await create.mutateAsync(payload);
        toast.push("Event created");
      } else if (editing) {
        await update.mutateAsync({ id: editing.id, values: payload });
        toast.push("Event updated");
      }
      setEditing(null);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not save the event");
    }
  }

  if (query.isPending) {
    return (
      <div className="mt-6 grid gap-[var(--space-card-gap)] sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <SkeletonCard key={index} />
        ))}
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="mt-6">
        <ErrorStrip message="Could not load events." onRetry={() => void query.refetch()} />
      </div>
    );
  }

  return (
    <div className="mt-6 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold leading-heading tracking-heading">Manage events</h1>
        <Button type="button" onClick={openNew}>
          New event
        </Button>
      </div>

      <div className="flex gap-2">
        {(["upcoming", "deleted"] as Tab[]).map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={tab === item}
            onClick={() => setTab(item)}
            className={`h-[var(--size-chip)] rounded-pill border px-4 text-sm capitalize ${
              tab === item
                ? "border-transparent bg-accent-soft text-accent"
                : "border-line bg-surface text-ink"
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title={tab === "deleted" ? "Nothing deleted" : "No events yet"}
          hint={tab === "deleted" ? "Deleted events will appear here." : "Create your first event."}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="hidden w-full border-collapse text-left text-sm md:table">
            <thead>
              <tr className="border-b border-line text-xs tracking-label text-muted uppercase">
                <th className="py-3 pr-4 font-medium">Code</th>
                <th className="py-3 pr-4 font-medium">Event</th>
                <th className="py-3 pr-4 font-medium">Starts</th>
                <th className="py-3 pr-4 font-medium">Price</th>
                <th className="py-3 pr-4 font-medium">Seats</th>
                <th className="py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((event) => (
                <tr key={event.id} className="border-b border-line last:border-0">
                  <td className="py-3 pr-4 font-medium">{event.code}</td>
                  <td className="py-3 pr-4">
                    <div className="font-medium">{event.name}</div>
                    <div className="text-xs text-muted">
                      {event.venue} · {event.category}
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-muted">{formatDateTime(event.startsAt)}</td>
                  <td className="py-3 pr-4">{formatPrice(event.price)}</td>
                  <td className="py-3 pr-4">
                    {event.seatsAvailable}/{event.capacity}
                  </td>
                  <td className="py-3">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={Boolean(event.deletedAt)}
                        onClick={() => openEdit(event)}
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={Boolean(event.deletedAt)}
                        onClick={() => {
                          setSeats("50");
                          setSeatsFor(event);
                        }}
                      >
                        Add seats
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={Boolean(event.deletedAt)}
                        onClick={() => setDeleting(event)}
                      >
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="flex flex-col gap-3 md:hidden">
            {rows.map((event) => (
              <li key={event.id} className="rounded-card border border-line p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs tracking-label text-muted uppercase">{event.code}</p>
                    <p className="text-xl font-semibold leading-title">{event.name}</p>
                    <p className="text-sm text-muted">
                      {event.venue} · {formatDateTime(event.startsAt)}
                    </p>
                    <p className="text-sm text-muted">
                      {formatPrice(event.price)} · {event.seatsAvailable}/{event.capacity} seats
                    </p>
                  </div>
                  {event.deletedAt ? (
                    <span className="rounded-pill bg-soft px-3 py-1 text-xs text-muted">Deleted</span>
                  ) : null}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={Boolean(event.deletedAt)}
                    onClick={() => openEdit(event)}
                  >
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={Boolean(event.deletedAt)}
                    onClick={() => {
                      setSeats("50");
                      setSeatsFor(event);
                    }}
                  >
                    Add seats
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={Boolean(event.deletedAt)}
                    onClick={() => setDeleting(event)}
                  >
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Dialog
        open={editing !== null}
        title={editing === "new" ? "New event" : "Edit event"}
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void submitForm()} disabled={create.isPending || update.isPending}>
              Save
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Code"
            value={form.code}
            onChange={(event) => setForm({ ...form, code: event.target.value })}
          />
          <TextField
            label="Category"
            value={form.category}
            onChange={(event) => setForm({ ...form, category: event.target.value })}
          />
          <div className="sm:col-span-2">
            <TextField
              label="Name"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <TextField
              label="Venue"
              value={form.venue}
              onChange={(event) => setForm({ ...form, venue: event.target.value })}
            />
          </div>
          <TextField
            label="Starts at"
            type="datetime-local"
            value={form.startsAt}
            onChange={(event) => setForm({ ...form, startsAt: event.target.value })}
          />
          <TextField
            label="Price"
            type="number"
            min={0}
            step="0.01"
            value={form.price}
            onChange={(event) => setForm({ ...form, price: event.target.value })}
          />
          <TextField
            label="Capacity"
            type="number"
            min={1}
            value={form.capacity}
            onChange={(event) => setForm({ ...form, capacity: event.target.value })}
          />
        </div>
        {formError ? (
          <p role="alert" className="rounded-sm bg-accent-soft px-3 py-2 text-sm">
            {formError}
          </p>
        ) : null}
      </Dialog>

      <Dialog
        open={deleting !== null}
        title="Delete event"
        onClose={() => setDeleting(null)}
        footer={
          <>
            <Button type="button" variant="ghost" onClick={() => setDeleting(null)}>
              Keep
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (!deleting) return;
                void remove
                  .mutateAsync(deleting.id)
                  .then(() => {
                    toast.push("Event deleted");
                    setDeleting(null);
                  })
                  .catch((error: unknown) => {
                    toast.push(error instanceof Error ? error.message : "Could not delete");
                  });
              }}
            >
              Delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">
          {deleting?.name} will be hidden from the public list. Existing bookings are kept.
        </p>
      </Dialog>

      <Dialog
        open={seatsFor !== null}
        title="Add seats"
        onClose={() => setSeatsFor(null)}
        footer={
          <>
            <Button type="button" variant="ghost" onClick={() => setSeatsFor(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (!seatsFor) return;
                void addSeats
                  .mutateAsync({ id: seatsFor.id, seats: Number(seats) })
                  .then(() => {
                    toast.push("Seats added");
                    setSeatsFor(null);
                  })
                  .catch((error: unknown) => {
                    toast.push(error instanceof Error ? error.message : "Could not add seats");
                  });
              }}
            >
              Add
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">
          {seatsFor?.name} currently has {seatsFor?.seatsAvailable} of {seatsFor?.capacity} seats
          available.
        </p>
        <TextField
          label="Seats to add"
          type="number"
          min={1}
          max={1_000_000}
          value={seats}
          onChange={(event) => setSeats(event.target.value)}
        />
      </Dialog>
    </div>
  );
}
