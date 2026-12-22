import { create } from 'zustand';
import { useApp } from '../../store/app';
import { beatsFor, GATE, type Beat, type Decision } from './scenario';

interface S { decision: Decision; decide: (d: Decision) => void }
export const useAgent = create<S>((set) => ({ decision: null, decide: (decision) => set({ decision }) }));

/** Поточний крок сценарію. Без рішення людини далі за GATE пройти не можна. */
export function useBeat(): { beats: Beat[]; i: number; beat: Beat; blocked: boolean } {
  const decision = useAgent((s) => s.decision), step = useApp((s) => s.explore.steps.agents ?? 0), beats = beatsFor(decision);
  const i = Math.min(step, decision ? beats.length - 1 : GATE);
  return { beats, i, beat: beats[i], blocked: i === GATE && !decision };
}
