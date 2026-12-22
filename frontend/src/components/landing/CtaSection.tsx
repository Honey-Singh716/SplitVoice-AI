import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useAuth } from "../../lib/auth";
import Waveform from "./Waveform";
import Reveal from "./Reveal";

export default function CtaSection() {
  const { session } = useAuth();
  return (
    <section className="relative overflow-hidden border-t border-ink-800">
      {/* animated waveform backdrop */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 opacity-[0.12]" aria-hidden>
        <Waveform seed={42} bars={160} color="#4ecb8a" height={180} playing />
      </div>
      <div className="relative mx-auto max-w-4xl px-4 py-24 text-center sm:px-6 lg:py-32">
        <Reveal>
          <h2 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Make Every Voice <span className="text-accent-400">Clearer.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-mist-300">
            Bring clarity to recordings where voices overlap. Upload a file,
            run the pipeline, and hear each speaker on its own track.
          </p>
          <Link
            to={session ? "/dashboard" : "/register"}
            className="btn-primary mt-9 inline-flex px-8 py-3.5 text-base"
          >
            Start Separating Audio <ArrowRight className="h-4 w-4" />
          </Link>
          <p className="mt-4 text-2xs text-mist-500">
            Free to start · processing runs on your own machine · no card required
          </p>
        </Reveal>
      </div>
    </section>
  );
}
