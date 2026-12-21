'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  DEFAULT_LEVEL_DAYS, DEFAULT_SPLIT_HIZB, LEVELS, MAX_CYCLE, addDays, autoCycles, itemPages, loadProfile, overload, simulate, verseRange, unionScope, mergeGroup, normalizeSplits, bundleMembers, pickSlot, placeGroup, rebalanceAll, rescheduleLate, todayISO,
  type Level, type LevelDays, type Revise, type RevisionItem, type RescheduleResult,
} from '@/lib/revision/schedule';

export type PlanMode = 'manuel' | 'auto';
export interface Plan { mode: PlanMode; maxHizbPerDay: number }
const DEFAULT_PLAN: Plan = { mode: 'manuel', maxHizbPerDay: 5 };

interface RevisionState {
  items: RevisionItem[];
  levelDays: LevelDays;
  plan: Plan;
  addItem: (item: Omit<RevisionItem, 'id' | 'history' | 'createdAt' | 'due' | 'lastMark'>) => void;
  /** Add a juz/hizb as one item per surah it spans, all on the same day. */
  addBundle: (segments: Omit<RevisionItem, 'id' | 'history' | 'createdAt' | 'due' | 'lastMark' | 'bundleId'>[]) => void;
  updateItem: (id: string, patch: Partial<Omit<RevisionItem, 'id'>>) => void;
  removeItem: (id: string) => void;
  /** Change how a block is revised (all at once, by hizb, in halves…): its parts are cut again. */
  setRevision: (id: string, revise: Revise | undefined) => void;
  setLevel: (id: string, level: Level) => void;
  markRevised: (id: string) => void;
  undoToday: (id: string) => void;
  setLevelDays: (days: Partial<LevelDays>) => void;
  setPlan: (plan: Partial<Plan>) => void;
  /** Regroup a block with the block of the same surah already in `level` (one merged block, in that board). */
  mergeInto: (sourceId: string, targetId: string) => void;
  /** On the user's request: spread the late items over the coming days within the daily maximum. */
  rescheduleLate: () => RescheduleResult;
  /** Put back the due dates saved by `rescheduleLate` (`previous` of its result); items changed since are left alone. */
  restoreDues: (previous: Record<string, string>) => void;
}

type Slice = Pick<RevisionState, 'items' | 'levelDays' | 'plan'>;

/** Recompute auto cycles (semi-auto mode), then keep big blocks cut into parts where it applies. */
function applyPlan(state: Slice): Slice {
  let { items, levelDays } = state;
  const today = todayISO();
  if (state.plan.mode === 'auto') {
    const holds = (d: LevelDays) => {
      let it = normalizeSplits(items, d, today, true, DEFAULT_SPLIT_HIZB);
      it = rebalanceAll(it, d, today);
      return overload(loadProfile(it, d, today).perDay, state.plan.maxHizbPerDay).ok;
    };
    const { days } = autoCycles(items, state.plan.maxHizbPerDay, holds);
    if (LEVELS.some((l) => days[l] !== levelDays[l])) items = rebalanceAll(items, days, today);
    levelDays = days;
  }
  items = normalizeSplits(items, levelDays, today, true, DEFAULT_SPLIT_HIZB);
  if (state.plan.mode === 'auto' && !overload(loadProfile(items, levelDays, today).perDay, state.plan.maxHizbPerDay).ok) {
    items = rebalanceAll(items, levelDays, today);
  }
  return { ...state, items, levelDays };
}

const groupOf = (items: RevisionItem[], id: string) => {
  const it = items.find((i) => i.id === id);
  if (it?.bundleId) return bundleMembers(items, id);
  return it?.groupId ? items.filter((i) => i.groupId === it.groupId) : it ? [it] : [];
};

