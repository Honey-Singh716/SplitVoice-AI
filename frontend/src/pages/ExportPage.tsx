import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { listJobs } from "../lib/endpoints";
import { PageHeader } from "../components/AppLayout";
import { EmptyState, ErrorState, Spinner } from "../components/ui/Feedback";

export default function ExportPage() {
  const jobs = useQuery({ queryKey: ["jobs"], queryFn: () => listJobs() });
  const done = (jobs.data ?? []).filter((j) => j.status === "completed" && j.tracks.length > 0);

  return (
    <div>
      <PageHeader title="Export center" subtitle="Download separated tracks from completed jobs." />

      {jobs.isLoading && <Spinner />}
      {jobs.error && <ErrorState message={(jobs.error as Error).message} onRetry={() => jobs.refetch()} />}
      {jobs.data && done.length === 0 && (
        <EmptyState
          icon={<Download className="h-8 w-8" />}
          title="Nothing to export yet"
          body="Completed separation jobs will appear here with downloadable WAV tracks."
        />
      )}

      <div className="space-y-6">
        {done.map((j) => (
          <div key={j.id} className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold capitalize">{j.processing_type.replace(/_/g, " ")}</h3>
                <p className="text-2xs text-mist-500">
                  {j.tracks.length} tracks · completed {new Date(j.completed_at ?? j.created_at).toLocaleString()}
                </p>
              </div>
              <div className="flex gap-2">
                <Link to={`/workspace/${j.id}`} className="btn-ghost px-3 py-1.5 text-xs">Open workspace</Link>
              </div>
            </div>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {j.tracks.map((t) => (
                <li key={t.id} className="flex items-center justify-between rounded-lg border border-ink-600 bg-ink-800/50 px-3 py-2">
                  <span className="truncate text-sm">{t.track_name ?? t.speaker_label}</span>
                  {t.download_url ? (
                    <a
                      href={t.download_url}
                      download={`${t.track_name ?? t.speaker_label}.wav`}
                      className="btn-secondary px-2.5 py-1 text-xs"
                      aria-label={`Download ${t.speaker_label}`}
                    >
                      <Download className="h-3.5 w-3.5" /> WAV
                    </a>
                  ) : (
                    <span className="text-2xs text-mist-500">unavailable</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
