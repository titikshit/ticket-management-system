import { Outlet } from "react-router-dom";
import { Header } from "./components/Header";

export function App() {
  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <Header />
      <main className="page-shell flex-1 pb-16">
        <Outlet />
      </main>
      <footer className="border-t border-line">
        <div className="page-shell flex flex-wrap items-center justify-between gap-2 py-6 text-xs text-muted">
          <span>Stagedoor · tickets for concerts, sports, theatre and conferences</span>
          <span>Built for the Incubyte assessment</span>
        </div>
      </footer>
    </div>
  );
}
