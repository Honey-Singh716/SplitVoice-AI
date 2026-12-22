import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AudioLines, LayoutDashboard, FolderOpen, Upload, Download,
  CreditCard, Settings, HelpCircle, LogOut, Menu, Bell, Plus,
} from "lucide-react";
import { useAuth } from "../lib/auth";
import { useToast } from "./ui/Toast";
import { getUsage } from "../lib/endpoints";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/projects", label: "Projects", icon: FolderOpen },
  { to: "/upload", label: "Upload audio", icon: Upload },
  { to: "/export", label: "Export center", icon: Download },
];

const ACCOUNT_NAV = [
  { to: "/billing", label: "Plan & billing", icon: CreditCard },
  { to: "/settings", label: "Settings", icon: Settings },
  { to: "/help", label: "Help & support", icon: HelpCircle },
];

const PAGE_NAMES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/projects": "Projects",
  "/upload": "Upload audio",
  "/export": "Export center",
  "/billing": "Plan & billing",
  "/settings": "Settings",
  "/help": "Help & support",
};

/** App shell — ported from VoiceSplit-Workspace.html reference:
 *  fixed left sidebar (logo, nav, usage meter, profile), header with
 *  breadcrumb + primary action, mobile scrim menu. */
export default function AppLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const usage = useQuery({ queryKey: ["usage"], queryFn: getUsage, staleTime: 60_000 });

  const page = PAGE_NAMES[location.pathname] ??
    (location.pathname.startsWith("/workspace") ? "Workspace"
      : location.pathname.startsWith("/jobs") ? "Job status" : "Workspace");

  const initials = (user?.email ?? "?").split("@")[0]
    .split(/[._-]/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  async function handleSignOut() {
    await signOut();
    toast("info", "Signed out.");
    navigate("/");
  }

  const sidebar = (
    <>
      <div className="flex items-center gap-2.5 px-3 pb-7 pt-1 text-lg font-bold tracking-tight">
        <AudioLines className="h-6 w-6 text-accent-400" aria-hidden />
        VoiceSplit AI
      </div>
      <nav className="flex flex-col gap-1" aria-label="App">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to} to={to} end={to === "/dashboard"}
            onClick={() => setMenuOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3.5 rounded-lg px-3.5 py-2.5 text-sm transition ${
                isActive
                  ? "bg-accent-500/10 text-accent-300"
                  : "text-mist-400 hover:text-mist-100"
              }`
            }
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden />
            {label}
          </NavLink>
        ))}
        <small className="px-3.5 pt-5 pb-1.5 text-[11px] font-medium tracking-[1.6px] text-mist-500">
          ACCOUNT
        </small>
        {ACCOUNT_NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to} to={to}
            onClick={() => setMenuOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3.5 rounded-lg px-3.5 py-2.5 text-sm transition ${
                isActive
                  ? "bg-accent-500/10 text-accent-300"
                  : "text-mist-400 hover:text-mist-100"
              }`
            }
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* usage meter */}
      {usage.data && (
        <div className="mx-1 mt-auto mb-2 rounded-2xl border border-ink-700 bg-gradient-to-br from-accent-500/10 to-transparent p-4">
          <p className="text-sm font-semibold">Storage used</p>
          <progress
            className="mt-3 h-1.5 w-full appearance-none overflow-hidden rounded-full bg-ink-700 [&::-webkit-progress-bar]:bg-ink-700 [&::-webkit-progress-value]:bg-accent-400"
            max={usage.data.storage_quota_bytes}
            value={usage.data.current_storage_bytes}
          />
          <p className="mt-2 text-xs text-mist-400">
            {Math.round(usage.data.current_storage_bytes / 1e6)} MB of{" "}
            {Math.round(usage.data.storage_quota_bytes / 1e6)} MB · {usage.data.total_jobs} jobs
          </p>
        </div>
      )}

      <div className="mt-2 border-t border-ink-800 pt-3">
        <div className="flex items-center gap-3 px-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-500/15 text-sm font-semibold text-accent-300">
            {initials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{user?.email?.split("@")[0]}</p>
            <p className="truncate text-2xs text-mist-500">Personal workspace</p>
          </div>
          <button onClick={handleSignOut} aria-label="Sign out"
            className="rounded-lg p-2 text-mist-400 transition hover:bg-ink-800 hover:text-mist-100">
            <LogOut className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-ink-950 text-mist-100">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[238px] flex-col gap-1 overflow-y-auto border-r border-ink-800 bg-[#0c1415] px-4 py-6 lg:flex">
        {sidebar}
      </aside>

      {/* Mobile scrim + drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setMenuOpen(false)} aria-hidden />
      )}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col gap-1 overflow-y-auto border-r border-ink-800 bg-[#0c1415] px-4 py-6 transition-transform lg:hidden ${
        menuOpen ? "translate-x-0" : "-translate-x-full"
      }`}>
        {sidebar}
      </aside>

      {/* Content */}
      <div className="lg:pl-[238px]">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-ink-800 bg-ink-950/85 px-4 py-3 backdrop-blur-md sm:px-6">
          <button className="rounded-lg p-2 text-mist-300 hover:bg-ink-800 lg:hidden"
            onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" aria-hidden />
          </button>
          <span className="hidden text-sm text-mist-500 sm:inline">Workspace</span>
          <span className="hidden text-mist-600 sm:inline">/</span>
          <b className="text-sm font-semibold">{page}</b>
          <div className="ml-auto flex items-center gap-2">
            <button className="rounded-lg p-2 text-mist-400 hover:bg-ink-800" aria-label="Notifications">
              <Bell className="h-4.5 w-4.5" aria-hidden />
            </button>
            <NavLink to="/upload" className="btn-primary hidden px-4 py-2 text-sm sm:inline-flex">
              <Plus className="h-4 w-4" aria-hidden /> New separation
            </NavLink>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div key={location.pathname} className="ws-enter">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: {
  title: string; subtitle?: string; action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-mist-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
