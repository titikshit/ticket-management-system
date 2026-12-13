import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { renderApp } from "./helpers";
import { resetMockState, resetRequests, server, requests } from "./mocks/server";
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
