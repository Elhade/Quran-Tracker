# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev        # Start dev server (Next.js 13)
npm run build      # Production build (static export → out/)
npm run lint       # ESLint
npm run typecheck  # tsc --noEmit (type-check only)
npm test           # Vitest (all __tests__ under src/, .claude/ excluded)
node scripts/gen-quran-structure.mjs   # Regenerate src/data/quran/rub-starts.ts (needs network)
```

## Architecture

Next.js 13 App Router PWA (French UI, name shown: **Quran Tracker**) for planning the **revision of memorized surahs** and, separately, a **reading programme**. Meant to be a static export (`output: 'export'`, `trailingSlash: true`) deployed by FTP from `out/` (CI: `.github/workflows/ci-cd.yml`). All user data lives in `localStorage`, with an optional Supabase cloud save (see Accounts).

**Core model** (`src/lib/revision/schedule.ts`): a `RevisionItem` is a block of one surah (`surahNumber`) with a `level` (`nouveau` / `intermediaire` / `ancien`), a `split` (whole `sourate`, or a range of `juz`/`hizb`/`rub`/`page`/`verset`, or `moitie`/`tiers`/`quart` parts), a `due` date and a `history` of ISO dates. Each level has a cycle length in days (`LevelDays`); validating an item pushes `due` forward by its level's cycle. Block boundaries are verses, never estimated pages: `cutByHizb` cuts big blocks at hizb starts (a leftover of one rub' or less joins its neighbour), `cutVerses` places moitié/tiers/quart at the nearest rub'/hizb/juz start (user-adjustable through `from`/`to`). `revise` (set in the edit sheet's « Révision » tab, long blocks only) is how a block is *revised* — `tout`, by hizb (default, absent), halves/thirds/quarters, with optional hand-tuned `spans` — as opposed to `split`, how it was memorised. Big blocks can be cut into parts (`groupId`, `partIndex`, `partCount`) planned separately; `pageRange()` converts any scope to mushaf pages and `itemPages()`/`toHizb()` measure workload (604 pages = 60 hizb = 30 juz).

**Planning**: manual mode (user picks cycles, bounded by `MAX_CYCLE`) or semi-auto (`autoCycles` picks cycles to stay under `maxHizbPerDay`, bounded by `AUTO_MAX_CYCLE`). `pickSlot`, `placeGroup`, `rebalanceAll`, `normalizeSplits` spread items over days to even out the daily load. `simulate` is the real day-by-day programme (home, `/programme`, load chart). Late items (planned due < today) do not pile up on today: on light days they are placed first, most late first (`PlanDay.caughtUp`), and only when no late item is left are « intermédiaire » blocks read early (`PlanDay.advanced`); an anti-starvation rule (`lateForcedDay`, `lateHardDay`) forces a late item in after one/two of its cycles. `lateProjection` gives each late item its projected day (home « prévue le JJ/MM ») and `rescheduleLate` freezes exactly that placement (undo: `restoreDues`); `overload` tolerates up to 25 % over the daily maximum, twice a week. All date helpers use ISO `YYYY-MM-DD` strings (`todayISO`, `addDays`, `diffDays`).

**State** (`src/store/useRevisionStore.ts`): single Zustand store with `persist`, key `qt:revision-store` (items, levelDays, plan). `applyPlan()` re-plans after each mutation. Always mutate through the store. Other localStorage keys used by `/coran`: `qt:read-session` (pages read today per item; old `ratings` shape still accepted), `qt:coran-zoom-v4` (zoom factor 1–2.5 × the column width; the old `qt:coran-zoom` index is ignored), `qt:coran-last-page`, `qt:coran-page`, `qt:coran-hide` (hide verses), `qt:waqf-edition` (pause signs `1405`/`1441`, `src/lib/coran/waqf-edition.ts`; the 1405 signs need `public/fonts/waqf.ttf`, git-ignored, see `public/fonts/README.md`; without it the 1441 signs are shown), `qt:ink-fab-pos` (position of the floating pen button, local only), and `qt:read-log` (`useReadLogStore`: pages read by day; old records may still carry a Difficile/OK/Facile value, new ones store `1`). **There are no page ratings any more**: page difficulty comes from pen strokes (see Error marks).

**Reading programme** (`src/lib/reading/plan.ts`, `view.ts`, tested; store `useReadingStore`, key `qt:reading-store`, in the cloud snapshot): one active plan over a scope of surahs **or** juz and a cycle of 1–30 days. The day's share = pages left / days left (end date fixed, frozen each morning in `readByDay`), so falling behind enlarges the next shares and reading ahead shrinks them. Read in `/coran?lecture=<planId>` (« Page lue, suivante » → `markPagesRead`). **Never mix reading and revision**: reading pages never count in the revision load, never call `markRevised`, and have their own tab in `/programme` and their own home card.

**Error marks**: in `/coran`, the floating draggable `InkFab` (badge = strokes on the page) opens `InkToolbar`, and `InkLayer` lets the user draw on a page (stylet or finger); strokes are stored per page in `useMarksStore` (`qt:marks`, synced to the cloud) in thousandths of the page width (six colours, no imposed meaning). `MarkedPages` lists them in `/progression`; `MarksCard` (`/parametres`) erases them by page, surah or all. Deletions are confirmed with `ConfirmModal`, never `window.confirm`.

**Stats** (`src/lib/revision/stats.ts`, tested): pages revised per day (derived from items' `history` + `pageRange`), coverage (surahs/hizb/juz), and per-surah stats. Page difficulty is auto-gauged from the number of pen strokes on the page: `pageDifficulty(n)` (`WATCH_FROM_STROKES = 1` → « à surveiller », `HARD_FROM_STROKES = 3` → « difficile »); priority score = hard×3 + watch + late×2 + never-read×3.

**Mastery in % (V4)**: `src/lib/revision/mastery.ts` (tested): mastery = 100 − distinct marked words / words of the page (`wordsOnPage` from `layout.ts`, minus verse-end medals); steps 90 / 80 / 70 in `MASTERY_STEPS`. `stats.pageLevel` uses it for strokes anchored to words (colours filtered by `countsAsFault`), and the old stroke thresholds for free strokes; ≥ 70 % → nothing, 70–79 → « à surveiller », < 70 → « difficile ». `MarkedPages` shows « 90 % · 13 mots sur 128 ».

**Accounts / cloud save** (`src/lib/supabase.ts`, `src/lib/cloud/sync.ts`, `AuthProvider`, `AuthModal`): optional Supabase email auth in a modal (`useAuthStore().openAuth()`); a JSON snapshot (items, levelDays, plan, read log, `qt:*` extras) is upserted in `user_state` and restored when localStorage is empty. Schema in `supabase/migrations/`.

**Riwaya and words** (`src/lib/quran/riwaya.ts`, tested): `Riwaya` (`hafs` default / `warsh`, key `qt:riwaya`, hook `useRiwaya` in `src/lib/coran/riwaya-pref.ts`), `pageKey(riwaya, page)` (`riwaya:page`, absent = hafs) and word ids `surah:verse:position` (`wordId`/`parseWordId`), specific to each riwaya. `QpcWord` carries `position` and `id`; the page cache key is `qt:qpc-v4:<riwaya>:<page>:v2` (old `qt:qpc-v4:<N>` entries are purged).

**Word anchoring**: `QuranPage` puts `data-w="surah:verse:position"` on each word; `InkLayer` anchors every stroke to the words it touches (`Stroke.words`, pure rule in `src/lib/coran/stroke-words.ts`: distance ≤ 40 % of the line height) once the page is laid out. Points are kept (a stroke touching no word stays free); `useMarksStore` is version 2 (`riwaya` absent = hafs).

**Ink modes** (`src/lib/coran/ink-usage.ts`, tested; store `useInkPrefs`, key `qt:ink-mode`, in the cloud snapshot): `libre` (seven inks incl. `jaune`) or `usage` (one colour per use: oublié / prononciation / harakat / tajwid, `usageOf`, `countsAsFault`, `duplicateUses`). Set in `/parametres` (`InkPrefsCard`); `InkToolbar` shows the palette of the mode. Changing mode never alters strokes. The 32-colour free table of the spec is not built yet.

**Bookmarks and favourites** (`src/lib/coran/bookmarks.ts`, tested; store `useBookmarksStore`, key `qt:bookmarks`, in the cloud snapshot): one automatic bookmark per surah (saved 2.5 s after a page is shown in `/coran`, the 10 most recent kept, label + ribbon colour `--qt-rb-*` editable) and favourite surahs (ribbon button in the `/coran` header). Page `/pages` (« Mes pages », menu entry, no bottom tab).

**Reading sessions and calendar** (`src/lib/coran/sessions.ts`, tested; store `useSessionsStore`, key `qt:sessions`, in the cloud snapshot, never shared): `useSessionTracker` in `/coran` follows a session (visible time only, ends after 5 min without event, mode `libre`/`revision`/`lecture`); `ReadingCalendar` (section of `/progression`, Monday-first month grid, filter Tout/Révision/Lecture) also shows days of the old `qt:read-log` as « — min ». It never calls `markRevised`/`markPagesRead`. Manual session entry is not built (the spec removed the « + » button).

**Contact** (`app/contact/`, `src/lib/contact.ts`, tested): form inserting into `contact_messages` (migration `20270101_contact.sql`: insert-only RLS, 5 messages/hour/IP trigger); hidden trap field; draft kept in `qt:contact-draft` on failure; `mailto:` fallback only if `NEXT_PUBLIC_CONTACT_EMAIL` is set (address still to be supplied by the owner, Q4).

**Teacher / student** (migration `20270102_teaching.sql`, `src/lib/teaching.ts` tested, `src/lib/cloud/teaching.ts` RPC wrappers; pages `/mes-profs`, `/mes-eleves`, `/parent`): `teaching_links` has no direct teacher read — everything goes through SECURITY DEFINER functions (`create_invite`, `accept_invite`, `parent_confirm`/`parent_withdraw` by secret token, `revoke_link`, `set_share`, `my_students`, `my_teachers`) so the teacher never sees the student's e-mail or age. Under 15 a parent confirms through a link the student forwards (no e-mail is sent by the app). Needs a Supabase account (`AuthGate`). Untested against a real Supabase project.

**Annotations on words** (`src/lib/coran/recognize.ts`, tested; `InkLayer`, `AnnotateBubble`): with a pen colour, a stroke is classified (tap / loop / straight line / scribble) and replaced by a clean annotation on the words it touches (`Stroke.shape` = rond, carré, souligné, surligné; `points` empty); unrecognised strokes, or « Redresser mes tracés » off (`useInkPrefs.straighten`), stay free strokes. Without a tool, a long press (450 ms) on a word selects it, dragging extends the selection, and the « Annoter » bubble gives colour + form + remove. Shapes are drawn from the word rectangles measured at render time (one piece per line), so they follow zoom and re-layout. While a selection is active `document.body.dataset.selecting` blocks the page swipe. Not built: letter-level marks (`at`/`span`), live preview of a straight stroke.

**Word notes** (`src/lib/coran/notes.ts` tested, `useNotesStore` key `qt:notes` text-only in the cloud snapshot, `NoteSheet`, audio blobs in IndexedDB via `audio-db.ts`): « Note » button of the Annoter bubble → sheet with a ≤ 60 s recording (Opus/WebM or MP4), a ≤ 280-char editable transcription and a dot on the noted word. Transcription = Whisper tiny through transformers.js loaded on demand from jsDelivr (`transcribe.ts`, language in `qt:note-lang`), fallback browser `SpeechRecognition`. The Whisper path and the recorder were not run in a browser with a microphone. Notes never count in the mastery rate and are not shared yet.

**Audio teacher/student** (migration `20270103_audio.sql`: `audio_messages`, private bucket `audios`, RLS through `is_active_member`, guard trigger, parent withdrawal deletes the student's audios; `src/lib/coran/audio-rules.ts` tested, `src/lib/cloud/audio.ts`, `PageAudioSheet`, `useRecorder`): header mic button in `/coran` (only when an active relation exists) → Lecture / Correctif global, 60 s max, signed URLs of 10 min asked at play time, speed 0.75/1/1.25, « écouté » marking. Not built: the floating draggable mic button, the unheard badge on the Coran tab, audio on a word, Warsh. Untested against a real Supabase project (policy tests are listed as comments at the end of the migration).

**Quran text** (`src/lib/quran/qpc.ts`): QPC v4 colour-tajweed glyph fonts loaded per page from `verses.quran.foundation`, with verses fetched from the quran.com API (`verses/by_page`). Text needs network; it is the only online dependency. `src/components/QuranPage.tsx` renders a page; `app/coran/page.tsx` is the reader (opened from the daily programme with `?item=<id>`: « Page suivante » through the block, then « Valider la révision » on its last page calls `markRevised`; or with `?lecture=<planId>` for the reading programme). The header is one « Sourate · juz · page » line plus an « Aa » panel (zoom, hide verses, Nuit/Papier). In dark mode the page uses the font's built-in dark palette (« Nuit »), or stays light (« Papier »).

**Static Quran structure** (`src/data/quran/`):
- `surahs.ts` — the 114 surahs (names, Arabic name, verse count, `pageStart`/`pageEnd`).
- `rub-starts.ts` — **generated** by `scripts/gen-quran-structure.mjs` from the quran.com API: `[page, surah, ayah, top]` for each of the 240 rubs (`top` = starts at the top of its page) (no override: rub 106 starts at 15:49, as in quran.com and the in-app reader). Never edit by hand.
- `page-starts.ts` — **generated** by the same script: first `[surah, ayah]` of each of the 604 pages (exact verse ↔ page conversion).
- `layout.ts` — **generated** by `scripts/gen-layout.mjs` (`node scripts/gen-layout.mjs <mushaf-1405.json>`): rows of the 604 pages in the 1405 H edition (text line = word count, 0 = basmala, negative = surah banner) plus waqf glyph overrides; also `surahHeaderGlyph(surah)` for the KFGQPC Surah Header font. Never edit by hand.
- `quran-structure.ts` — the public entry point: exports `SURAHS`, `RUBS`, `hizbOfRub`, `juzOfRub`, and `unitPageRange(unit, from, to)`, the real pages to read for juz/hizb/rub ranges (used by `pageRange` in `schedule.ts`). Workload (`itemPages`, `PAGES_PER_HIZB`) is deliberately *not* based on real pages: 1 hizb = 1/60 of the Quran by definition, so a hizb item weighs exactly 1 hizb (real hizb sizes vary from 9 to 14 pages). Juz and hizb have no data of their own: hizb = ceil(rub/4), juz = ceil(rub/8). Import from here, not from the individual files.
- `src/types/quran.ts` only holds the `Surah` type.

**Pages** (`app/`, all `'use client'`; each has a `layout.tsx` setting `noindex` metadata via `src/lib/seo.ts`, only `/` is indexable): `/` late group, today's items, reading card, levels board; `/sourates` manage items per level; `/coran` reader; `/programme` Révision / Lecture tabs (`#lecture` deep link), daily minimum (`MinimumLoad`); `/progression` stats; `/pages` bookmarks and favourites; `/profil` table of contents (account, Mes pages, Mes profs / Mes élèves, Annotations, Contact, Riwaya + pause-sign edition, À propos) — the menu has one « Profil » entry instead of listing each; `/parametres` cycles, plan mode, display (theme), account. `src/components/AppShell.tsx` is the layout: desktop sidebar; on mobile a 4-tab bottom nav (Aujourd'hui, Sourates, Coran, Programme) plus a hamburger `MobileMenu` (top right) with every entry incl. Progression and Paramètres.

