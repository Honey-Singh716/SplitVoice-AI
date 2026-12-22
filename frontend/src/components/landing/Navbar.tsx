import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AudioLines, Menu, X } from "lucide-react";
import { useAuth } from "../../lib/auth";

const LINKS = [
  { label: "Features", href: "#features" },
  { label: "Music", href: "#music" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Use Cases", href: "#use-cases" },
  { label: "Technology", href: "#technology" },
  { label: "Pricing", href: "#pricing" },
];

const SECTIONS = LINKS.map((l) => l.href.slice(1));

export default function Navbar() {
  const { session } = useAuth();
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string>("");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Active section tracking
  useEffect(() => {
    const els = SECTIONS
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (els.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(`#${e.target.id}`);
        }
      },
      { rootMargin: "-40% 0px -55% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pathname]);

  const href = (h: string) => (pathname === "/" ? h : `/${h}`);

  return (
    <header
      className={`sticky top-0 z-50 border-b transition-colors duration-300 ${
        scrolled || open
          ? "border-ink-700 bg-ink-950/90 backdrop-blur-md"
          : "border-transparent bg-transparent"
      }`}
    >
      <nav
        className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6"
        aria-label="Main"
      >
        <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-500/15">
            <AudioLines className="h-4.5 w-4.5 text-accent-400" aria-hidden />
          </span>
          VoiceSplit<span className="text-accent-400">AI</span>
        </Link>

        {/* Desktop links */}
        <div className="hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={href(l.href)}
              className={`rounded-md px-3 py-2 text-sm transition-colors ${
                active === l.href
                  ? "text-accent-300"
                  : "text-mist-300 hover:bg-ink-800 hover:text-mist-100"
              }`}
              aria-current={active === l.href ? "true" : undefined}
            >
              {l.label}
            </a>
          ))}
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          {session ? (
            <Link to="/dashboard" className="btn-primary">Dashboard</Link>
          ) : (
            <>
              <Link to="/login" className="btn-ghost">Sign in</Link>
              <Link to="/register" className="btn-primary">Get started</Link>
            </>
          )}
        </div>

        {/* Mobile toggle */}
        <button
          className="btn-ghost p-2 lg:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={open ? "Close menu" : "Open menu"}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </nav>

      {/* Mobile menu */}
      {open && (
        <div className="border-t border-ink-800 bg-ink-950/95 px-4 pb-6 pt-2 backdrop-blur-md lg:hidden">
          <div className="flex flex-col">
            {LINKS.map((l) => (
              <a
                key={l.href}
                href={href(l.href)}
                onClick={() => setOpen(false)}
                className={`rounded-md px-3 py-3 text-base ${
                  active === l.href ? "text-accent-300" : "text-mist-200"
                }`}
              >
                {l.label}
              </a>
            ))}
            <div className="mt-3 flex gap-2 border-t border-ink-800 pt-4">
              {session ? (
                <Link to="/dashboard" className="btn-primary flex-1" onClick={() => setOpen(false)}>Dashboard</Link>
              ) : (
                <>
                  <Link to="/login" className="btn-secondary flex-1" onClick={() => setOpen(false)}>Sign in</Link>
                  <Link to="/register" className="btn-primary flex-1" onClick={() => setOpen(false)}>Get started</Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
