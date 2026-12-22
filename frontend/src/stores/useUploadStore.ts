import { create } from "zustand";
import type { SeparationMode } from "../lib/types";

interface UploadDraft {
  file: File | null;
  mode: SeparationMode;
  maxSpeakers: number;
  setFile: (f: File | null) => void;
  setMode: (m: SeparationMode) => void;
  setMaxSpeakers: (n: number) => void;
  reset: () => void;
}

/** Local UI state only — server state lives in TanStack Query. */
export const useUploadStore = create<UploadDraft>((set) => ({
  file: null,
  mode: "speech",
  maxSpeakers: 2,
  setFile: (file) => set({ file }),
  setMode: (mode) => set({ mode }),
  setMaxSpeakers: (maxSpeakers) => set({ maxSpeakers }),
  reset: () => set({ file: null, mode: "speech", maxSpeakers: 2 }),
}));
