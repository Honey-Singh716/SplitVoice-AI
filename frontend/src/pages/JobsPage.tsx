import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { listJobs } from "../lib/endpoints";

const STATUS_STYLE: Record<string, string> = {
  completed: "text-emerald-400",
  failed: "text-red-400",
  cancelled: "text-zinc-500",
  queued: "text-sky-400",
};

export default function JobsPage() {
  const { data: jobs, isLoading, error } = useQuery({ queryKey: ["jobs"], queryFn: listJobs });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Your jobs</h1>
      {isLoading && <p className="text-zinc-400">Loading…</p>}
      {error && <p className="text-red-400">{(error as Error).message}</p>}
      {jobs?.length === 0 && <p className="text-zinc-400">No jobs yet — upload a file to get started.</p>}
      <ul className="space-y-2">
        {jobs?.map((j) => (
          <li key={j.id}>
            <Link
              to={`/jobs/${j.id}`}
              className="flex items-center justify-between rounded-lg border border-zinc-800 px-4 py-3 hover:border-brand-500"
            >
              <div>
                <div className="font-medium">{j.mode} · {new Date(j.created_at).toLocaleString()}</div>
                <div className="text-sm text-zinc-500">{j.id.slice(0, 8)}…</div>
              </div>
              <div className="text-sm">
                <span className={STATUS_STYLE[j.status] ?? "text-zinc-300"}>{j.status}</span>
                <span className="ml-3 text-zinc-500">{j.progress.percent}%</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
