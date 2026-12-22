/** Authenticated fetch wrapper for the VoiceSplit backend.
 *  Attaches the current Supabase access token as a Bearer header. */
import { supabase } from "./supabase";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string) ?? "/api/v1";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

async function authHeaders(): Promise<Record<string, string>> {
  if (!supabase) return {};
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(await authHeaders()),
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) {
    let code = "HTTP_ERROR";
    let message = res.statusText;
    try {
      const body = await res.json();
      code = body?.error?.code ?? body?.detail ?? code;
      message = body?.error?.message ?? (typeof body?.detail === "string" ? body.detail : message);
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(res.status, String(code), String(message));
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}
