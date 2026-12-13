import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { renderApp } from "./helpers";
import { record, resetMockState, resetRequests, server, requests } from "./mocks/server";
import { adminUser, makeBooking, makeEvent, memberUser } from "./mocks/data";

beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  resetRequests();
  resetMockState();
  localStorage.clear();
});
afterAll(() => server.close());

beforeEach(() => server.resetHandlers());

describe("home feed", () => {
  it("renders event cards for a signed-in user", async () => {
    renderApp("/", memberUser);

    expect(await screen.findByText("Jazz Night")).toBeInTheDocument();
    expect(screen.getByText("From ₹25")).toBeInTheDocument();
  });

  it("shows a sign-in call to action for guests instead of the feed", async () => {
    renderApp("/");

    expect(
      await screen.findByRole("heading", { name: /tickets for concerts/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Jazz Night")).not.toBeInTheDocument();
  });

  it("sends the selected category to the search endpoint", async () => {
    const user = userEvent.setup();
    renderApp("/", memberUser);

    await user.click(await screen.findByRole("button", { name: "sports" }));

    await waitFor(() => {
      expect(requests.some((entry) => entry.url.includes("category=sports"))).toBe(true);
    });
  });

  it("loads the next page of results", async () => {
    server.use(
      http.get("/api/events", ({ request }) => {
        record(request);
        const page = Number(new URL(request.url).searchParams.get("page") ?? "1");
        return HttpResponse.json({
          data: [makeEvent({ id: `event-${page}`, name: page === 2 ? "Second Page" : "Jazz Night" })],
          page,
          limit: 50,
          total: 120,
        });
      }),
    );

    const user = userEvent.setup();
    renderApp("/", memberUser);

    await user.click(await screen.findByRole("button", { name: "Load more" }));

    expect(await screen.findByText("Second Page")).toBeInTheDocument();
    expect(requests.some((entry) => entry.url.includes("page=2"))).toBe(true);
  });

  it("disables booking for a sold-out event", async () => {
    server.use(
      http.get("/api/events", () =>
        HttpResponse.json({
          data: [makeEvent({ seatsAvailable: 0 })],
          page: 1,
          limit: 50,
          total: 1,
        }),
      ),
    );

    renderApp("/", memberUser);

    const button = await screen.findByRole("button", { name: "Sold out" });
    expect(button).toBeDisabled();
  });

  it("disables booking for an event that already started", async () => {
    server.use(
      http.get("/api/events", () =>
        HttpResponse.json({
          data: [makeEvent({ startsAt: new Date(Date.now() - 86_400_000).toISOString() })],
          page: 1,
          limit: 50,
          total: 1,
        }),
      ),
    );

    renderApp("/", memberUser);

    const button = await screen.findByRole("button", { name: "Started" });
    expect(button).toBeDisabled();
  });

  it("toggles the save heart locally without calling the API", async () => {
    const user = userEvent.setup();
    renderApp("/", memberUser);

    const heart = await screen.findByRole("button", { name: /save jazz night/i });
    expect(heart).toHaveAttribute("aria-pressed", "false");

    await user.click(heart);

    expect(heart).toHaveAttribute("aria-pressed", "true");
    expect(requests.filter((entry) => entry.method !== "GET")).toHaveLength(0);
  });
});

describe("booking dialog", () => {
  it("posts the chosen ticket count and closes on success", async () => {
    const user = userEvent.setup();
    renderApp("/", memberUser);

    await user.click(await screen.findByRole("button", { name: "Book" }));
    await user.click(screen.getByRole("button", { name: "More tickets" }));
    await user.click(screen.getByRole("button", { name: /confirm/i }));

    await waitFor(() => {
      const posted = requests.find((entry) => entry.method === "POST");
      expect(posted?.body).toEqual({ tickets: 2 });
    });

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("explains a 409 and stays open", async () => {
    server.use(
      http.post("/api/events/:id/book", () =>
        HttpResponse.json(
          { error: { code: "not_enough_seats", message: "Not enough seats available" } },
          { status: 409 },
        ),
      ),
    );

    const user = userEvent.setup();
    renderApp("/", memberUser);

    await user.click(await screen.findByRole("button", { name: "Book" }));
    await user.click(screen.getByRole("button", { name: /confirm/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/seats are left/i);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

describe("my bookings", () => {
  it("cancels a booking and marks the row", async () => {
    const user = userEvent.setup();
    renderApp("/my-bookings", memberUser);

    await user.click(await screen.findByRole("button", { name: "Cancel" }));

    expect(await screen.findByText("Cancelled")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
  });

  it("hides the cancel button for a booking whose event already started", async () => {
    server.use(
      http.get("/api/bookings/me", () =>
        HttpResponse.json({
          data: [
            makeBooking({
              event: {
                ...makeBooking().event,
                startsAt: new Date(Date.now() - 86_400_000).toISOString(),
              },
            }),
          ],
        }),
      ),
    );

    renderApp("/my-bookings", memberUser);

    expect(await screen.findByText("Confirmed")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
  });
});

describe("session", () => {
  it("refreshes once on boot and then loads the feed", async () => {
    renderApp("/", memberUser);

    expect(await screen.findByText("Jazz Night")).toBeInTheDocument();

    const refreshes = requests.filter((entry) => entry.url.includes("/api/auth/refresh"));
    expect(refreshes.length).toBeLessThanOrEqual(1);
  });

  it("retries a failed request once after refreshing the token", async () => {
    let eventCalls = 0;

    server.use(
      http.get("/api/events", ({ request }) => {
        record(request);
        eventCalls += 1;
        return eventCalls === 1
          ? HttpResponse.json({ error: { code: "unauthorized", message: "no" } }, { status: 401 })
          : HttpResponse.json({ data: [makeEvent()], page: 1, limit: 50, total: 1 });
      }),
    );

    renderApp("/", memberUser);

    expect(await screen.findByText("Jazz Night")).toBeInTheDocument();
    expect(eventCalls).toBeGreaterThanOrEqual(2);
  });
});

describe("admin dashboard", () => {
  it("creates an event from the dialog", async () => {
    const user = userEvent.setup();
    renderApp("/admin/events", adminUser);

    await user.click(await screen.findByRole("button", { name: "New event" }));
    await user.type(screen.getByLabelText("Code"), "new-01");
    await user.type(screen.getByLabelText("Name"), "New Show");
    await user.type(screen.getByLabelText("Venue"), "Main Hall");
    await user.type(screen.getByLabelText("Starts at"), "2027-01-01T19:00");
    await user.type(screen.getByLabelText("Price"), "30");
    await user.type(screen.getByLabelText("Capacity"), "50");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      const created = requests.find((entry) => entry.method === "POST");
      expect(created?.body).toMatchObject({ code: "new-01", capacity: 50, price: 30 });
    });
  });

  it("adds seats through the dialog", async () => {
    const user = userEvent.setup();
    renderApp("/admin/events", adminUser);

    await user.click((await screen.findAllByRole("button", { name: "Add seats" }))[0]!);
    await user.click(screen.getByRole("button", { name: "Add" }));

    await waitFor(() => {
      const call = requests.find((entry) => entry.url.endsWith("/add-seats"));
      expect(call?.body).toEqual({ seats: 50 });
    });
  });

  it("reports a failed delete instead of swallowing it", async () => {
    server.use(
      http.delete("/api/events/:id", () =>
        HttpResponse.json({ error: { code: "forbidden", message: "Nope" } }, { status: 403 }),
      ),
    );

    const user = userEvent.setup();
    renderApp("/admin/events", adminUser);

    const deleteButtons = await screen.findAllByRole("button", { name: "Delete" });
    await user.click(deleteButtons[0]!);
    await user.click(screen.getAllByRole("button", { name: "Delete" }).at(-1)!);

    expect(await screen.findByText("Nope")).toBeInTheDocument();
  });
});

describe("guards", () => {
  it("redirects a signed-in member away from the admin dashboard", async () => {
    renderApp("/admin/events", memberUser);

    expect(await screen.findByText("Jazz Night")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /manage events/i })).not.toBeInTheDocument();
  });

  it("lets an admin open the dashboard", async () => {
    renderApp("/admin/events", adminUser);

    expect(await screen.findByRole("heading", { name: /manage events/i })).toBeInTheDocument();
  });

  it("sends a guest to the login page from a protected route", async () => {
    renderApp("/my-bookings");

    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  });
});
