import { NavLink, Outlet } from "react-router-dom";
import { AudioLines, ListMusic } from "lucide-react";

export default function Layout() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800">
        <nav className="mx-auto flex max-w-5xl items-center gap-6 px-4 py-3">
          <NavLink to="/" className="flex items-center gap-2 font-semibold">
            <AudioLines className="h-5 w-5 text-brand-500" />
            VoiceSplit AI
          </NavLink>
          <NavLink
            to="/jobs"
            className={({ isActive }) =>
              `flex items-center gap-1.5 text-sm ${isActive ? "text-brand-500" : "text-zinc-400 hover:text-zinc-200"}`
            }
          >
            <ListMusic className="h-4 w-4" /> Jobs
          </NavLink>
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
