import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { Button, buttonClasses } from "./Button";

const navLink =
  "text-sm text-ink transition-colors duration-[var(--duration-base)] hover:text-accent";

export function Header() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/");
  }

  return (
    <header className="border-b border-line">
      <div className="page-shell flex min-h-[var(--size-header)] items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 no-underline" aria-label="Stagedoor home">
          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
            <path d="M4 9h16v6H4z" fill="none" stroke="var(--color-ink)" strokeWidth="1.6" />
            <path d="M8 9v6M16 9v6" stroke="var(--color-accent)" strokeWidth="1.6" />
          </svg>
          <span className="text-2xl font-bold tracking-tight">Stagedoor</span>
        </Link>

        <nav aria-label="Account" className="flex items-center gap-4">
          {user ? (
            <>
              <NavLink to="/my-bookings" className={navLink}>
                My bookings
              </NavLink>
              {isAdmin ? (
                <NavLink to="/admin/events" className={buttonClasses("primary")}>
                  Admin
                </NavLink>
              ) : null}
              <span className="hidden text-sm text-muted sm:inline">{user.email}</span>
              <Button type="button" variant="secondary" onClick={handleLogout}>
                Sign out
              </Button>
            </>
          ) : (
            <>
              <NavLink to="/register" className={`${navLink} hidden sm:inline`}>
                Create account
              </NavLink>
              <Button type="button" onClick={() => navigate("/login")}>
                Sign in
              </Button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
