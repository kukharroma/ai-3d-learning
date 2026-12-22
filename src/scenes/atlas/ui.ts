import { create } from 'zustand';
import type { EdgeKind } from './levels';

export const useAtlasUi = create<{ hidden: EdgeKind[]; focus: string | null; toggle: (k: EdgeKind) => void; setFocus: (id: string | null) => void }>((set) => ({
  hidden: [],
  focus: null,
  toggle: (k) => set((s) => ({ hidden: s.hidden.includes(k) ? s.hidden.filter((x) => x !== k) : [...s.hidden, k] })),
  setFocus: (focus) => set({ focus }),
}));
