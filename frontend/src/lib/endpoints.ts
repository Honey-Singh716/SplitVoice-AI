import { apiFetch } from "./api";
import type { CreateUploadResponse, Job, TrackSummary } from "./types";

export function createUpload(
  file: File,
  mode: "speech" | "singing",
  maxSpeakers: number
): Promise<CreateUploadResponse> {
  const form = new FormData();
  form.append("file", file);
  form.append("mode", mode);
  form.append("max_speakers", String(maxSpeakers));
  return apiFetch<CreateUploadResponse>("/uploads", { method: "POST", body: form });
}

/** PUT the raw file bytes to the Supabase signed upload URL. */
export async function putFileToSignedUrl(url: string, file: File): Promise<void> {
  const res = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": file.type || "application/octet-stream" },
    body: file,
  });
  if (!res.ok) throw new Error(`Storage upload failed: ${res.status}`);
}

export function confirmUpload(jobId: string): Promise<{ job_id: string; status: string }> {
  return apiFetch(`/uploads/${jobId}/confirm`, { method: "POST" });
}

export function listJobs(): Promise<Job[]> {
  return apiFetch<Job[]>("/jobs");
}

export function getJob(jobId: string): Promise<Job> {
  return apiFetch<Job>(`/jobs/${jobId}`);
}

export function cancelJob(jobId: string): Promise<Job> {
  return apiFetch<Job>(`/jobs/${jobId}/cancel`, { method: "POST" });
}

export function listTracks(jobId: string): Promise<TrackSummary[]> {
  return apiFetch<TrackSummary[]>(`/jobs/${jobId}/tracks`);
}

export function deleteJob(jobId: string): Promise<void> {
  return apiFetch<void>(`/jobs/${jobId}`, { method: "DELETE" });
}
