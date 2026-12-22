import { apiFetch } from "./api";
import type {
  Asset, ProcessingJob, ProcessingType, Project, PublicConfig, Track, UploadInitResponse, User,
} from "./types";

// ---- auth ----
export const getMe = () => apiFetch<User>("/me");
export const getUsage = () => apiFetch<{
  total_jobs: number; processed_seconds: number;
  current_storage_bytes: number; storage_quota_bytes: number;
}>("/me/usage");
export const getConfig = () => apiFetch<PublicConfig>("/config");

// ---- projects ----
export const listProjects = () => apiFetch<Project[]>("/projects");
export const getProject = (id: string) => apiFetch<Project>(`/projects/${id}`);
export const createProject = (name: string, description?: string) =>
  apiFetch<Project>("/projects", { method: "POST", json: { name, description } });
export const updateProject = (id: string, patch: Partial<Project>) =>
  apiFetch<Project>(`/projects/${id}`, { method: "PATCH", json: patch });
export const deleteProject = (id: string) =>
  apiFetch<void>(`/projects/${id}`, { method: "DELETE" });

// ---- uploads ----
export const initUpload = (body: {
  filename: string; mime_type?: string; file_size: number; project_id?: string;
}) => apiFetch<UploadInitResponse>("/uploads/init", { method: "POST", json: body });

/** PUT with real progress events and abort support (XHR — fetch can't report
 *  upload progress). Used for signed storage uploads. */
export function putFileToSignedUrl(
  url: string,
  file: File,
  opts: { onProgress?: (frac: number) => void; signal?: AbortSignal } = {},
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) opts.onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(`Storage upload failed: HTTP ${xhr.status}`));
    xhr.onerror = () => reject(new Error("Network error during upload."));
    xhr.onabort = () => reject(new DOMException("Upload cancelled.", "AbortError"));
    opts.signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(file);
  });
}

export const completeUpload = (assetId: string) =>
  apiFetch<Asset>(`/uploads/${assetId}/complete`, { method: "POST" });
export const listAssets = () => apiFetch<Asset[]>("/assets");
export const getAsset = (id: string) => apiFetch<Asset>(`/assets/${id}`);
export const deleteAsset = (id: string) => apiFetch<void>(`/assets/${id}`, { method: "DELETE" });

// ---- jobs ----
export const createJob = (body: {
  asset_id: string; project_id?: string; processing_type?: ProcessingType;
  config?: Record<string, unknown>; idempotency_key?: string;
}) => apiFetch<ProcessingJob>("/jobs", { method: "POST", json: body });

export const listJobs = (status?: string) =>
  apiFetch<ProcessingJob[]>(`/jobs${status ? `?status=${status}` : ""}`);
export const getJob = (id: string) => apiFetch<ProcessingJob>(`/jobs/${id}`);
export const cancelJob = (id: string) =>
  apiFetch<ProcessingJob>(`/jobs/${id}/cancel`, { method: "POST" });
export const listTracks = (jobId: string) => apiFetch<Track[]>(`/jobs/${jobId}/tracks`);

export const renameTrack = (trackId: string, track_name: string) =>
  apiFetch<Track>(`/tracks/${trackId}`, { method: "PATCH", json: { track_name } });

export const deleteTrack = (trackId: string) =>
  apiFetch<void>(`/tracks/${trackId}`, { method: "DELETE" });

export const exportJob = (jobId: string, format: "wav" | "mp3") =>
  apiFetch<{ url: string; format: string; object_path: string }>(
    `/jobs/${jobId}/export`, { method: "POST", json: { format } },
  );
