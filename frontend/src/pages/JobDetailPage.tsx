import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { getJob } from "../lib/endpoints";

/**
 * Track preview UI (WaveSurfer waveforms, mute/solo, mixdown) lands in
 * Phase 1/2 — see docs/roadmap.md. This page shows real job status now.
 */
export default function JobDetailPage() {
  const { jobId } = useParams<{ jobId: string }>();
  const { data: job, isLoading, error } = useQuery({
    queryKey: ["job", jobId],
    queryFn: () => getJob(jobId!),
    refetchInterval: (q) =>
      q.state.data && ["completed", "failed", "cancelled"].includes(q.state.data.status)
        ? false
        : 3000,
  });

  if (isLoading) return <p className="text-zinc-400">Loading job…</p>;
  if (error) return <p className="text-red-400">{(error as Error).message}</p>;
  if (!job) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold capitalize">{job.mode} separation</h1>
          <p className="text-sm text-zinc-500">Job {job.id}</p>
        </div>
        <Link to="/jobs" className="text-sm text-brand-500 hover:underline">← All jobs</Link>
      </div>

      <div className="rounded-xl border border-zinc-800 p-5">
        <div className="flex justify-between text-sm">
          <span className="capitalize">{job.status}</span>
          <span>{job.progress.percent}%</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded bg-zinc-800">
          <div className="h-full bg-brand-500 transition-all" style={{ width: `${job.progress.percent}%` }} />
        </div>
        {job.progress.stage && <p className="mt-2 text-xs text-zinc-500">stage: {job.progress.stage}</p>}
        {job.error && (
          <p className="mt-3 text-sm text-red-400">{job.error.code}: {job.error.message}</p>
        )}
      </div>

      {job.tracks.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-semibold">Separated tracks</h2>
          {job.tracks.map((t) => (
            <div key={t.id} className="rounded-lg border border-zinc-800 p-4">
              <div className="flex items-center justify-between">
                <span className="font-medium">{t.label}</span>
                <div className="flex gap-3 text-sm">
                  {t.playback_url && <audio controls src={t.playback_url} className="h-8" />}
                  {t.download_url && (
                    <a href={t.download_url} download className="text-brand-500 hover:underline self-center">
                      Download
                    </a>
                  )}
                </div>
              </div>
              {/* WaveSurfer waveform + mute/solo controls: Phase 2 */}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
