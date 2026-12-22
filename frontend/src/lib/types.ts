/** Shared API types mirroring docs/api-contract.md and backend schemas. */

export type SeparationMode = "speech" | "singing";
export type JobStatus =
  | "uploaded" | "queued" | "claimed" | "separating"
  | "uploading" | "completed" | "failed" | "cancelled";

export interface JobProgress { stage: string | null; percent: number }
export interface JobError { code: string; message: string }

export interface TrackSummary {
  id: string;
  index: number;
  label: string;
  duration_ms: number | null;
  sample_rate: number | null;
  format: string;
  playback_url: string | null;
  download_url: string | null;
}

export interface Job {
  id: string;
  status: JobStatus;
  mode: SeparationMode;
  progress: JobProgress;
  tracks: TrackSummary[];
  error: JobError | null;
  created_at: string;
  completed_at: string | null;
}

export interface CreateUploadResponse {
  job_id: string;
  upload: { url: string; path: string; method: string };
}
