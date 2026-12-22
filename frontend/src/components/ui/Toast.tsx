import {
  createContext, useCallback, useContext, useState, type ReactNode,
} from "react";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";

interface Toast { id: number; kind: "success" | "error" | "info"; msg: string }

const ToastCtx = createContext<(kind: Toast["kind"], msg: string) => void>(() => {});

export function useToast() {
  return useContext(ToastCtx);
}

const ICONS = {
  success: <CheckCircle2 className="h-4 w-4 text-accent-400" />,
  error: <AlertTriangle className="h-4 w-4 text-red-400" />,
  info: <Info className="h-4 w-4 text-sky-400" />,
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const push = useCallback((kind: Toast["kind"], msg: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, msg }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  }, []);

  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-80 flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto card flex items-start gap-3 border-ink-600 bg-ink-850 px-4 py-3 shadow-lg animate-slide-up"
          >
            {ICONS[t.kind]}
            <p className="flex-1 text-sm text-mist-100">{t.msg}</p>
            <button
              className="text-mist-500 hover:text-mist-300"
              onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}
              aria-label="Dismiss"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
