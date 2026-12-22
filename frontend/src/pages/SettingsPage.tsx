import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { useAuth } from "../lib/auth";
import { getMe, getUsage } from "../lib/endpoints";
import { PageHeader } from "../components/AppLayout";
import { ErrorState, Spinner } from "../components/ui/Feedback";

function fmtBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

export default function SettingsPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const me = useQuery({ queryKey: ["me"], queryFn: getMe });
  const usage = useQuery({ queryKey: ["usage"], queryFn: getUsage });

  async function handleSignOut() {
    await signOut();
    navigate("/login");
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Account settings" subtitle="Profile, usage and session." />

      <div className="space-y-6">
        <section className="card p-5">
          <h2 className="mb-4 font-semibold">Profile</h2>
          {me.isLoading && <Spinner />}
          {me.error && <ErrorState message={(me.error as Error).message} />}
          {me.data && (
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-mist-400">Email</dt><dd>{me.data.email}</dd></div>
              <div className="flex justify-between"><dt className="text-mist-400">User ID</dt><dd className="font-mono text-xs">{me.data.id}</dd></div>
              <div className="flex justify-between"><dt className="text-mist-400">Member since</dt><dd>{new Date(me.data.created_at).toLocaleDateString()}</dd></div>
            </dl>
          )}
        </section>

        <section className="card p-5">
          <h2 className="mb-4 font-semibold">Usage</h2>
          {usage.isLoading && <Spinner />}
          {usage.error && <ErrorState message={(usage.error as Error).message} />}
          {usage.data && (
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-mist-400">Jobs run</dt><dd>{usage.data.total_jobs}</dd></div>
              <div className="flex justify-between"><dt className="text-mist-400">Audio processed</dt><dd>{usage.data.processed_seconds.toFixed(0)}s</dd></div>
              <div className="flex justify-between">
                <dt className="text-mist-400">Storage</dt>
                <dd>{fmtBytes(usage.data.current_storage_bytes)} / {fmtBytes(usage.data.storage_quota_bytes)}</dd>
              </div>
            </dl>
          )}
          <p className="mt-3 text-2xs text-mist-500">
            Processing compute runs on your own machine via the local worker —
            there is no per-job cloud charge.
          </p>
        </section>

        <section className="card p-5">
          <h2 className="mb-2 font-semibold">Session</h2>
          <p className="mb-4 text-sm text-mist-400">
            Signed in as {user?.email ?? "…"}. Signing out ends this browser session.
          </p>
          <button className="btn-secondary" onClick={handleSignOut}>
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </section>
      </div>
    </div>
  );
}
