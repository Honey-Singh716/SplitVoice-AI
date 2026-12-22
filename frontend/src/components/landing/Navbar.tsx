import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../lib/auth";

const LINKS = [
  ["#demo", "Demo"],
  ["#features", "Features"],
  ["#how", "How it works"],
  ["#uses", "Use cases"],
  ["#pricing", "Pricing"],
] as const;

/** Reference-style sticky header — logo, anchor links, sign in / get started. */
export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { session } = useAuth();
  const { pathname } = useLocation();
  const home = pathname === "/";
  const href = (h: string) => (home ? h : `/${h}`);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`sticky top-0 z-50 border-b backdrop-blur-md transition-colors ${
      scrolled ? "border-white/10 bg-[#050d0a]/95" : "border-transparent bg-[#050d0a]/80"
    }`}>
      <nav className="mx-auto flex min-h-[72px] w-[min(89%,1280px)] items-center justify-between gap-6">
        <Link to="/" className="flex items-center gap-2.5 text-[19px] font-bold tracking-[-0.03em]">
          <svg viewBox="0 0 36 36" className="h-7 w-7" fill="none" stroke="#64efac" strokeWidth="3.6" strokeLinecap="round" aria-hidden>
            <path d="M3 15v6M9 9v18M15 3v30M21 12v12M27 7v22M33 15v6" />
          </svg>
          VoiceSplit AI
        </Link>

        <div className={`items-center gap-6 text-sm font-medium text-[#bfd0c8] max-lg:absolute max-lg:inset-x-0 max-lg:top-[72px] max-lg:flex-col max-lg:items-stretch max-lg:gap-0 max-lg:border-b max-lg:border-white/10 max-lg:bg-[#050d0a] max-lg:p-4 max-lg:text-base ${open ? "max-lg:flex" : "max-lg:hidden"} lg:flex`}>
          {LINKS.map(([h, label]) => (
            <a key={h} href={href(h)} onClick={() => setOpen(false)}
              className="rounded-lg px-2 py-1.5 transition hover:text-[#61f6b7] max-lg:px-3 max-lg:py-2.5">
              {label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <Link to={session ? "/dashboard" : "/login"}
            className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-[#bfd0c8] transition hover:text-[#61f6b7] sm:block">
            {session ? "Dashboard" : "Sign in"}
          </Link>
          <Link to={session ? "/dashboard" : "/register"}
            className="hidden rounded-xl bg-gradient-to-r from-[#89f9c7] to-[#42e69e] px-4 py-2.5 text-sm font-semibold text-[#042117] transition hover:-translate-y-0.5 sm:inline-flex">
            {session ? "Open app" : "Get started"}
          </Link>
          <button
            className="grid h-10 w-10 place-items-center rounded-lg border border-[#395448] text-lg lg:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open} aria-label="Toggle menu"
          >
            ☰
          </button>
        </div>
      </nav>
    </header>
  );
}