export const useRevisionStore = create<RevisionState>()(
  persist(
    (set, get) => ({
      items: [],
      levelDays: DEFAULT_LEVEL_DAYS,
      plan: DEFAULT_PLAN,

      addItem: (item) =>
        set((s) => {
          const today = todayISO();
          const due = pickSlot(s.items, item.level, s.levelDays, today, undefined, itemPages({ ...item, id: '', history: [], due: '', createdAt: '' }));
          const created: RevisionItem = {
            ...item, due, history: [], createdAt: today,
            id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          };
          return applyPlan({ ...s, items: [...s.items, created] });
        }),

      addBundle: (segments) =>
        set((s) => {
          if (segments.length === 0) return s;
          const today = todayISO();
          const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          const bundleId = segments.length > 1 ? `bun-${stamp}` : undefined;
          const drafts = segments.map((seg, k) => ({
            ...seg, bundleId, history: [] as string[], createdAt: today, due: '', id: `rev-${stamp}-${k}`,
          }));
          const pages = drafts.reduce((n, d) => n + itemPages(d), 0);
          const due = pickSlot(s.items, segments[0].level, s.levelDays, today, undefined, pages);
          return applyPlan({ ...s, items: [...s.items, ...drafts.map((d) => ({ ...d, due }))] });
        }),

      updateItem: (id, patch) =>
        set((s) => {
          const target = s.items.find((i) => i.id === id);
          const base = target?.groupId ? mergeGroup(s.items, target.groupId) : s.items;
          const mergedId = target?.groupId ? target.id.replace(/-p\d+$/, '') : id;
          s = { ...s, items: base };
          id = mergedId;
          const old = s.items.find((i) => i.id === id);
          let items = s.items.map((i) => (i.id === id ? { ...i, ...patch } : i));
          if (old && patch.level && patch.level !== old.level) {
            const due = pickSlot(s.items, patch.level, s.levelDays, todayISO(), id, old ? itemPages({ ...old, ...patch } as RevisionItem) : undefined);
            items = items.map((i) => (i.id === id ? { ...i, due, lastMark: undefined } : i));
          }
          return applyPlan({ ...s, items });
        }),

      setRevision: (id, revise) =>
        set((s) => {
          const target = s.items.find((i) => i.id === id);
          if (!target || target.bundleId) return s;
          const today = todayISO();
          const old = groupOf(s.items, id);
          const allDone = old.every((i) => i.history.includes(today));
          const mergedId = target.groupId ? target.id.replace(/-p\d+$/, '') : id;
          const base = target.groupId ? mergeGroup(s.items, target.groupId) : s.items;
          const items = base.map((i) => {
            if (i.id !== mergedId) return i;
            // only part of the block was revised today: the new parts are all still to do
            if (!allDone && old.some((o) => o.history.includes(today))) {
              return { ...i, revise, history: i.history.filter((d) => d !== today), due: today, lastMark: undefined };
            }
            return { ...i, revise, lastMark: allDone ? old[0].lastMark : undefined };
          });
          return applyPlan({ ...s, items });
        }),

      removeItem: (id) =>
        set((s) => {
          const ids = new Set(groupOf(s.items, id).map((i) => i.id));
          return applyPlan({ ...s, items: s.items.filter((i) => !ids.has(i.id)) });
        }),

      setLevel: (id, level) =>
        set((s) => {
          const ids = new Set(groupOf(s.items, id).map((i) => i.id));
          let items = s.items;
          const moved = items.find((i) => i.id === id);
          if (moved?.bundleId) {
            const members = items.filter((i) => ids.has(i.id));
            const due = pickSlot(items.filter((i) => !ids.has(i.id)), level, s.levelDays, todayISO(), undefined, members.reduce((n, m) => n + itemPages(m), 0));
            items = items.map((i) => (ids.has(i.id) ? { ...i, level, due, lastMark: undefined } : i));
            return applyPlan({ ...s, items });
          }
          items.filter((i) => ids.has(i.id)).forEach((part) => {
            const due = pickSlot(items, level, s.levelDays, todayISO(), part.id, itemPages(part));
            items = items.map((i) => (i.id === part.id ? { ...i, level, due, lastMark: undefined } : i));
          });
          return applyPlan({ ...s, items });
        }),

      markRevised: (id) =>
        set((s) => {
          const today = todayISO();
          // read early to fill a light day: the cycle restarts today (other early validations keep the planned rhythm)
          const cap = s.plan.mode === 'auto' ? s.plan.maxHizbPerDay : undefined;
          const advanced = simulate(s.items, s.levelDays, today, cap, 1)[0].advanced;
          return {
            items: s.items.map((i) => {
              if (i.id !== id || i.history.includes(today)) return i;
              const cycle = Math.max(1, s.levelDays[i.level]);
              // done ahead of time: keep the planned rhythm; otherwise restart the cycle from today
              const due = i.due > today && !advanced.has(id) ? addDays(i.due, cycle) : addDays(today, cycle);
              return { ...i, history: [...i.history, today], due, lastMark: { date: today, prevDue: i.due } };
            }),
          };
        }),

      undoToday: (id) =>
        set((s) => {
          const today = todayISO();
          return {
            items: s.items.map((i) =>
              i.id === id && i.lastMark?.date === today
                ? { ...i, history: i.history.filter((d) => d !== today), due: i.lastMark.prevDue, lastMark: undefined }
                : i
            ),
          };
        }),

      setLevelDays: (days) =>
        set((s) => {
          const levelDays = { ...s.levelDays, ...days };
          LEVELS.forEach((l) => { levelDays[l] = Math.min(MAX_CYCLE[l], Math.max(1, levelDays[l])); });
          const changed = LEVELS.some((l) => levelDays[l] !== s.levelDays[l]);
          const items = changed ? rebalanceAll(s.items, levelDays, todayISO()) : s.items;
          return applyPlan({ ...s, levelDays, items, plan: { ...s.plan, mode: 'manuel' } });
        }),

      mergeInto: (sourceId, targetId) =>
        set((s) => {
          const flatten = (items: RevisionItem[], id: string) => {
            const it = items.find((i) => i.id === id) ?? items.find((i) => i.id === `${id}-p1`);
            if (!it?.groupId) return { items, id };
            return { items: mergeGroup(items, it.groupId), id: it.id.replace(/-p\d+$/, '') };
          };
          const f1 = flatten(s.items, sourceId);
          const f2 = flatten(f1.items, targetId);
          const items = f2.items;
          const src = items.find((i) => i.id === f1.id);
          const tgt = items.find((i) => i.id === f2.id);
          if (!src || !tgt || src.id === tgt.id) return s;
          const scope = unionScope(tgt.surahNumber, verseRange(src), verseRange(tgt));
          const merged: RevisionItem = {
            ...tgt, ...scope, part: undefined,
            from: scope.from, to: scope.to,
            history: Array.from(new Set([...tgt.history, ...src.history])).sort(),
            due: src.due < tgt.due ? src.due : tgt.due,
            lastMark: undefined,
          };
          return applyPlan({ ...s, items: items.filter((i) => i.id !== src.id).map((i) => (i.id === tgt.id ? merged : i)) });
        }),

      setPlan: (plan) =>
        set((s) => applyPlan({ ...s, plan: { ...s.plan, ...plan } })),

      rescheduleLate: () => {
        const { items, levelDays, plan } = get();
        const result = rescheduleLate(items, { levelDays, maxHizbPerDay: plan.mode === 'auto' ? plan.maxHizbPerDay : undefined }, todayISO());
        if (result.moved > 0) set({ items: result.items });
        return result;
      },

      restoreDues: (previous) =>
        set((s) => ({ items: s.items.map((i) => (previous[i.id] !== undefined && !i.history.includes(todayISO()) ? { ...i, due: previous[i.id] } : i)) })),

    }),
    {
      name: 'qt:revision-store',
      version: 6,
      migrate: (persisted: unknown) => {
        const st = persisted as Partial<RevisionState> | undefined;
        const today = todayISO();
        const stored = st?.levelDays ?? DEFAULT_LEVEL_DAYS;
        const levelDays = { ...stored };
        LEVELS.forEach((l) => { levelDays[l] = Math.min(MAX_CYCLE[l], Math.max(1, levelDays[l])); });
        let saved = st?.items ?? [];
        // v6: parts used to be page ranges; put them back together so they are cut again on hizb boundaries
        Array.from(new Set(saved.filter((i) => i.groupId && i.split === 'page' && i.lastMark?.date !== today).map((i) => i.groupId!)))
          .forEach((g) => { saved = mergeGroup(saved, g); });
        const items = saved.map((i) => {
          if (i.due) return i;
          const last = [...(i.history ?? [])].sort().slice(-1)[0];
          return { ...i, due: last ? addDays(last, levelDays[i.level] ?? 1) : today };
        });
        // repair cut-up blocks whose parts were scheduled out of order (part 3 before part 1...)
        let fixed = items;
        Array.from(new Set(items.filter((i) => i.groupId).map((i) => i.groupId!))).forEach((g) => {
          const parts = fixed.filter((i) => i.groupId === g).sort((a, b) => (a.partIndex ?? 0) - (b.partIndex ?? 0));
          if (parts.every((p, k) => k === 0 || parts[k - 1].due <= p.due)) return;
          const placed = placeGroup(fixed.filter((i) => i.groupId !== g), parts, levelDays, today);
          fixed = fixed.map((i) => placed.find((p) => p.id === i.id) ?? i);
        });
        items.splice(0, items.length, ...fixed);
        const plan: Plan = { ...DEFAULT_PLAN, ...(st?.plan ?? {}) };
        const state = applyPlan({ items, levelDays, plan });
        return { ...state } as RevisionState;
      },
    }
  )
);
