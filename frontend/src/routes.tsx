import { createBrowserRouter } from "react-router-dom";
import { App } from "./App";
import { GuestOnly, RequireAdmin, RequireAuth } from "./auth/guards";
import { AdminEventsPage } from "./pages/AdminEventsPage";
import { HomePage } from "./pages/HomePage";
import { LoginPage } from "./pages/LoginPage";
import { MyBookingsPage } from "./pages/MyBookingsPage";
import { RegisterPage } from "./pages/RegisterPage";

export const routeObjects = [
  {
    path: "/",
    element: <App />,
    children: [
      { index: true, element: <HomePage /> },
      {
        path: "login",
        element: (
          <GuestOnly>
            <LoginPage />
          </GuestOnly>
        ),
      },
      {
        path: "register",
        element: (
          <GuestOnly>
            <RegisterPage />
          </GuestOnly>
        ),
      },
      {
        path: "my-bookings",
        element: (
          <RequireAuth>
            <MyBookingsPage />
          </RequireAuth>
        ),
      },
      {
        path: "admin/events",
        element: (
          <RequireAdmin>
            <AdminEventsPage />
          </RequireAdmin>
        ),
      },
      { path: "*", element: <HomePage /> },
    ],
  },
];

export const router = createBrowserRouter(routeObjects);
