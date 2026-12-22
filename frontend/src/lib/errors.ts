/** Customer-facing error messages. Technical detail stays in server logs —
 *  the UI shows plain language a non-technical user can act on. */

const FRIENDLY: Record<string, string> = {
  MODEL_NOT_AVAILABLE: "The separation model isn't available right now. Please try again later.",
  MODEL_LOAD_FAILED: "The AI model failed to load. Our team has been notified — please retry.",
  OUT_OF_MEMORY: "This recording was too large for the current processing capacity. Try a shorter or smaller file.",
  OOM: "This recording was too large for the current processing capacity. Try a shorter or smaller file.",
  TIMEOUT: "Processing took too long and was stopped. Try a shorter audio file.",
  DECODE_FAILED: "We couldn't read this audio file. Try a different format (WAV or MP3 work best).",
  INVALID_AUDIO: "This file doesn't look like valid audio. Please upload a different recording.",
  UPLOAD_MISSING: "The uploaded file is missing or expired. Please upload it again.",
  STORAGE_ERROR: "Temporary storage hiccup — please try again.",
  WORKER_UNAVAILABLE: "Processing is temporarily unavailable. Your job is queued and will run when capacity frees up.",
  CANCELLED: "This job was cancelled.",
};

export function friendlyError(code: string | null | undefined, fallback?: string | null): string {
  if (code && FRIENDLY[code]) return FRIENDLY[code];
  if (fallback && fallback.length < 120) return fallback;
  return "We couldn't complete this recording. Please try again later or use a shorter audio file.";
}
