'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { todayISO } from '@/lib/revision/schedule';
import {
  advanceIfDue, createReadingPlan, markPages, restartCycle, unmarkPages, updateReadingPlan, validateReadingInput,
  type ReadingInput, type ReadingPlan,
} from '@/lib/reading/plan';

export type CreateResult = { ok: true; id: string } | { ok: false; error: string };

interface ReadingState {
  /** Reading programmes, distinct from the revision programme. One is enough for now, the type holds a list. */
  plans: ReadingPlan[];
  /** Create a plan; on invalid input nothing is saved and `error` holds a message ready to display. */
  createPlan: (input: ReadingInput) => CreateResult;
  /** Change the scope or length of a plan, keeping the pages already read that are still in it. */
  updatePlan: (id: string, input: ReadingInput) => CreateResult;
  deletePlan: (id: string) => void;
  /** Validate pages read today (pages outside the plan or already read are ignored). */
  markPagesRead: (planId: string, pages: number[]) => void;
  /** Take validated pages back. */
  unmarkPagesRead: (planId: string, pages: number[]) => void;
  /** Start the plan's cycle again from today. */
  resetCycle: (planId: string) => void;
  /** Move every finished cycle on to the next one; call when the programme screen opens. */
  advanceCycles: () => void;
}

const patch = (plans: ReadingPlan[], id: string, fn: (p: ReadingPlan) => ReadingPlan) => plans.map((p) => (p.id === id ? fn(p) : p));

export const useReadingStore = create<ReadingState>()(
  persist(
    (set) => ({
      plans: [],

      createPlan: (input) => {
        const error = validateReadingInput(input);
        if (error) return { ok: false, error };
        const id = `read-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const plan = createReadingPlan(input, todayISO(), id);
        set((s) => ({ plans: [...s.plans, plan] }));
        return { ok: true, id };
      },

      updatePlan: (id, input) => {
        const error = validateReadingInput(input);
        if (error) return { ok: false, error };
        set((s) => ({ plans: patch(s.plans, id, (p) => updateReadingPlan(p, input, todayISO())) }));
        return { ok: true, id };
      },

      deletePlan: (id) => set((s) => ({ plans: s.plans.filter((p) => p.id !== id) })),

      markPagesRead: (planId, pages) =>
        set((s) => {
          const today = todayISO();
          return { plans: patch(s.plans, planId, (p) => markPages(advanceIfDue(p, today), pages, today)) };
        }),

      unmarkPagesRead: (planId, pages) => set((s) => ({ plans: patch(s.plans, planId, (p) => unmarkPages(p, pages)) })),

      resetCycle: (planId) => set((s) => ({ plans: patch(s.plans, planId, (p) => restartCycle(p, todayISO())) })),

      advanceCycles: () =>
        set((s) => {
          const today = todayISO();
          const plans = s.plans.map((p) => advanceIfDue(p, today));
          return plans.some((p, k) => p !== s.plans[k]) ? { plans } : s;
        }),
    }),
    {
      name: 'qt:reading-store',
      version: 1,
      partialize: (s) => ({ plans: s.plans }),
    }
  )
);
