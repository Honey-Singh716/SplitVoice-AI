import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  AudioLines, LayoutDashboard, FolderOpen, Upload, Download,
  Settings, LogOut, HardDrive,
} from "lucide-react";
import { useAuth } from "../lib/auth";
import { useToast } from "./ui/Toast";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/projects", label: "Projects", icon: FolderOpen },
  { to: "/upload", label: "Upload audio", icon: Upload },
  { to: "/export", label: "Export center", icon: Download },
  { to: "/settings", label: "Settings", icon: Settings },
];

export default function AppLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  async function handleSignOut() {
    await signOut();
    toast("info", "Signed out.");
    navigate("/");
  }

  return (
    <div className="flex min-h-screen bg-ink-950">
      {/* Sidebar */}
      <aside className="flex w-56 shrink-0 flex-col border-r border-ink-800 bg-ink-900/60">
        <div className="flex items-center gap-2 px-5 py-5 font-semibold">
          <AudioLines className="h-5 w-5 text-accent-400" aria-hidden />
          VoiceSplit AI
        </div>
        <nav className="flex-1 space-y-1 px-3" aria-label="App">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to} to={to} end={to === "/dashboard"}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                  isActive
                    ? "bg-accent-500/10 text-accent-300"
                    : "text-mist-400 hover:bg-ink-800 hover:text-mist-100"
                }`
              }
            >
              <Icon className="h-4 w-4" aria-hidden />
              {label}
            </NavLink>
          ))}
          <NavLink
            to="/worker-guide"
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                isActive
                  ? "bg-accent-500/10 text-accent-300"
                  : "text-mist-400 hover:bg-ink-800 hover:text-mist-100"
              }`
            }
          >
            <HardDrive className="h-4 w-4" aria-hidden />
            Worker guide
          </NavLink>
        </nav>
        <div className="border-t border-ink-800 p-3">
          <div className="mb-2 truncate px-2 text-2xs text-mist-500" title={user?.email ?? ""}>
            {user?.email}
          </div>
          <button onClick={handleSignOut} className="btn-ghost w-full justify-start px-3 py-2 text-sm">
            <LogOut className="h-4 w-4" aria-hidden /> Sign out
          </button>
        </div>
      </aside>

      {/* Content */}
      <main className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl px-6 py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: {
  title: string; subtitle?: string; action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-mist-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
