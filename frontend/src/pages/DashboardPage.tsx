import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Mic2, Music2, ArrowRight, Users, Activity, FileAudio } from "lucide-react";
import { listAssets, listJobs, listProjects } from "../lib/endpoints";
import { useAuth } from "../lib/auth";
import { Badge, EmptyState, ErrorState, Spinner } from "../components/ui/Feedback";
import type { JobStatus, ProcessingType } from "../lib/types";

const STATUS_TONE: Record<JobStatus, "green" | "blue" | "red" | "amber" | "neutral"> = {
  completed: "green", running: "blue", pending: "amber",
  failed: "red", cancelled: "neutral",
};

/** Dashboard — ported from VoiceSplit-Workspace.html reference:
 *  welcome header, two mode cards, stats row, recent projects table. */
export default function DashboardPage() {
  const { user } = useAuth();
  const first = user?.email?.split("@")[0]?.split(/[._-]/)[0] ?? "there";
  const projects = useQuery({ queryKey: ["projects"], queryFn: listProjects });
  const jobs = useQuery({ queryKey: ["jobs"], queryFn: () => listJobs() });
  const assets = useQuery({ queryKey: ["assets"], queryFn: listAssets });

  const active = (jobs.data ?? []).filter((j) => j.status === "pending" || j.status === "running");
  const recent = (jobs.data ?? []).slice(0, 6);

  const MODES: { icon: typeof Mic2; title: string; desc: string; type: ProcessingType; music?: boolean }[] = [
    { icon: Mic2, title: "Human voices", desc: "Isolate individual speakers", type: "speech_separation" },
    { icon: Music2, title: "Music stems", desc: "Split a song into stems", type: "music_separation", music: true },
  ];

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-[clamp(24px,2.2vw,30px)] font-bold tracking-[-0.03em]">
          Welcome back, {first}
        </h1>
        <p className="mt-1 text-sm text-mist-400">Choose what you want to separate.</p>
      </div>

      {/* mode cards */}
      <div className="grid gap-4 sm:grid-cols-2">
        {MODES.map((m) => (
          <Link key={m.type} to={`/upload?type=${m.type}`}
            className="card group relative overflow-hidden p-6 transition hover:-translate-y-0.5 hover:border-accent-500/40">
            <div className="flex items-start justify-between">
              <span className={`grid h-11 w-11 place-items-center rounded-xl ${
                m.music ? "bg-violet-500/15 text-violet-300" : "bg-accent-500/15 text-accent-300"
              }`}>
                <m.icon className="h-5 w-5" aria-hidden />
              </span>
              <ArrowRight className="h-5 w-5 text-mist-500 transition group-hover:translate-x-1 group-hover:text-accent-300" aria-hidden />
            </div>
            <h2 className="mt-4 text-lg font-bold">{m.title}</h2>
            <p className="mt-1 text-sm text-mist-400">{m.desc}</p>
          </Link>
        ))}
      </div>

      {/* stats */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[
          { icon: Users, label: "Projects", value: projects.data?.length ?? "—" },
          { icon: Activity, label: "Active jobs", value: jobs.data ? active.length : "—" },
          { icon: FileAudio, label: "Files", value: assets.data?.length ?? "—" },
        ].map((s) => (
          <div key={s.label} className="card flex items-center gap-4 p-5">
            <s.icon className="h-5 w-5 text-accent-400" aria-hidden />
            <div>
              <p className="text-xs text-mist-500">{s.label}</p>
              <p className="text-2xl font-bold">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* recent jobs table */}
      <div className="mt-8 flex items-center justify-between">
        <h2 className="text-lg font-bold">Recent projects</h2>
        <Link to="/projects" className="text-sm font-semibold text-accent-300 hover:underline">View all →</Link>
      </div>

      {jobs.isLoading && <div className="mt-4"><Spinner /></div>}
      {jobs.error && <div className="mt-4"><ErrorState message={(jobs.error as Error).message} onRetry={() => jobs.refetch()} /></div>}
      {jobs.data?.length === 0 && (
        <div className="mt-4">
          <EmptyState
            icon={<FileAudio className="h-8 w-8" />}
            title="No jobs yet"
            body="Upload an audio file to separate overlapping voices or music."
            action={<Link to="/upload" className="btn-primary mt-2">Upload audio</Link>}
          />
        </div>
      )}

      {recent.length > 0 && (
        <div className="card mt-4 overflow-hidden">
          <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-4 border-b border-ink-700 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-mist-500">
            <span>Job</span><span>Mode</span><span>Progress</span><span>Status</span>
          </div>
          {recent.map((j) => (
            <Link key={j.id} to={`/jobs/${j.id}`}
              className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-4 border-b border-ink-800 px-5 py-3.5 text-sm transition last:border-0 hover:bg-ink-900/60">
              <span className="truncate font-medium capitalize">
                {j.processing_type.replace(/_/g, " ")}
                <span className="ml-2 text-2xs font-normal text-mist-500">
                  {new Date(j.created_at).toLocaleDateString()}
                </span>
              </span>
              <span className="text-mist-400">{j.processing_type === "music_separation" ? "Music" : "Speech"}</span>
              <span className="h-1.5 w-20 overflow-hidden rounded-full bg-ink-700">
                <span className="block h-full bg-accent-400" style={{ width: `${Math.round(j.progress * 100)}%` }} />
              </span>
              <Badge tone={STATUS_TONE[j.status]}>{j.status}</Badge>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
