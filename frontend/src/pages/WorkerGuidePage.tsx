import { Link } from "react-router-dom";
import { PageHeader } from "../components/AppLayout";

const STEPS = [
  {
    title: "1. Install prerequisites",
    body: "Python 3.11+ and FFmpeg on your Windows machine. Verify with `ffmpeg -version`.",
    code: "winget install Python.Python.3.12 Gyan.FFmpeg\npython --version\nffmpeg -version",
  },
  {
    title: "2. Install the worker + engine",
    body: "From the repo root in PowerShell:",
    code: "cd local-worker\npython -m venv .venv\n.\\.venv\\Scripts\\Activate.ps1\npip install -e ..\\ai-engine -e .",
  },
  {
    title: "3. Configure",
    body: "Copy the env example and set your API URL plus a worker token (any long random string — must match backend WORKER_TOKEN).",
    code: "copy .env.example .env\n# edit .env:\n# WORKER_API_URL=https://your-backend.example.com\n# WORKER_TOKEN=<long random string>",
  },
  {
    title: "4. Download a model (once)",
    body: "Models are lazy-loaded and never auto-downloaded. Pick one that fits your RAM.",
    code: "python -m ai_engine.cli models\npython -m ai_engine.cli doctor\npython -m ai_engine.cli download speech-speechbrain-zh\n# weights land in ai-engine/models/ (gitignored)",
  },
  {
    title: "5. Run",
    body: "The worker polls for jobs, separates audio, and uploads tracks back.",
    code: "python -m worker.main\n# logs show claims, progress %, and heartbeats",
  },
  {
    title: "Hardware notes",
    body: "SepFormer-Libri2Mix needs ~2 GB RAM and does ~real-time-ish on modern CPUs. Demucs needs ~6 GB — close to your limit; prefer speech mode. Process in short sessions and close other apps.",
  },
];

export default function WorkerGuidePage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Local worker guide"
        subtitle="Separation runs on your PC, not our servers. Here's how to connect a worker."
      />
      <div className="space-y-6">
        {STEPS.map((s) => (
          <section key={s.title} className="card p-5">
            <h2 className="font-semibold">{s.title}</h2>
            <p className="mt-2 text-sm text-mist-400">{s.body}</p>
            {s.code && (
              <pre className="mt-3 overflow-x-auto rounded-lg bg-ink-950 p-4 font-mono text-xs leading-relaxed text-mist-200">
                {s.code}
              </pre>
            )}
          </section>
        ))}
        <section className="card border-accent-600/30 p-5">
          <h2 className="font-semibold text-accent-300">Why a local worker?</h2>
          <p className="mt-2 text-sm text-mist-400">
            Source separation is GPU-hungry. Running inference on your own machine
            keeps costs at ₹0 and your audio private — files go straight from
            private storage to your worker and back, never through our servers.
            See{" "}
            <Link to="/privacy" className="text-accent-400 hover:underline">Privacy</Link>{" "}
            for the data flow.
          </p>
        </section>
      </div>
    </div>
  );
}
