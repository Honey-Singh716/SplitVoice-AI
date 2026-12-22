import { Link } from "react-router-dom";
import { ShieldCheck, HardDrive, UserX, KeyRound, Trash2, Server } from "lucide-react";
import Reveal from "./Reveal";

const POINTS = [
  {
    icon: HardDrive,
    title: "Private storage, signed access",
    body: "Uploads and results live in private Supabase Storage buckets. Browsers and workers reach files only through short-lived signed URLs — there are no public object links.",
  },
  {
    icon: Server,
    title: "Processing is isolated and temporary",
    body: "Inference runs on dedicated backend workers, separate from the web request path. Audio is fetched via signed URL, processed in memory, and only separated tracks are persisted — raw uploads aren't retained for processing.",
  },
  {
    icon: UserX,
    title: "We don't train on your audio",
    body: "Your recordings are inputs to separation jobs, nothing else. There is no analytics pipeline ingesting audio content and no ad tracking.",
  },
  {
    icon: Trash2,
    title: "Delete anytime",
    body: "Deleting an asset, job or project removes the database record and best-effort deletes the storage objects. Source uploads carry a configurable expiry.",
  },
  {
    icon: KeyRound,
    title: "Real authentication",
    body: "Accounts use Supabase Auth (email/password). The API validates JWTs on every request and enforces ownership — one user can never read another's projects, jobs or tracks.",
  },
  {
    icon: ShieldCheck,
    title: "Honest about limits",
    body: "Separation is probabilistic — tracks can contain artifacts or leakage. We label experimental capabilities and publish real model limitations instead of accuracy theater.",
  },
];

export default function TrustSection() {
  return (
    <section id="privacy" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-20 sm:px-6 lg:py-28">
      <Reveal>
        <div className="max-w-2xl">
          <p className="text-2xs font-semibold uppercase tracking-widest text-accent-400">
            Privacy &amp; security
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            Your recordings stay yours.
          </h2>
          <p className="mt-4 text-mist-400">
            The backend is a control plane; inference runs on dedicated
            workers that only see the audio for the duration of a job. Here's
            exactly how your files are handled — no vague promises.
          </p>
        </div>
      </Reveal>

      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {POINTS.map((p, i) => (
          <Reveal key={p.title} delay={(i % 3) * 80}>
            <div className="card h-full p-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-500/10">
                <p.icon className="h-5 w-5 text-accent-400" aria-hidden />
              </span>
              <h3 className="mt-4 font-semibold">{p.title}</h3>
              <p className="mt-2 text-sm leading-6 text-mist-400">{p.body}</p>
            </div>
          </Reveal>
        ))}
      </div>

      <Reveal delay={120}>
        <p className="mt-8 text-sm text-mist-400">
          Read the full{" "}
          <Link to="/privacy" className="text-accent-400 underline-offset-2 hover:underline">privacy policy</Link>{" "}
          and{" "}
          <Link to="/terms" className="text-accent-400 underline-offset-2 hover:underline">terms of service</Link>.
          Both are drafts pending launch review — what you see here matches the
          current implementation.
        </p>
      </Reveal>
    </section>
  );
}
