import { create } from "zustand";
import type { Decision } from "../../src/core/types";

interface Draft {
  user: string;
  message: string;
  service: string;
  approvedBy: string;
}

interface UiState {
  selectedId: string | null;
  filter: Decision | "all";
  draft: Draft;
  select: (id: string | null) => void;
  setFilter: (f: Decision | "all") => void;
  setDraft: (patch: Partial<Draft>) => void;
}

/** UI-only state. Server data lives in TanStack Query. */
export const useUi = create<UiState>((set) => ({
  selectedId: null,
  filter: "all",
  draft: { user: "maya", message: "", service: "", approvedBy: "" },
  select: (selectedId) => set({ selectedId }),
  setFilter: (filter) => set({ filter }),
  setDraft: (patch) => set((s) => ({ draft: { ...s.draft, ...patch } })),
}));
