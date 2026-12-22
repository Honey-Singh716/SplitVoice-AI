import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Mail, Lock } from "lucide-react";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { ErrorState } from "../components/ui/Feedback";
import { useAuthEmail } from "../components/auth/AuthLayout";

export default function RegisterPage() {
  const navigate = useNavigate();
  const { email, setEmail } = useAuthEmail();
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) {
      setError("Supabase is not configured — set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env.local.");
      return;
    }
    if (busy) return;
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    const { data, error } = await supabase.auth.signUp({ email, password });
    setBusy(false);
    if (error) {
      setError(error.message);
    } else if (data.session) {
      navigate("/dashboard");
    } else {
      setNotice("Check your email to confirm your account, then sign in.");
    }
  }

  return (
    <section aria-labelledby="register-heading">
      <h2 id="register-heading" ref={headingRef} tabIndex={-1} className="text-3xl font-extrabold tracking-tight outline-none">
        Create your account
      </h2>
      <p className="mt-2 text-mist-400">Separate voices and music in one workspace.</p>

      {!isSupabaseConfigured() && (
        <div className="mt-4"><ErrorState message="Supabase env vars missing (see frontend/.env.example)." /></div>
      )}

      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        <div>
          <label htmlFor="email" className="mb-2 block text-sm font-semibold">Email</label>
          <div className="flex h-[54px] items-center gap-3 rounded-[11px] border border-ink-700 bg-ink-900 px-4 transition focus-within:border-accent-400 focus-within:shadow-[0_0_0_3px_rgba(87,255,192,0.1)]">
            <Mail className="h-4 w-4 shrink-0 text-mist-500" aria-hidden />
            <input
              id="email" name="email" type="email" required
              autoComplete="email" placeholder="you@example.com"
              className="min-w-0 flex-1 border-0 bg-transparent text-base text-mist-100 outline-none placeholder:text-mist-500"
              value={email} onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>
        <div>
          <label htmlFor="password" className="mb-2 block text-sm font-semibold">Password</label>
          <div className="flex h-[54px] items-center gap-3 rounded-[11px] border border-ink-700 bg-ink-900 px-4 transition focus-within:border-accent-400 focus-within:shadow-[0_0_0_3px_rgba(87,255,192,0.1)]">
            <Lock className="h-4 w-4 shrink-0 text-mist-500" aria-hidden />
            <input
              id="password" name="password" type={showPass ? "text" : "password"} required
              minLength={8} autoComplete="new-password" placeholder="Create a password"
              className="min-w-0 flex-1 border-0 bg-transparent text-base text-mist-100 outline-none placeholder:text-mist-500"
              value={password} onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button" onClick={() => setShowPass((v) => !v)}
              aria-label={showPass ? "Hide password" : "Show password"}
              className="grid shrink-0 place-items-center p-1.5 text-mist-400 hover:text-mist-200"
            >
              {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <p className="mt-2 text-[13px] text-mist-400">At least 8 characters</p>
        </div>

        {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
        {notice && <p className="text-sm text-accent-300" role="status">{notice}</p>}
        <button type="submit" disabled={busy} className="btn-primary h-[54px] w-full text-base">
          {busy ? "Creating…" : "Create account →"}
        </button>
      </form>

      <footer className="mt-6 text-center text-[15px] text-mist-400">
        <span className="font-normal">Already have an account?</span>{" "}
        <Link to="/login" className="font-semibold text-accent-300 hover:underline">Sign in</Link>
        <span className="mx-3 text-ink-600">·</span>
        <Link to="/privacy" className="hover:text-mist-200">Privacy</Link>
        <span className="mx-2 text-ink-600">·</span>
        <Link to="/terms" className="hover:text-mist-200">Terms</Link>
      </footer>
    </section>
  );
}
