/** Authenticated fetch wrapper for the VoiceSplit backend.
 *  Attaches the current Supabase access token as a Bearer header. */
import { supabase } from "./supabase";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string) ?? "/api/v1";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

interface ApiInit extends Omit<RequestInit, "body"> {
  json?: unknown;
  body?: BodyInit | null;
}

async function authHeaders(): Promise<Record<string, string>> {
  if (!supabase) return {};
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const MAX_RETRIES = 2;

async function fetchOnce(path: string, init: RequestInit): Promise<Response> {
  return fetch(`${API_BASE}${path}`, init);
}

export async function apiFetch<T>(path: string, init: ApiInit = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  const method = (rest.method ?? "GET").toUpperCase();
  const idempotent = method === "GET" || method === "HEAD";
  const requestInit: RequestInit = {
    ...rest,
    headers: {
      ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(await authHeaders()),
      ...(headers ?? {}),
    },
    body: json !== undefined ? JSON.stringify(json) : init.body,
  };

  let res: Response | null = null;
  let lastErr: unknown = null;
  for (let attempt = 0; attempt <= (idempotent ? MAX_RETRIES : 0); attempt++) {
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, 400 * attempt));
    }
    try {
      res = await fetchOnce(path, requestInit);
      // retry transient server errors on idempotent requests only
      if (idempotent && res.status >= 500 && attempt < MAX_RETRIES) continue;
      break;
    } catch (e) {
      lastErr = e;
      if (!idempotent || attempt >= MAX_RETRIES) throw e;
    }
  }
  if (!res) throw lastErr ?? new Error("Network request failed.");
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
