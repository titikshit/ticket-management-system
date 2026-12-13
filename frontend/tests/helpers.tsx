import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { AuthProvider } from "../src/auth/AuthProvider";
import { ToastProvider } from "../src/components/Toast";
import { routeObjects } from "../src/routes";
import type { User } from "../src/api/types";

export function seedUser(user: User | null): void {
  if (user) localStorage.setItem("stagedoor.user", JSON.stringify(user));
  else localStorage.removeItem("stagedoor.user");
}

export function renderApp(route: string, user: User | null = null) {
  seedUser(user);

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  const router = createMemoryRouter(routeObjects, { initialEntries: [route] });

  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>,
  );
}
