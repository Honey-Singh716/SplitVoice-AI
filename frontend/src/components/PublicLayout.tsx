import { Link, Outlet } from "react-router-dom";
import { AudioLines } from "lucide-react";
import { useAuth } from "../lib/auth";

/** Minimal chrome for standalone public pages (legal, auth-adjacent).
 *  The marketing homepage renders its own full Navbar + Footer. */
export default function PublicLayout() {
  const { session } = useAuth();
  return (
    <div className="flex min-h-screen flex-col bg-ink-950">
      <header className="border-b border-ink-800">
        <nav className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4" aria-label="Simple">
          <Link to="/" className="flex items-center gap-2 text-sm font-semibold">
            <AudioLines className="h-4 w-4 text-accent-400" aria-hidden />
            VoiceSplit AI
          </Link>
          <Link to={session ? "/dashboard" : "/login"} className="btn-ghost px-3 py-1.5 text-sm">
            {session ? "Dashboard" : "Sign in"}
          </Link>
        </nav>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  );
}
