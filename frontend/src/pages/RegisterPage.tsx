import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AudioLines } from "lucide-react";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { ErrorState } from "../components/ui/Feedback";

export default function RegisterPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) {
      setError("Supabase is not configured — set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env.local.");
      return;
    }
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
      setNotice("Account created — check your email to confirm, then sign in.");
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-ink-950 px-4">
      <div className="card w-full max-w-sm p-8">
        <Link to="/" className="mb-6 flex items-center justify-center gap-2 font-semibold">
          <AudioLines className="h-5 w-5 text-accent-400" aria-hidden />
          VoiceSplit AI
        </Link>
        <h1 className="text-center text-xl font-bold">Create your account</h1>
        <p className="mt-1 text-center text-sm text-mist-400">Free — processing runs on your machine</p>

        {!isSupabaseConfigured() && (
          <div className="mt-4"><ErrorState message="Supabase env vars missing (see frontend/.env.example)." /></div>
        )}

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="email" className="label">Email</label>
            <input id="email" type="email" required autoComplete="email"
              className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label htmlFor="password" className="label">Password</label>
            <input id="password" type="password" required minLength={8}
              autoComplete="new-password" className="input"
              value={password} onChange={(e) => setPassword(e.target.value)} />
            <p className="mt-1 text-2xs text-mist-500">Minimum 8 characters</p>
          </div>
          {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
          {notice && <p className="text-sm text-accent-300" role="status">{notice}</p>}
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? "Creating…" : "Create account"}
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-mist-400">
          Have an account?{" "}
          <Link to="/login" className="text-accent-400 hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
