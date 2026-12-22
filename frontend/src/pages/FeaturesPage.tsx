import { Badge } from "../components/ui/Feedback";

const FEATURES = [
  {
    title: "Source separation, not just diarization",
    body: "VoiceSplit produces actual isolated audio waveforms for each speaker — synchronized to the original timeline. Diarization only tells you who spoke when; we give you the audio itself.",
  },
  {
    title: "Speech separation",
    body: "Extract individual voices from overlapping speech — interviews, meetings, podcasts, voice memos. Up to the model's speaker limit, clearly shown before you run.",
  },
  {
    title: "Singer separation (experimental)",
    body: "Vocal stem separation is available today; true per-singer isolation depends on the selected model and is labeled honestly. We never show fake singer tracks.",
  },
  {
    title: "Track workspace",
    body: "Preview every separated track with waveforms, mute and solo channels, and rebuild the mix in your browser before exporting.",
  },
  {
    title: "Local-first processing",
    body: "Separation runs on a worker on your own machine. Audio goes to private storage with expiring links — built for creators who care about their masters.",
  },
  {
    title: "Honest capability reporting",
    body: "Every model declares what it can really do: speaker count, bandwidth, license, memory needs. If a model can't do it, the UI says so.",
  },
];

export default function FeaturesPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14">
      <h1 className="text-3xl font-bold">Features</h1>
      <p className="mt-3 text-mist-400">
        Built for creators who need stems, not sketches.
      </p>
      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {FEATURES.map((f) => (
          <div key={f.title} className="card p-5">
            <h2 className="font-semibold">{f.title}</h2>
            <p className="mt-2 text-sm text-mist-400">{f.body}</p>
          </div>
        ))}
      </div>
      <div className="card mt-8 flex flex-wrap items-center gap-3 p-5">
        <Badge tone="green">Core</Badge>
        <span className="text-sm text-mist-300">Speech separation — production path</span>
        <Badge tone="amber">Experimental</Badge>
        <span className="text-sm text-mist-300">Singer separation — capability varies by model</span>
      </div>
    </div>
  );
}