**Theme** (`src/lib/theme.ts`, `useThemeStore`, `ThemeProvider`, key `qt:theme`): Clair / Sombre / Système, applied by an inline script in the `<head>` before first paint (`dark` class). Colours are semantic CSS variables `--qt-*` in `app/globals.css`, mapped in Tailwind; level colours in `src/lib/revision/level-style.ts` (Ancien = slate blue; red/orange are reserved for lateness and errors). Design source: `docs/design/v3/spec.md` + `maquettes.html`.

**Conventions**: `@/` alias resolves to `src/`. Icons come from `lucide-react` only. Styling is Tailwind plus the `--qt-*` tokens: **no hex colour outside the token definitions** (`globals.css`, `theme.ts`). Tailwind is 3.3.3: classes such as `min-h-8/11/12` or `opacity-45` silently generate nothing — check the class exists. Deletions are confirmed with `ConfirmModal`.

## Project structure

```
app/            ← Next.js pages (routing only)
src/
  components/   ← AppShell, MobileMenu, ItemSheet, LevelsBoard, QuranPage, Ink*, Reading*
  data/quran/   ← surahs.ts, rub-starts.ts (generated), quran-structure.ts, __tests__/
  lib/          ← revision/ (schedule, stats, program-view, level-style), reading/ (plan, view), quran/qpc.ts, cloud/, theme.ts, seo.ts
  store/        ← useRevisionStore, useReadingStore, useMarksStore, useReadLogStore, useThemeStore, useAuthStore
  types/        ← quran.ts
scripts/        ← gen-quran-structure.mjs
public/         ← manifest.json, fonts
```
