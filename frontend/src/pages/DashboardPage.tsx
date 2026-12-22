import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { FolderOpen, HardDrive, Upload } from "lucide-react";
import { getConfig, listJobs, listProjects } from "../lib/endpoints";
import { PageHeader } from "../components/AppLayout";
import { Badge, EmptyState, ErrorState, Spinner } from "../components/ui/Feedback";
import type { JobStatus } from "../lib/types";

const STATUS_TONE: Record<JobStatus, "green" | "blue" | "red" | "amber" | "neutral"> = {
  completed: "green", running: "blue", pending: "amber",
  failed: "red", cancelled: "neutral",
};

export default function DashboardPage() {
  const projects = useQuery({ queryKey: ["projects"], queryFn: listProjects });
  const jobs = useQuery({ queryKey: ["jobs"], queryFn: () => listJobs() });
  const config = useQuery({ queryKey: ["config"], queryFn: getConfig, staleTime: 60_000 });

  const recent = (jobs.data ?? []).slice(0, 5);
  const active = (jobs.data ?? []).filter((j) => j.status === "pending" || j.status === "running");

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="Overview of your separation work."
        action={<Link to="/upload" className="btn-primary"><Upload className="h-4 w-4" /> New separation</Link>}
      />

      {/* stat cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <div className="flex items-center gap-2 text-sm text-mist-400"><FolderOpen className="h-4 w-4" /> Projects</div>
          <div className="mt-2 text-3xl font-bold">{projects.data?.length ?? "—"}</div>
        </div>
        <div className="card p-5">
          <div className="flex items-center gap-2 text-sm text-mist-400"><HardDrive className="h-4 w-4" /> Active jobs</div>
          <div className="mt-2 text-3xl font-bold">{jobs.data ? active.length : "—"}</div>
        </div>
        <div className="card p-5">
          <div className="text-sm text-mist-400">Storage quota</div>
          <div className="mt-2 text-3xl font-bold">
            {config.data ? `${(config.data.limits.storage_quota_bytes / 1024 ** 3).toFixed(0)} GB` : "—"}
          </div>
          <div className="text-2xs text-mist-500">plan limit</div>
        </div>
      </div>

      {/* recent jobs */}
      <h2 className="mb-3 mt-8 text-lg font-semibold">Recent jobs</h2>
      {jobs.isLoading && <Spinner />}
      {jobs.error && <ErrorState message={(jobs.error as Error).message} onRetry={() => jobs.refetch()} />}
      {jobs.data?.length === 0 && (
        <EmptyState
          icon={<Upload className="h-8 w-8" />}
          title="No jobs yet"
          body="Upload an audio file to separate overlapping voices."
          action={<Link to="/upload" className="btn-primary mt-2">Upload audio</Link>}
        />
      )}
      <ul className="space-y-2">
        {recent.map((j) => (
          <li key={j.id}>
            <Link
              to={`/jobs/${j.id}`}
              className="card flex items-center justify-between px-4 py-3 transition-colors hover:border-accent-600/50"
            >
              <div>
                <div className="text-sm font-medium capitalize">
                  {j.processing_type.replace(/_/g, " ")}
                </div>
                <div className="text-2xs text-mist-500">{new Date(j.created_at).toLocaleString()}</div>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-1.5 w-24 overflow-hidden rounded bg-ink-700">
                  <div className="h-full bg-accent-500" style={{ width: `${Math.round(j.progress * 100)}%` }} />
                </div>
                <Badge tone={STATUS_TONE[j.status]}>{j.status}</Badge>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
