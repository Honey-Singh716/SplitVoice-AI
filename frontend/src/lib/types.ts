/** Shared API types mirroring backend app/schemas/*.py and docs/api-contract.md. */

export type JobStatus = "pending" | "running" | "completed" | "failed" | "cancelled";
export type ProcessingType = "speech_separation" | "singing_separation" | "music_separation";
export type ProjectStatus = "active" | "archived";

export interface User {
  id: string;
  email: string | null;
  created_at: string;
}

export interface Project {
  id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  created_at: string;
  updated_at: string;
}

export interface Asset {
  id: string;
  project_id: string | null;
  filename: string;
  mime_type: string | null;
  file_size: number;
  duration: number | null;
  sample_rate: number | null;
  channels: number | null;
  kind: string;
  created_at: string;
  expires_at: string | null;
  download_url?: string | null;
}

export interface Track {
  id: string;
  speaker_label: string;
  track_name: string | null;
  duration: number | null;
  sample_rate: number | null;
  channels: number | null;
  download_url: string | null;
}

export interface ModelRun {
  model_name: string;
  model_version: string | null;
  device: string;
  processing_duration: number | null;
}

export interface ProcessingJob {
  id: string;
  project_id: string | null;
  source_asset_id?: string | null;
  source_download_url?: string | null;
  status: JobStatus;
  progress: number;               // 0..1
  processing_type: ProcessingType;
  error_code: string | null;
  error_message: string | null;
  attempts: number;
  tracks: Track[];
  model_runs: ModelRun[];
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
}

export interface UploadInitResponse {
  asset_id: string;
  upload_url: string;
  storage_path: string;
  expires_at: string | null;
}

export interface PublicConfig {
  version: string;
  env: string;
  features: {
    speech_separation: boolean;
    singing_separation: boolean;
    music_separation: boolean;
    max_upload_bytes: number;
    allowed_extensions: string[];
  };
  limits: {
    max_active_jobs: number;
    storage_quota_bytes: number;
    max_audio_duration_seconds: number;
  };
}
