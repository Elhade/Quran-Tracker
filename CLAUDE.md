# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev        # Start dev server (Next.js 13)
npm run build      # Production build (static export → out/)
npm run lint       # ESLint
npm run typecheck  # tsc --noEmit (type-check only)
npm test           # Vitest (src/data/quran/__tests__)
node scripts/gen-quran-structure.mjs   # Regenerate src/data/quran/rub-starts.ts (needs network)
```

## Architecture

Next.js 13 App Router PWA (French UI) for planning the **revision of memorized surahs**. Static export (`output: 'export'`), no backend, no auth. All user data lives in `localStorage`. (`supabase/` and `@supabase/supabase-js` are leftovers and unused.)

**Core model** (`src/lib/revision/schedule.ts`): a `RevisionItem` is a block of one surah (`surahNumber`) with a `level` (`nouveau` / `intermediaire` / `ancien`), a `split` (whole `sourate`, or a range of `juz`/`hizb`/`rub`/`page`/`verset`, or `moitie`/`tiers`/`quart` parts), a `due` date and a `history` of ISO dates. Each level has a cycle length in days (`LevelDays`); validating an item pushes `due` forward by its level's cycle. Block boundaries are verses, never estimated pages: `cutByHizb` cuts big blocks at hizb starts (a leftover of one rub' or less joins its neighbour), `cutVerses` places moitié/tiers/quart at the nearest rub'/hizb/juz start (user-adjustable through `from`/`to`). `revise` (set in the edit sheet's « Révision » tab, long blocks only) is how a block is *revised* — `tout`, by hizb (default, absent), halves/thirds/quarters, with optional hand-tuned `spans` — as opposed to `split`, how it was memorised. Big blocks can be cut into parts (`groupId`, `partIndex`, `partCount`) planned separately; `pageRange()` converts any scope to mushaf pages and `itemPages()`/`toHizb()` measure workload (604 pages = 60 hizb = 30 juz).

**Planning**: manual mode (user picks cycles, bounded by `MAX_CYCLE`) or semi-auto (`autoCycles` picks cycles to stay under `maxHizbPerDay`, bounded by `AUTO_MAX_CYCLE`). `pickSlot`, `placeGroup`, `rebalanceAll`, `normalizeSplits` spread items over days to even out the daily load. `simulate` is the real day-by-day programme (home, `/programme`, load chart): on light days it advances « intermédiaire » blocks; `overload` tolerates up to 25 % over the daily maximum, twice a week. All date helpers use ISO `YYYY-MM-DD` strings (`todayISO`, `addDays`, `diffDays`).

**State** (`src/store/useRevisionStore.ts`): single Zustand store with `persist`, key `qt:revision-store` (items, levelDays, plan). `applyPlan()` re-plans after each mutation. Always mutate through the store. Other localStorage keys used by `/coran`: `qt:read-session` (per-item page ratings of the day), `qt:coran-zoom`, `qt:coran-last-page`, `qt:coran-hide` (hide verses while validating), and `qt:read-log` (`useReadLogStore`: every page rating given in the reader, by day — the only history of Difficile/OK/Facile, used by `/progression`).

**Error marks**: in `/coran`, `InkLayer` lets the user draw on a page (stylet or finger); strokes are stored per page in `useMarksStore` (`qt:marks`, synced to the cloud) in thousandths of the page width (six colours, no imposed meaning). `MarkedPages` lists them in `/progression`; `MarksCard` (`/parametres`) erases them by page, surah or all. Deletions are confirmed with `ConfirmModal`, never `window.confirm`.

**Stats** (`src/lib/revision/stats.ts`, tested): pages revised per day (derived from items' `history` + `pageRange`), coverage (surahs/hizb/juz), and per-surah stats (difficult pages from the read log, lateness, priority score).

**Accounts / cloud save** (`src/lib/supabase.ts`, `src/lib/cloud/sync.ts`, `AuthProvider`, `AuthModal`): optional Supabase email auth in a modal (`useAuthStore().openAuth()`); a JSON snapshot (items, levelDays, plan, read log, `qt:*` extras) is upserted in `user_state` and restored when localStorage is empty. Schema in `supabase/migrations/`.

**Quran text** (`src/lib/quran/qpc.ts`): QPC v4 colour-tajweed glyph fonts loaded per page from `verses.quran.foundation`, with verses fetched from the quran.com API (`verses/by_page`). Text needs network; it is the only online dependency. `src/components/QuranPage.tsx` renders a page; `app/coran/page.tsx` is the reader (opened from the daily programme with `?item=<id>`, validates page by page with a Difficile/OK/Facile rating, then calls `markRevised`).

**Static Quran structure** (`src/data/quran/`):
- `surahs.ts` — the 114 surahs (names, Arabic name, verse count, `pageStart`/`pageEnd`).
- `rub-starts.ts` — **generated** by `scripts/gen-quran-structure.mjs` from the quran.com API: `[page, surah, ayah, top]` for each of the 240 rubs (`top` = starts at the top of its page) (no override: rub 106 starts at 15:49, as in quran.com and the in-app reader). Never edit by hand.
- `page-starts.ts` — **generated** by the same script: first `[surah, ayah]` of each of the 604 pages (exact verse ↔ page conversion).
- `quran-structure.ts` — the public entry point: exports `SURAHS`, `RUBS`, `hizbOfRub`, `juzOfRub`, and `unitPageRange(unit, from, to)`, the real pages to read for juz/hizb/rub ranges (used by `pageRange` in `schedule.ts`). Workload (`itemPages`, `PAGES_PER_HIZB`) is deliberately *not* based on real pages: 1 hizb = 1/60 of the Quran by definition, so a hizb item weighs exactly 1 hizb (real hizb sizes vary from 9 to 14 pages). Juz and hizb have no data of their own: hizb = ceil(rub/4), juz = ceil(rub/8). Import from here, not from the individual files.
- `src/types/quran.ts` only holds the `Surah` type.

**Pages** (`app/`, all `'use client'`): `/` today's items + levels board, `/sourates` manage items per level, `/coran` reader, `/programme` upcoming days, `/progression` streak/regularity stats, `/parametres` cycles, plan mode and load chart. `src/components/AppShell.tsx` is the layout (sidebar on desktop, bottom nav on mobile) and exports `PageTitle` and the `GREEN`/`GOLD` palette; `ItemSheet`, `LevelsBoard` and `LevelBadge` are the domain components.

**Conventions**: `@/` alias resolves to `src/`. Icons come from `lucide-react` only. Styling is Tailwind plus inline styles using the palette constants from `AppShell`.

## Project structure

```
app/            ← Next.js pages (routing only)
src/
  components/   ← AppShell, ItemSheet, LevelsBoard, LevelBadge, QuranPage
  data/quran/   ← surahs.ts, rub-starts.ts (generated), quran-structure.ts, __tests__/
  lib/          ← revision/schedule.ts (business logic), quran/qpc.ts (fonts + API)
  store/        ← useRevisionStore.ts
  types/        ← quran.ts
scripts/        ← gen-quran-structure.mjs
public/         ← manifest.json, fonts
```
