import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Download, Pause, Play, Trash2, Volume2, VolumeX,
} from "lucide-react";
import { deleteTrack, exportJob, getJob, renameTrack } from "../lib/endpoints";
import TrackWaveform from "../components/TrackWaveform";
import { PageHeader } from "../components/AppLayout";
import { Badge, EmptyState, ErrorState, Spinner } from "../components/ui/Feedback";
import { useToast } from "../components/ui/Toast";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import type { Track } from "../lib/types";

/* ------------------------------------------------------------------ */
/* Persistence                                                         */
/* ------------------------------------------------------------------ */

interface TrackPrefs { muted: boolean; solo: boolean; gain: number }
type Prefs = Record<string, TrackPrefs>;

function loadPrefs(jobId: string): Prefs {
  try {
    return JSON.parse(localStorage.getItem(`vs-editor:${jobId}`) ?? "{}") as Prefs;
  } catch {
    return {};
  }
}
function savePrefs(jobId: string, prefs: Prefs) {
  try { localStorage.setItem(`vs-editor:${jobId}`, JSON.stringify(prefs)); } catch { /* quota */ }
}

/* ------------------------------------------------------------------ */
/* Sources: original + separated tracks share one transport           */
/* ------------------------------------------------------------------ */

interface Source {
  key: string;          // stable id for prefs
  label: string;
  kind: "original" | "track";
  url: string;
  track?: Track;
}

interface Engine {
  ctx: AudioContext;
  buffers: Map<string, AudioBuffer>;
  gains: Map<string, GainNode>;
  sources: AudioBufferSourceNode[];
  startCtxTime: number;
  startOffset: number;   // seconds into buffer at startCtxTime
  playing: boolean;
  maxDuration: number;
}

