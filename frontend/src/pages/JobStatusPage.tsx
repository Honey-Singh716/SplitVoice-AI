import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Ban } from "lucide-react";
import { cancelJob, createJob, getJob } from "../lib/endpoints";
import { friendlyError } from "../lib/errors";
import { PageHeader } from "../components/AppLayout";
import { Badge, ErrorState, Spinner } from "../components/ui/Feedback";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import { useToast } from "../components/ui/Toast";
import { useEffect, useRef, useState } from "react";
import type { JobStatus } from "../lib/types";

const STATUS_TONE: Record<JobStatus, "green" | "blue" | "red" | "amber" | "neutral"> = {
  completed: "green", running: "blue", pending: "amber",
  failed: "red", cancelled: "neutral",
};

const STEPS = [
  { key: "queued", label: "Queued" },
  { key: "downloading", label: "Downloading" },
  { key: "separating", label: "Separating stems" },
  { key: "uploading", label: "Uploading results" },
  { key: "done", label: "Ready" },
];

function currentStepIndex(status: JobStatus, progress: number): number {
  if (status === "completed") return 4;
  if (status === "pending") return 0;
  if (progress < 0.1) return 1;
  if (progress < 0.85) return 2;
  return 3;
}

const EQ_BARS = [18, 32, 22, 40, 28, 46, 30, 20, 38, 26, 44, 24, 34, 20, 30, 18];

export default function JobStatusPage() {
  const { jobId } = useParams<{ jobId: string }>();
  const qc = useQueryClient();
  const toast = useToast();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [now, setNow] = useState(Date.now());

  const job = useQuery({
    queryKey: ["job", jobId],
    queryFn: () => getJob(jobId!),
    enabled: !!jobId,
    refetchInterval: (q) =>
      q.state.data && !["completed", "failed", "cancelled"].includes(q.state.data.status)
        ? 2500 : false,
  });

  const active = job.data ? ["pending", "running"].includes(job.data.status) : false;

  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);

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
  const stepIdx = currentStepIndex(j.status, j.progress);
  const elapsedSec = Math.max(0, Math.floor((now - new Date(j.created_at).getTime()) / 1000));
  const elapsedText = `${Math.floor(elapsedSec / 60)}m ${String(elapsedSec % 60).padStart(2, "0")}s`;

  const stageLabel =
    j.status === "completed"
      ? "Separation complete"
      : j.status === "failed"
        ? "Separation failed"
        : j.status === "cancelled"
          ? "Job cancelled"
          : j.status === "pending"
            ? "Waiting for a worker to pick up your job…"
            : STEPS[stepIdx]?.label ?? "Running separation model";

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
        {/* Animated equalizer bars while pending/running */}
        {active && (
          <div className="mb-5 flex items-end justify-center gap-1.5 h-12" aria-hidden>
            {EQ_BARS.map((h, i) => (
              <span
                key={i}
                className="w-1.5 rounded-full bg-gradient-to-t from-accent-500/40 to-[#71efbc]"
                style={{
                  height: `${h}px`,
                  animation: `ws-beat ${0.7 + (i % 5) * 0.14}s ease-in-out ${i * 0.06}s infinite alternate`,
                }}
              />
            ))}
          </div>
        )}

        <div className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-2 text-mist-200 font-medium">
            {active && (
              <span className="h-2 w-2 rounded-full bg-[#71efbc] animate-pulse" aria-hidden />
            )}
            {stageLabel}
          </span>
          <span className="font-mono text-mist-400">
            {active ? `${elapsedText} · ` : ""}{pct}%
          </span>
        </div>

        {/* Progress bar (indeterminate pulse at 0% while active) */}
        <div
          className="mt-3 h-2.5 overflow-hidden rounded-full bg-ink-700"
          role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}
          aria-label="Job progress"
        >
          {active && pct === 0 ? (
            <div className="h-full w-1/3 rounded-full bg-gradient-to-r from-transparent via-accent-400 to-transparent animate-pulse" />
          ) : (
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                j.status === "failed" ? "bg-red-500" : "bg-gradient-to-r from-accent-500 to-[#71efbc]"
              }`}
              style={{ width: `${Math.max(pct, active ? 6 : 0)}%` }}
            />
          )}
        </div>

        {/* Stepper */}
        <div className="mt-5 grid grid-cols-5 gap-2">
          {STEPS.map((s, i) => {
            const done = j.status === "completed" || i < stepIdx;
            const current = active && i === stepIdx;
            return (
              <div key={s.key} className="text-center">
                <div
                  className={`mx-auto mb-1.5 h-1.5 w-full rounded-full transition-all ${
                    done
                      ? "bg-accent-400"
                      : current
                        ? "bg-accent-400/60 animate-pulse"
                        : "bg-ink-800"
                  }`}
                />
                <span className={`text-[11px] ${done || current ? "text-mist-200 font-medium" : "text-mist-500"}`}>
                  {s.label}
                </span>
              </div>
            );
          })}
        </div>

        {j.status === "running" && (
          <p className="mt-4 text-sm text-mist-400">
            Our worker is processing your audio. Progress updates automatically every few seconds.
          </p>
        )}
        {j.status === "pending" && (
          <p className="mt-4 text-sm text-mist-400">
            Your recording is in the processing queue and will start automatically once a worker picks it up.
            {elapsedSec > 15 && (
              <span className="mt-1 block text-xs text-amber-300/90">
                No worker has claimed this job yet. Make sure your worker is running (locally or on a free Colab/Kaggle GPU server).
              </span>
            )}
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
