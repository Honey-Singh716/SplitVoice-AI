import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { UploadCloud, Mic, Music2 } from "lucide-react";
import { confirmUpload, createUpload, putFileToSignedUrl } from "../lib/endpoints";
import { useUploadStore } from "../stores/useUploadStore";
import { isSupabaseConfigured } from "../lib/supabase";

const ACCEPTED = ".wav,.mp3,.flac,.ogg,.m4a,.aac,.opus";

export default function HomePage() {
  const navigate = useNavigate();
  const { file, mode, maxSpeakers, setFile, setMode, setMaxSpeakers, reset } = useUploadStore();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const upload = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Choose an audio file first.");
      const created = await createUpload(file, mode, maxSpeakers);
      await putFileToSignedUrl(created.upload.url, file);
      await confirmUpload(created.job_id);
      return created.job_id;
    },
    onSuccess: (jobId) => {
      reset();
      navigate(`/jobs/${jobId}`);
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Upload failed."),
  });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Split overlapping voices</h1>
        <p className="mt-2 text-zinc-400">
          Upload a recording with multiple speakers or singers. VoiceSplit AI
          separates them into individual, synchronized tracks — processed
          locally on your machine.
        </p>
      </div>

      {!isSupabaseConfigured() && (
        <div className="rounded-lg border border-amber-700/50 bg-amber-950/30 p-4 text-sm text-amber-200">
          Supabase is not configured. Set <code>VITE_SUPABASE_URL</code> and{" "}
          <code>VITE_SUPABASE_ANON_KEY</code> in <code>frontend/.env.local</code> and sign in to upload.
        </div>
      )}

      <div
        className="cursor-pointer rounded-xl border-2 border-dashed border-zinc-700 p-10 text-center transition hover:border-brand-500"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f) setFile(f);
        }}
      >
        <UploadCloud className="mx-auto h-10 w-10 text-zinc-500" />
        <p className="mt-3 font-medium">{file ? file.name : "Drop an audio file or click to browse"}</p>
        <p className="mt-1 text-sm text-zinc-500">WAV, MP3, FLAC, OGG, M4A, AAC, OPUS — up to ~500 MB</p>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED}
          className="hidden"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-zinc-800 p-5">
          <div className="flex items-center gap-2 font-medium">
            <Mic className="h-5 w-5 text-brand-500" /> Speech separation
          </div>
          <p className="mt-2 text-sm text-zinc-400">
            Multiple people talking over each other → individual voice tracks.
          </p>
          <label className={`mt-4 flex cursor-pointer items-center gap-2 text-sm ${mode === "speech" ? "text-brand-500" : "text-zinc-400"}`}>
            <input type="radio" checked={mode === "speech"} onChange={() => setMode("speech")} />
            Speech mode
          </label>
        </div>
        <div className="rounded-xl border border-zinc-800 p-5">
          <div className="flex items-center gap-2 font-medium">
            <Music2 className="h-5 w-5 text-brand-500" /> Singer separation
          </div>
          <p className="mt-2 text-sm text-zinc-400">
            Multiple singers at once → per-singer tracks (experimental; requires
            the singing model and more RAM).
          </p>
          <label className={`mt-4 flex cursor-pointer items-center gap-2 text-sm ${mode === "singing" ? "text-brand-500" : "text-zinc-400"}`}>
            <input type="radio" checked={mode === "singing"} onChange={() => setMode("singing")} />
            Singing mode
          </label>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <label className="text-sm text-zinc-400">
          Max speakers/singers:{" "}
          <select
            className="ml-2 rounded border border-zinc-700 bg-zinc-900 px-2 py-1"
            value={maxSpeakers}
            onChange={(e) => setMaxSpeakers(Number(e.target.value))}
          >
            {[2, 3, 4, 6, 8].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <button
          disabled={!file || upload.isPending}
          onClick={() => { setError(null); upload.mutate(); }}
          className="rounded-lg bg-brand-600 px-5 py-2.5 font-medium hover:bg-brand-700 disabled:opacity-40"
        >
          {upload.isPending ? "Uploading…" : "Separate voices"}
        </button>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}
    </div>
  );
}
