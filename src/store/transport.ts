/** Сцена може перебрати керування програвачем (наприклад, навчання мережі замість кроків). */
import { create } from 'zustand';

export interface Transport {
  title: string; text: string; playing: boolean;
  toggle: () => void; next: () => void; prev?: () => void; nextLabel: string;
}
export const useTransport = create<{ custom: Transport | null; set: (t: Transport | null) => void }>((set) => ({ custom: null, set: (custom) => set({ custom }) }));
