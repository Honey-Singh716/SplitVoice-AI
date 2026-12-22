import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Ban } from "lucide-react";
import { cancelJob, createJob, getJob } from "../lib/endpoints";
import { friendlyError } from "../lib/errors";
import { PageHeader } from "../components/AppLayout";
import { Badge, ErrorState, Spinner } from "../components/ui/Feedback";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import { useToast } from "../components/ui/Toast";
import { useRef, useState } from "react";
import type { JobStatus } from "../lib/types";

const STATUS_TONE: Record<JobStatus, "green" | "blue" | "red" | "amber" | "neutral"> = {
  completed: "green", running: "blue", pending: "amber",
  failed: "red", cancelled: "neutral",
};

const STAGE_LABELS: Record<string, string> = {
  downloading: "Downloading source audio",
  probing: "Probing audio metadata",
  separating: "Running separation model",
  encoding: "Encoding tracks",
  uploading: "Uploading results",
  done: "Complete",
};

export default function JobStatusPage() {
  const { jobId } = useParams<{ jobId: string }>();
  const qc = useQueryClient();
  const toast = useToast();
  const [confirmCancel, setConfirmCancel] = useState(false);

  const job = useQuery({
    queryKey: ["job", jobId],
    queryFn: () => getJob(jobId!),
    enabled: !!jobId,
    refetchInterval: (q) =>
      q.state.data && !["completed", "failed", "cancelled"].includes(q.state.data.status)
        ? 2500 : false,
  });

  const retryIdem = useRef<string | null>(null);
  const retry = useMutation({
    mutationFn: () => {
      retryIdem.current ??= crypto.randomUUID();
      return createJob({
        asset_id: j.source_asset_id!,
        project_id: j.project_id ?? undefined,
        processing_type: j.processing_type,
        config: { retry_of: j.id },
        idempotency_key: retryIdem.current,
      });
    },
    onSuccess: (job) => {
      toast("success", "Retry queued.");
      window.location.href = `/jobs/${job.id}`;
    },
    onError: (e) => toast("error", (e as Error).message),
  });

  const cancel = useMutation({
    mutationFn: () => cancelJob(jobId!),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["job", jobId] });
      setConfirmCancel(false);
      toast("info", "Job cancelled.");
    },
    onError: (e) => { setConfirmCancel(false); toast("error", (e as Error).message); },
  });

  if (job.isLoading) return <Spinner />;
  if (job.error || !job.data) {
    return <ErrorState message={(job.error as Error)?.message ?? "Job not found."} />;
  }
  const j = job.data;
  const pct = Math.round(j.progress * 100);
  const cancellable = j.status === "pending" || j.status === "running";

  return (
    <div className="mx-auto max-w-2xl">
      <Link to="/dashboard" className="mb-4 inline-flex items-center gap-1 text-sm text-mist-400 hover:text-mist-100">
        <ArrowLeft className="h-4 w-4" /> Dashboard
      </Link>
      <PageHeader
        title={j.processing_type.replace(/_/g, " ")}
        subtitle={`Job ${j.id.slice(0, 8)}… · created ${new Date(j.created_at).toLocaleString()}`}
        action={<Badge tone={STATUS_TONE[j.status]}>{j.status}</Badge>}
      />

      <div className="card p-6">
        <div className="flex items-center justify-between text-sm">
          <span className="text-mist-300">
            {j.status === "completed" ? "Finished" : STAGE_LABELS["separating"]}
          </span>
          <span className="font-mono text-mist-400">{pct}%</span>
        </div>
        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-ink-700"
          role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}
          aria-label="Job progress"
        >
          <div className="h-full bg-accent-500 transition-all duration-500" style={{ width: `${pct}%` }} />
        </div>
        {j.status === "running" && (
          <p className="mt-3 text-sm text-mist-400">
            Our processing service is working on this recording. Separation of
            long files takes real compute time — progress above is live.
          </p>
        )}
        {j.status === "pending" && (
          <p className="mt-3 text-sm text-mist-400">
            Your recording is in the processing queue and will start
            automatically — no action needed.
          </p>
        )}
        {j.error_message && (
          <div className="mt-4 rounded-lg border border-red-900/50 bg-red-950/20 p-3 text-sm text-red-300" role="alert">
            {friendlyError(j.error_code, j.error_message)}
          </div>
        )}
        {j.attempts > 1 && (
          <p className="mt-3 text-2xs text-mist-500">Attempt {j.attempts} of {j.attempts + 1} max</p>
        )}
      </div>

      {j.status === "completed" && (
        <div className="card mt-6 p-6">
          <h2 className="font-semibold">Tracks ready</h2>
          <p className="mt-1 text-sm text-mist-400">
            {j.tracks.length} separated track{j.tracks.length === 1 ? "" : "s"} produced by{" "}
            {j.model_runs[0]?.model_name ?? "the model"}.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link to={`/workspace/${j.id}`} className="btn-primary">Open workspace</Link>
            <Link to="/export" className="btn-secondary">Export center</Link>
          </div>
        </div>
      )}

      <div className="mt-6 flex gap-3">
        {cancellable && (
          <button className="btn-danger" onClick={() => setConfirmCancel(true)}>
            <Ban className="h-4 w-4" /> Cancel job
          </button>
        )}
        {j.status === "failed" && j.source_asset_id && (
          <button className="btn-secondary" disabled={retry.isPending} onClick={() => retry.mutate()}>
            {retry.isPending ? "Queuing…" : "Retry job"}
          </button>
        )}
      </div>

      <ConfirmDialog
        open={confirmCancel}
        title="Cancel this job?"
        body="Processing will stop at the next checkpoint. You can re-submit later."
        confirmLabel="Cancel job"
        danger
        busy={cancel.isPending}
        onConfirm={() => cancel.mutate()}
        onCancel={() => setConfirmCancel(false)}
      />
    </div>
  );
}
