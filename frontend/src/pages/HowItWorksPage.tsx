const STEPS = [
  {
    n: "1", title: "Create a project & upload",
    body: "Drop in a WAV, MP3, FLAC or similar file. We validate type, size and duration, then store it in a private bucket — the file goes straight to storage, not through our API.",
  },
  {
    n: "2", title: "Choose separation mode",
    body: "Pick speech or singing separation and set the expected speaker count. The UI only offers options the selected model actually supports.",
  },
  {
    n: "3", title: "A local worker does the work",
    body: "Your VoiceSplit worker — running on your own PC — claims the job, runs the AI model on CPU, and uploads the resulting tracks. Progress is reported live; nothing is faked.",
  },
  {
    n: "4", title: "Preview, edit, export",
    body: "Listen to each track, rename speakers, mute or solo channels, rebuild the mix in the browser, then export individual WAVs or a mixdown.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="text-3xl font-bold">How it works</h1>
      <p className="mt-3 text-mist-400">
        Four steps from mixed audio to clean stems — with the AI running on
        hardware you control.
      </p>
      <ol className="mt-10 space-y-6">
        {STEPS.map((s) => (
          <li key={s.n} className="card flex gap-5 p-6">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-500/15 font-mono text-sm font-semibold text-accent-300" aria-hidden>
              {s.n}
            </div>
            <div>
              <h2 className="font-semibold">{s.title}</h2>
              <p className="mt-1.5 text-sm text-mist-400">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="card mt-8 border-ink-600 bg-ink-900 p-5 text-sm text-mist-400">
        <strong className="text-mist-200">Why a local worker?</strong> Separation
        models are compute-hungry. Running them on your machine keeps costs at
        zero, keeps latency honest, and means your audio isn't processed on
        someone else's GPU. See the{" "}
        <a href="/worker-guide" className="text-accent-400 hover:underline">worker setup guide</a>{" "}
        once you're signed in.
      </div>
    </div>
  );
}
