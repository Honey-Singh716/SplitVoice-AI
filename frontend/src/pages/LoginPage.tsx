import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) {
      setMessage("Supabase is not configured — set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
      return;
    }
    setBusy(true);
    setMessage(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setMessage(error.message);
    else navigate("/");
  }

  async function signUp(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) {
      setMessage("Supabase is not configured.");
      return;
    }
    setBusy(true);
    setMessage(null);
    const { error } = await supabase.auth.signUp({ email, password });
    setBusy(false);
    setMessage(error ? error.message : "Check your email to confirm your account.");
  }

  return (
    <div className="mx-auto mt-20 max-w-sm space-y-4 rounded-xl border border-zinc-800 p-6">
      <h1 className="text-xl font-bold">Sign in to VoiceSplit AI</h1>
      <form onSubmit={signIn} className="space-y-3">
        <input
          type="email" required placeholder="Email" value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded border border-zinc-700 bg-zinc-900 px-3 py-2"
        />
        <input
          type="password" required placeholder="Password" value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded border border-zinc-700 bg-zinc-900 px-3 py-2"
        />
        <button disabled={busy} className="w-full rounded bg-brand-600 py-2 font-medium hover:bg-brand-700 disabled:opacity-50">
          Sign in
        </button>
      </form>
      <button onClick={signUp} className="w-full text-sm text-brand-500 hover:underline">
        Create account
      </button>
      {message && <p className="text-sm text-zinc-400">{message}</p>}
    </div>
  );
}
