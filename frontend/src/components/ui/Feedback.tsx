import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-mist-400" role="status">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function EmptyState({
  icon, title, body, action,
}: { icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
      {icon && <div className="text-mist-500">{icon}</div>}
      <h3 className="text-base font-semibold text-mist-100">{title}</h3>
      {body && <p className="max-w-sm text-sm text-mist-400">{body}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card border-red-900/50 bg-red-950/20 px-5 py-4" role="alert">
      <p className="text-sm text-red-300">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="btn-ghost mt-2 px-3 py-1 text-xs">
          Try again
        </button>
      )}
    </div>
  );
}

const TONES: Record<string, string> = {
  neutral: "border-ink-600 bg-ink-800 text-mist-300",
  green: "border-accent-700/50 bg-accent-500/10 text-accent-300",
  red: "border-red-900/60 bg-red-950/40 text-red-300",
  amber: "border-amber-800/50 bg-amber-950/30 text-amber-300",
  blue: "border-sky-800/50 bg-sky-950/30 text-sky-300",
};

export function Badge({ tone = "neutral", children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-2xs font-medium ${TONES[tone]}`}>
      {children}
    </span>
  );
}
