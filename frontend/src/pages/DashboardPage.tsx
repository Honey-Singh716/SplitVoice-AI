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

function ModeArt({ music }: { music?: boolean }) {
  if (music) {
    return (
      <svg className="ws-card-art" viewBox="0 0 320 200" preserveAspectRatio="none" aria-hidden>
        {Array.from({ length: 65 }, (_, i) => {
          const h = (14 + 62 * Math.abs(Math.sin(i * 0.18))) * (0.3 + 0.7 * Math.abs(Math.sin(i * 43)));
          const fill = i < 24 ? "#9796ff" : i < 43 ? "#b29bff" : "#67bcff";
          return (
            <rect
              key={i}
              className="ws-beat"
              style={{ animationDelay: `-${(i * 0.14).toFixed(2)}s` }}
              x={i * 5}
              y={100 - h}
              rx={2}
              width={3.2}
              height={2 * h}
              fill={fill}
            />
          );
        })}
      </svg>
    );
  }
  return (
    <svg className="ws-card-art" viewBox="0 0 320 200" preserveAspectRatio="none" aria-hidden>
      {[0, 1].map((k) => {
        const y = k ? 1 : -1;
        const stroke = k ? "#ffc978" : "#60ffbf";
        return Array.from({ length: 28 }, (_, i) => {
          const d = `M0 ${80 + i} C80 ${190 - i * 5} 92 ${55 + i * 2} 145 100 S230 ${100 + y * (115 - i * 2.5)} 335 ${100 + y * (34 + i)}`;
          return (
            <path
              key={`${k}-${i}`}
              d={d}
              stroke={stroke}
              fill="none"
              opacity={i === 2 ? 1 : 0.29}
              className={i === 2 ? "ws-pulse" : undefined}
              strokeDasharray={i === 2 ? "40 500" : undefined}
              strokeWidth={i === 2 ? 2 : 1}
            />
          );
        });
      })}
    </svg>
  );
}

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
      <div className="grid gap-5 sm:grid-cols-2">
        {MODES.map((m) => (
          <Link
            key={m.type}
            to={`/upload?type=${m.type}`}
            className={`ws-card group p-6 sm:p-[26px] ${m.music ? "ws-card-music" : ""}`}
          >
            <ModeArt music={m.music} />
            <div className="flex items-start justify-between">
              <span className={`grid h-10 w-10 place-items-center rounded-xl ${
                m.music ? "bg-[#282545] text-[#b7acff]" : "bg-[#1c4439] text-[#71efbc]"
              }`}>
                <m.icon className="h-5 w-5" aria-hidden />
              </span>
              <ArrowRight className="h-5 w-5 text-mist-300/70 transition group-hover:translate-x-1 group-hover:text-[#71efbc]" aria-hidden />
            </div>
            <h2 className="mt-6 text-[22px] font-bold tracking-tight">{m.title}</h2>
            <p className="mt-1 text-sm text-[#c4d0d0]">{m.desc}</p>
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
