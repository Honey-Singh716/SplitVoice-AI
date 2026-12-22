import { Link, Outlet } from "react-router-dom";
import { AudioLines } from "lucide-react";
import { useAuth } from "../lib/auth";

export default function PublicLayout() {
  const { session } = useAuth();
  return (
    <div className="flex min-h-screen flex-col bg-ink-950">
      <header className="border-b border-ink-800">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4" aria-label="Main">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <AudioLines className="h-5 w-5 text-accent-400" aria-hidden />
            VoiceSplit AI
          </Link>
          <div className="flex items-center gap-2">
            <Link to="/features" className="btn-ghost hidden sm:inline-flex">Features</Link>
            <Link to="/how-it-works" className="btn-ghost hidden sm:inline-flex">How it works</Link>
            <Link to="/pricing" className="btn-ghost hidden sm:inline-flex">Pricing</Link>
            {session ? (
              <Link to="/dashboard" className="btn-primary">Dashboard</Link>
            ) : (
              <Link to="/login" className="btn-secondary">Sign in</Link>
            )}
          </div>
        </nav>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-ink-800 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-sm text-mist-500">
          <span>© {new Date().getFullYear()} VoiceSplit AI</span>
          <div className="flex gap-5">
            <Link to="/privacy" className="hover:text-mist-300">Privacy</Link>
            <Link to="/terms" className="hover:text-mist-300">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
