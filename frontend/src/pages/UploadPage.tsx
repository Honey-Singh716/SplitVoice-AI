import { useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UploadCloud, FileAudio, X } from "lucide-react";
import {
  completeUpload, createJob, getConfig, initUpload, listProjects,
  putFileToSignedUrl,
} from "../lib/endpoints";
import { PageHeader } from "../components/AppLayout";
import { ErrorState, Spinner } from "../components/ui/Feedback";
import { useToast } from "../components/ui/Toast";
import type { ProcessingType } from "../lib/types";

const ACCEPTED = ".wav,.mp3,.flac,.ogg,.m4a,.aac,.opus";

interface FileMeta { duration: number | null; sampleRate: number | null; channels: number | null }

function probeAudio(file: File): Promise<FileMeta> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = "metadata";
    const done = (m: FileMeta) => { URL.revokeObjectURL(url); resolve(m); };
    audio.onloadedmetadata = () =>
      done({
        duration: isFinite(audio.duration) ? audio.duration : null,
        sampleRate: null, // browsers don't expose sample rate pre-decode
        channels: null,
      });
    audio.onerror = () => done({ duration: null, sampleRate: null, channels: null });
    audio.src = url;
  });
}

export default function UploadPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const qc = useQueryClient();
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const idemRef = useRef<string>(crypto.randomUUID());

  const [file, setFile] = useState<File | null>(null);
  const [meta, setMeta] = useState<FileMeta | null>(null);
  const [projectId, setProjectId] = useState(params.get("project") ?? "");
  const [processingType, setProcessingType] = useState<ProcessingType>(
    (params.get("type") as ProcessingType) === "music_separation" ? "music_separation" : "speech_separation",
  );
  const isMusic = processingType === "music_separation" || processingType === "singing_separation";
  const [maxSpeakers, setMaxSpeakers] = useState(2);
  const [autoStart, setAutoStart] = useState(true);
  const [stage, setStage] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null); // 0..1 upload frac
  const [uploadError, setUploadError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const config = useQuery({ queryKey: ["config"], queryFn: getConfig, staleTime: 60_000 });
  const projects = useQuery({ queryKey: ["projects"], queryFn: listProjects });

  const pickFile = async (f: File | null) => {
    setFile(f);
    idemRef.current = crypto.randomUUID();
    setMeta(null);
    setUploadError(null);
    if (f) setMeta(await probeAudio(f));
  };

  const upload = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Choose an audio file first.");
      abortRef.current = new AbortController();
      setStage("Requesting upload slot…");
      setProgress(null);
      const init = await initUpload({
        filename: file.name,
        mime_type: file.type || undefined,
        file_size: file.size,
        project_id: projectId || undefined,
      });
      setStage("Uploading to private storage…");
      await putFileToSignedUrl(init.upload_url, file, {
        signal: abortRef.current.signal,
        onProgress: setProgress,
      });
      setStage("Finalizing upload…");
      setProgress(null);
      const asset = await completeUpload(init.asset_id);
      if (!autoStart) return { asset, jobId: null as string | null };
      setStage("Queueing separation job…");
      const job = await createJob({
        asset_id: asset.id,
        project_id: projectId || undefined,
        processing_type: processingType,
        config: { max_speakers: maxSpeakers },
        idempotency_key: idemRef.current,
      });
      return { asset, jobId: job.id as string | null };
    },
    onSuccess: ({ jobId }) => {
      qc.invalidateQueries({ queryKey: ["jobs"] });
      qc.invalidateQueries({ queryKey: ["assets"] });
      toast("success", jobId ? "Upload complete — job queued." : "Upload complete.");
      navigate(jobId ? `/jobs/${jobId}` : "/dashboard");
    },
    onError: (e) => {
      setStage(null);
      setProgress(null);
      if ((e as Error).name !== "AbortError") {
        setUploadError((e as Error).message);
        toast("error", (e as Error).message);
      }
    },
  });

  const cancelUpload = () => abortRef.current?.abort();

  const maxBytes = config.data?.features.max_upload_bytes ?? 500 * 1024 * 1024;
  const maxDuration = config.data?.limits.max_audio_duration_seconds ?? 3600;
  const allowedExts = (config.data?.features.allowed_extensions ?? ACCEPTED.split(","))
    .map((e) => e.replace(/^\./, "").toLowerCase());

  const ext = file ? (file.name.split(".").pop() ?? "").toLowerCase() : "";
  const badExt = file ? !allowedExts.includes(ext) : false;
  const fileTooBig = file ? file.size > maxBytes : false;
  const tooLong = meta?.duration != null && meta.duration > maxDuration;
  const invalid = badExt || fileTooBig || !!tooLong;

  const fmtDur = (s: number) =>
    `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  return (
    <div>
      <PageHeader title="Upload audio" subtitle="Add a recording to separate." />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Dropzone */}
        <div className="lg:col-span-2">
          <div
            className="card cursor-pointer border-dashed p-10 text-center transition-colors hover:border-accent-600/60"
            style={{ borderStyle: "dashed" }}
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); void pickFile(e.dataTransfer.files?.[0] ?? null); }}
            role="button" tabIndex={0}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
            aria-label="Choose audio file"
          >
            <UploadCloud className="mx-auto h-10 w-10 text-mist-500" aria-hidden />
            <p className="mt-3 font-medium">
              {file ? file.name : "Drop an audio file or click to browse"}
            </p>
            <p className="mt-1 text-sm text-mist-500">
              {allowedExts.map((e) => e.toUpperCase()).join(", ")} — up to {(maxBytes / 1024 ** 3).toFixed(1)} GB,
              max {fmtDur(maxDuration)}
            </p>
            <input
              ref={inputRef} type="file" accept={ACCEPTED} className="hidden"
              onChange={(e) => void pickFile(e.target.files?.[0] ?? null)}
            />
          </div>

          {file && (
            <div className="card mt-4 p-4">
              <div className="flex items-center gap-3">
                <FileAudio className="h-5 w-5 shrink-0 text-accent-400" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{file.name}</p>
                  <p className="text-2xs text-mist-500">
                    {(file.size / 1024 / 1024).toFixed(1)} MB
                    {meta?.duration != null && ` · ${fmtDur(meta.duration)}`}
                  </p>
                </div>
                {!upload.isPending && (
                  <button className="btn-ghost p-1.5" onClick={() => void pickFile(null)} aria-label="Remove file">
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              {badExt && <p className="mt-2 text-sm text-red-400">Unsupported format — allowed: {allowedExts.join(", ")}</p>}
              {fileTooBig && <p className="mt-2 text-sm text-red-400">File exceeds the {(maxBytes / 1024 ** 3).toFixed(1)} GB limit.</p>}
              {tooLong && <p className="mt-2 text-sm text-red-400">Duration exceeds the {fmtDur(maxDuration)} limit.</p>}
              {meta?.duration == null && file && !upload.isPending && (
                <p className="mt-2 text-2xs text-mist-500">Duration unavailable — the server will validate after upload.</p>
              )}

              {upload.isPending && progress != null && (
                <div className="mt-3">
                  <div className="flex justify-between text-2xs text-mist-400">
                    <span>{stage}</span><span>{Math.round(progress * 100)}%</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded bg-ink-700">
                    <div className="h-full bg-accent-500 transition-all" style={{ width: `${progress * 100}%` }} />
                  </div>
                  <button className="btn-ghost mt-2 px-2 py-1 text-xs text-red-400" onClick={cancelUpload}>
                    Cancel upload
                  </button>
                </div>
              )}
              {upload.isPending && progress == null && <div className="mt-3"><Spinner label={stage ?? "Working…"} /></div>}
              {uploadError && (
                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="text-sm text-red-300" role="alert">{uploadError}</p>
                  <button className="btn-secondary px-3 py-1 text-xs" onClick={() => upload.mutate()}>
                    Retry
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Options */}
        <div className="space-y-4">
          <div className="card p-5">
            <h2 className="mb-4 font-semibold">Processing</h2>
            <div className="space-y-4">
              <div>
                <span className="label" id="ptype-label">What would you like to separate?</span>
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-labelledby="ptype-label">
                  {([["speech_separation", "Human voices", "Individual speaker tracks"],
                     ["music_separation", "Music", "Vocals, drums, bass & more"]] as const).map(([v, t, d]) => (
                    <button
                      key={v} type="button" role="radio"
                      aria-checked={processingType === v}
                      onClick={() => setProcessingType(v)}
                      className={`rounded-lg border p-3 text-left text-sm transition-colors ${
                        processingType === v
                          ? "border-accent-500 bg-accent-500/10"
                          : "border-ink-600 hover:border-ink-500"
                      }`}
                    >
                      <div className="font-medium">{t}</div>
                      <div className="mt-0.5 text-2xs text-mist-500">{d}</div>
                    </button>
                  ))}
                </div>
                {isMusic && (
                  <div className="mt-2 rounded-md border border-ink-600 bg-ink-850/60 p-3 text-2xs leading-5 text-mist-400">
                    <p className="font-medium text-mist-200">Expected stems</p>
                    <p className="mt-1">
                      Vocals · Drums · Bass · Other instruments — 4 tracks.
                      Guitar and piano are <em>not</em> separated individually
                      by the current model. Results vary with mix complexity.
                    </p>
                  </div>
                )}
              </div>
              {!isMusic && (
              <div>
                <label htmlFor="speakers" className="label">Max speakers</label>
                <select id="speakers" className="input" value={maxSpeakers}
                  onChange={(e) => setMaxSpeakers(Number(e.target.value))}>
                  {[2, 3, 4, 6, 8].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
                <p className="mt-1 text-2xs text-mist-500">
                  The selected model clamps this to what it actually supports —
                  e.g. SepFormer outputs 2 sources.
                </p>
              </div>
              )}
              <div>
                <label htmlFor="project" className="label">Project <span className="text-mist-500">(optional)</span></label>
                <select id="project" className="input" value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}>
                  <option value="">No project</option>
                  {projects.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <label className="flex items-center gap-2 text-sm text-mist-300">
                <input type="checkbox" checked={autoStart} onChange={(e) => setAutoStart(e.target.checked)}
                  className="h-4 w-4 accent-accent-500" />
                Start separation immediately after upload
              </label>
            </div>
          </div>

          {config.error && <ErrorState message="Could not load server config — defaults shown." />}

          {!upload.isPending && (
            <button
              className="btn-primary w-full py-3"
              disabled={!file || invalid || upload.isPending}
              onClick={() => upload.mutate()}
            >
              {autoStart ? "Upload & separate" : "Upload only"}
            </button>
          )}
          {upload.isPending && progress == null && <Spinner label={stage ?? "Working…"} />}
        </div>
      </div>
    </div>
  );
}