function fmtTime(s: number) {
  if (!isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  return `${m}:${sec.toFixed(1).padStart(4, "0")}`;
}

export default function WorkspacePage() {
  const { jobId } = useParams<{ jobId: string }>();
  const qc = useQueryClient();
  const toast = useToast();

  const job = useQuery({
    queryKey: ["job", jobId],
    queryFn: () => getJob(jobId!),
    enabled: !!jobId,
    refetchInterval: (q) => (q.state.data?.status === "completed" ? false : 3000),
  });

  const [prefs, setPrefs] = useState<Prefs>({});
  const [engine, setEngine] = useState<Engine | null>(null);
  const [buffersReady, setBuffersReady] = useState(false);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [playhead, setPlayhead] = useState(0);
  const [duration, setDuration] = useState(0);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [exporting, setExporting] = useState<"wav" | "mp3" | null>(null);
  const rafRef = useRef<number>(0);
  const engineRef = useRef<Engine | null>(null);
  engineRef.current = engine;
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  useEffect(() => {
    if (jobId) setPrefs(loadPrefs(jobId));
  }, [jobId]);

  const updatePrefs = useCallback((key: string, patch: Partial<TrackPrefs>) => {
    setPrefs((p) => {
      const cur = p[key] ?? { muted: false, solo: false, gain: 1 };
      const next = { ...p, [key]: { ...cur, ...patch } };
      if (jobId) savePrefs(jobId, next);
      return next;
    });
  }, [jobId]);

  /* ---------- sources ---------- */
  const j = job.data;
  const sources: Source[] = [];
  if (j?.source_download_url) {
    sources.push({ key: "original", label: "Original mix", kind: "original", url: j.source_download_url });
  }
  for (const t of j?.tracks ?? []) {
    if (t.download_url) {
      sources.push({ key: t.id, label: t.track_name ?? t.speaker_label, kind: "track", url: t.download_url, track: t });
    }
  }

  /* ---------- engine ---------- */
  const ensureEngine = useCallback(async () => {
    if (engineRef.current) return engineRef.current;
    const ctx = new AudioContext();
    const eng: Engine = {
      ctx, buffers: new Map(), gains: new Map(), sources: [],
      startCtxTime: 0, startOffset: 0, playing: false, maxDuration: 0,
    };
    setLoadingAudio(true);
    setAudioError(null);
    try {
      for (const s of sources) {
        const res = await fetch(s.url);
        if (!res.ok) throw new Error(`Could not load ${s.label}`);
        const buf = await ctx.decodeAudioData(await res.arrayBuffer());
        eng.buffers.set(s.key, buf);
        const g = ctx.createGain();
        g.connect(ctx.destination);
        eng.gains.set(s.key, g);
        if (buf.duration > eng.maxDuration) eng.maxDuration = buf.duration;
      }
      setDuration(eng.maxDuration);
      applyMix(eng);
      setBuffersReady(true);
      setEngine(eng);
      return eng;
    } catch (e) {
      setAudioError((e as Error).message);
      void ctx.close();
      throw e;
    } finally {
      setLoadingAudio(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sources.map((s) => s.key).join(",")]);

  const applyMix = useCallback((eng: Engine) => {
    const anySolo = Object.values(prefsRef.current).some((p) => p.solo);
    for (const [key, g] of eng.gains) {
      const p = prefsRef.current[key] ?? { muted: false, solo: false, gain: 1 };
      const audible = anySolo ? p.solo : !p.muted;
      // smooth ramp avoids clicks on toggle
      g.gain.cancelScheduledValues(eng.ctx.currentTime);
      g.gain.setTargetAtTime(audible ? p.gain : 0, eng.ctx.currentTime, 0.01);
    }
  }, []);

  useEffect(() => { if (engine) applyMix(engine); }, [prefs, engine, applyMix]);

  const play = useCallback(async () => {
    try {
      const eng = await ensureEngine();
      await eng.ctx.resume(); // autoplay policy: must be inside user gesture
      stopSources(eng);
      const offset = eng.playing ? eng.startOffset + (eng.ctx.currentTime - eng.startCtxTime) : eng.startOffset;
      const maxDur = eng.maxDuration;
      const startAt = Math.min(offset, Math.max(0, maxDur - 0.05));
      eng.sources = [];
      for (const [key, buf] of eng.buffers) {
        const src = eng.ctx.createBufferSource();
        src.buffer = buf;
        src.connect(eng.gains.get(key)!);
        src.start(0, startAt);
        eng.sources.push(src);
      }
      eng.startCtxTime = eng.ctx.currentTime;
      eng.startOffset = startAt;
      eng.playing = true;
      tick(eng);
    } catch { /* audioError already set */ }
  }, [ensureEngine]); // eslint-disable-line react-hooks/exhaustive-deps

  const stopSources = (eng: Engine) => {
    for (const s of eng.sources) { try { s.stop(); } catch { /* noop */ } s.disconnect(); }
    eng.sources = [];
  };

  const pause = useCallback(() => {
    const eng = engineRef.current;
    if (!eng?.playing) return;
    eng.startOffset = eng.startOffset + (eng.ctx.currentTime - eng.startCtxTime);
    stopSources(eng);
    eng.playing = false;
    setPlayhead(eng.startOffset);
  }, []);

  const seek = useCallback(async (t: number) => {
    const eng = engineRef.current ?? (buffersReady ? null : await ensureEngine().catch(() => null));
    if (!eng) return;
    if (eng.playing) {
      eng.startOffset = t;
      eng.startCtxTime = eng.ctx.currentTime;
      stopSources(eng);
      for (const [key, buf] of eng.buffers) {
        const src = eng.ctx.createBufferSource();
        src.buffer = buf;
        src.connect(eng.gains.get(key)!);
        src.start(0, t);
        eng.sources.push(src);
      }
    } else {
      eng.startOffset = t;
    }
    setPlayhead(t);
  }, [buffersReady, ensureEngine]);

  /* rAF playhead */
  const tick = useCallback((eng: Engine) => {
    const loop = () => {
      if (!eng.playing) return;
      const pos = eng.startOffset + (eng.ctx.currentTime - eng.startCtxTime);
      setPlayhead(pos);
      if (pos >= eng.maxDuration - 0.05) { pause(); return; }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
  }, [pause]);

  useEffect(() => () => {
    cancelAnimationFrame(rafRef.current);
    const eng = engineRef.current;
    if (eng) { stopSources(eng); void eng.ctx.close(); }
  }, []);

  /* ---------- mutations ---------- */
  const rename = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => renameTrack(id, name),
    onSuccess: () => {
      setRenaming(null);
      qc.invalidateQueries({ queryKey: ["job", jobId] });
      toast("success", "Track renamed.");
    },
    onError: (e) => toast("error", (e as Error).message),
  });

  const del = useMutation({
    mutationFn: (id: string) => deleteTrack(id),
    onSuccess: () => {
      setDeleteId(null);
      qc.invalidateQueries({ queryKey: ["job", jobId] });
      toast("success", "Track removed from project.");
    },
    onError: (e) => { setDeleteId(null); toast("error", (e as Error).message); },
  });

  const doExport = async (format: "wav" | "mp3") => {
    if (!jobId) return;
    setExporting(format);
    try {
      const res = await exportJob(jobId, format);
      const a = document.createElement("a");
      a.href = res.url;
      a.download = `voicesplit-mixdown.${format}`;
      a.click();
      toast("success", `Mixdown exported as ${format.toUpperCase()}.`);
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setExporting(null);
    }
  };

  /* ---------- render guards ---------- */
  if (job.isLoading) return <Spinner />;
  if (job.error || !j) return <ErrorState message={(job.error as Error)?.message ?? "Job not found."} />;

  if (j.status !== "completed") {
    return (
      <div>
        <PageHeader title="Workspace" subtitle="This job hasn't finished yet." />
        <div className="card p-6 text-sm text-mist-400">
          Status: <Badge>{j.status}</Badge> —{" "}
          <Link to={`/jobs/${j.id}`} className="text-accent-400 hover:underline">view job status</Link>
        </div>
      </div>
    );
  }

  const hasTracks = j.tracks.length > 0;
  const anySolo = Object.values(prefs).some((p) => p.solo);

  return (
    <div>
      <Link to={`/jobs/${j.id}`} className="mb-4 inline-flex items-center gap-1 text-sm text-mist-400 hover:text-mist-100">
        <ArrowLeft className="h-4 w-4" /> Job status
      </Link>
      <PageHeader
        title="Track editor"
        subtitle={`${j.tracks.length} separated track${j.tracks.length === 1 ? "" : "s"} · ${j.model_runs[0]?.model_name ?? "model"}`}
      />

      {!hasTracks && (
        <EmptyState title="No tracks" body="This job completed but produced no tracks." />
      )}

      {hasTracks && (
        <>
          {/* Transport */}
          <div className="card sticky top-0 z-10 mb-4 flex items-center gap-4 p-4">
            <button
              className="btn-primary !px-4"
              onClick={engine?.playing ? pause : play}
              disabled={loadingAudio}
              aria-label={engine?.playing ? "Pause" : "Play"}
            >
              {engine?.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <div className="min-w-0 flex-1">
              <input
                type="range" min={0} max={duration || 1} step={0.05}
                value={Math.min(playhead, duration || 1)}
                onChange={(e) => void seek(Number(e.target.value))}
                className="w-full accent-accent-500"
                aria-label="Seek"
              />
            </div>
            <span className="shrink-0 font-mono text-sm text-mist-300">
              {fmtTime(playhead)} / {fmtTime(duration)}
            </span>
            {loadingAudio && <Spinner label="Decoding…" />}
          </div>

          {audioError && (
            <div className="card mb-4 border-red-900/50 bg-red-950/20 p-4 text-sm text-red-300" role="alert">
              Playback unavailable: {audioError}. Tracks can still be downloaded.
            </div>
          )}
          {anySolo && (
            <p className="mb-3 text-sm text-accent-300" role="status">Solo mode active.</p>
          )}

          {/* Tracks */}
          <div className="space-y-4">
            {sources.map((s) => {
              const p = prefs[s.key] ?? { muted: false, solo: false, gain: 1 };
              const audible = anySolo ? p.solo : !p.muted;
              const isOriginal = s.kind === "original";
              return (
                <div key={s.key} className="card p-5">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1">
                      {renaming === s.key && s.track ? (
                        <form
                          className="flex gap-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (renameValue.trim()) rename.mutate({ id: s.track!.id, name: renameValue.trim() });
                          }}
                        >
                          <input
                            className="input !w-56" value={renameValue} autoFocus
                            onChange={(e) => setRenameValue(e.target.value)}
                            aria-label="Track name"
                          />
                          <button type="submit" className="btn-primary px-3 py-1 text-xs">Save</button>
                          <button type="button" className="btn-ghost px-3 py-1 text-xs" onClick={() => setRenaming(null)}>Cancel</button>
                        </form>
                      ) : (
                        <div className="flex items-center gap-2">
                          <h3 className="truncate font-semibold">{s.label}</h3>
                          {isOriginal && <Badge tone="blue">original</Badge>}
                          {!audible && <Badge tone="neutral">silent</Badge>}
                          {s.track && (
                            <button
                              className="text-2xs text-mist-500 underline-offset-2 hover:text-mist-200 hover:underline"
                              onClick={() => { setRenaming(s.key); setRenameValue(s.label); }}
                            >
                              rename
                            </button>
                          )}
                        </div>
                      )}
                      {!isOriginal && s.track && (
                        <p className="text-2xs text-mist-500">
                          {s.track.sample_rate ? `${s.track.sample_rate} Hz` : ""}
                          {s.track.channels ? ` · ${s.track.channels} ch` : ""}
                          {s.track.duration ? ` · ${s.track.duration.toFixed(1)}s` : ""}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        className={`btn-ghost p-2 ${p.muted ? "text-red-400" : ""}`}
                        onClick={() => updatePrefs(s.key, { muted: !p.muted })}
                        aria-label={`${p.muted ? "Unmute" : "Mute"} ${s.label}`}
                        aria-pressed={p.muted}
                      >
                        {p.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                      </button>
                      <button
                        className={`btn-ghost px-2 py-1 text-xs ${p.solo ? "bg-accent-500/15 text-accent-300" : ""}`}
                        onClick={() => updatePrefs(s.key, { solo: !p.solo })}
                        aria-pressed={p.solo}
                        aria-label={`Solo ${s.label}`}
                      >
                        SOLO
                      </button>
                      <a
                        href={s.url} download={`${s.label.replace(/\s+/g, "-")}.wav`}
                        className="btn-ghost p-2" aria-label={`Download ${s.label}`}
                      >
                        <Download className="h-4 w-4" />
                      </a>
                      {s.track && (
                        <button
                          className="btn-ghost p-2 text-red-400"
                          onClick={() => setDeleteId(s.track!.id)}
                          aria-label={`Delete ${s.label} from project`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-3"><TrackWaveform url={s.url} /></div>
                  <div className="mt-3 flex items-center gap-3">
                    <label htmlFor={`gain-${s.key}`} className="text-2xs text-mist-500">Vol</label>
                    <input
                      id={`gain-${s.key}`} type="range" min={0} max={1.5} step={0.05}
                      value={p.gain}
                      onChange={(e) => updatePrefs(s.key, { gain: Number(e.target.value) })}
                      className="w-32 accent-accent-500"
                      aria-label={`Volume for ${s.label}`}
                    />
                    <span className="font-mono text-2xs text-mist-400">{Math.round(p.gain * 100)}%</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Export */}
          <section className="card mt-6 p-5">
            <h2 className="font-semibold">Export</h2>
            <p className="mt-1 text-sm text-mist-400">
              Combined mixdown is rendered server-side from the actual track files.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button className="btn-primary" disabled={!!exporting} onClick={() => void doExport("wav")}>
                {exporting === "wav" ? "Rendering…" : "Export mixdown WAV"}
              </button>
              <button className="btn-secondary" disabled={!!exporting} onClick={() => void doExport("mp3")}>
                {exporting === "mp3" ? "Rendering…" : "Export mixdown MP3"}
              </button>
            </div>
          </section>
        </>
      )}

      <ConfirmDialog
        open={deleteId !== null}
        title="Delete this track?"
        body="Removes the track file and its metadata from this project. The other tracks are unaffected."
        confirmLabel="Delete track"
        danger
        busy={del.isPending}
        onConfirm={() => deleteId && del.mutate(deleteId)}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
