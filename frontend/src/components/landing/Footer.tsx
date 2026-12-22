import { Link, useLocation } from "react-router-dom";
import { AudioLines } from "lucide-react";

export default function Footer() {
  const { pathname } = useLocation();
  const home = pathname === "/";
  const a = (h: string) => (home ? h : `/${h}`);

  return (
    <footer className="border-t border-ink-800 bg-ink-900/40">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link to="/" className="flex items-center gap-2 font-semibold">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-500/15">
                <AudioLines className="h-4.5 w-4.5 text-accent-400" aria-hidden />
              </span>
              VoiceSplit<span className="text-accent-400">AI</span>
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-6 text-mist-400">
              Every Sound. Its Own Space. AI-powered audio source separation —
              voices, vocals and musical stems, processed on hosted
              infrastructure.
            </p>
          </div>
          <nav aria-label="Product">
            <h3 className="text-sm font-semibold text-mist-100">Product</h3>
            <ul className="mt-3 space-y-2 text-sm text-mist-400">
              <li><a href={a("#speech")} className="hover:text-mist-100">Speech separation</a></li>
              <li><a href={a("#music")} className="hover:text-mist-100">Music separation</a></li>
              <li><a href={a("#features")} className="hover:text-mist-100">Features</a></li>
              <li><a href={a("#how-it-works")} className="hover:text-mist-100">How it works</a></li>
              <li><a href={a("#use-cases")} className="hover:text-mist-100">Use cases</a></li>
            </ul>
          </nav>
          <nav aria-label="Company">
            <h3 className="text-sm font-semibold text-mist-100">Company</h3>
            <ul className="mt-3 space-y-2 text-sm text-mist-400">
              <li><a href={a("#technology")} className="hover:text-mist-100">Technology</a></li>
              <li><a href={a("#pricing")} className="hover:text-mist-100">Pricing</a></li>
              <li><Link to="/login" className="hover:text-mist-100">Sign in</Link></li>
              <li><Link to="/register" className="hover:text-mist-100">Create account</Link></li>
              <li><Link to="/privacy" className="hover:text-mist-100">Privacy policy</Link></li>
              <li><Link to="/terms" className="hover:text-mist-100">Terms of service</Link></li>
            </ul>
          </nav>
        </div>
        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-ink-800 pt-6 text-2xs text-mist-500">
          <span>© {new Date().getFullYear()} VoiceSplit AI. All rights reserved.</span>
          <span>Audio separation is probabilistic — review outputs before use.</span>
        </div>
      </div>
    </footer>
  );
}
